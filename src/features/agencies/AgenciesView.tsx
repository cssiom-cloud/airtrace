import { useMemo, useState } from 'react';
import {
  PhoneCall,
  ExternalLink,
  Copy,
  Search,
  Plus,
  AlertTriangle,
  Trash2,
  Clock,
  ClipboardList,
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  POLLUTION_CATEGORIES,
  type CaseStatus,
  type CaseTrackRecord,
  type IncidentRecord,
  type PollutionCategory,
} from '../../types/incident';
import { THAI_AGENCIES } from './agenciesData';
import { computeIncidentStats, buildPatternSummaryText } from '../../lib/analytics';
import { CATEGORY_MAP } from '../../lib/categories';
import { daysSince, formatDateShort } from '../../lib/format';
import { db } from '../../db/database';
import { Modal } from '../../components/ui/Modal';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { MultiFilterBar } from '../../components/ui/MultiFilterBar';
import { AnimatedCheck } from '../../components/ui/AnimatedCheck';
import { useI18n } from '../../i18n';
import { playSuccessSound, playTapSound } from '../../lib/sound';

interface AgenciesViewProps {
  logs: IncidentRecord[];
  onToast: (msg: string) => void;
}

export function AgenciesView({ logs, onToast }: AgenciesViewProps) {
  const { t, lang } = useI18n();
  const [subTab, setSubTab] = useState<'directory' | 'tracker'>('directory');
  const [search, setSearch] = useState('');
  const [filterCats, setFilterCats] = useState<PollutionCategory[]>([]);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [agencyId, setAgencyId] = useState(THAI_AGENCIES[0].id);
  const [referenceNo, setReferenceNo] = useState('');
  const [submittedAt, setSubmittedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<CaseStatus>('submitted');
  const [note, setNote] = useState('');

  const cases = useLiveQuery(() => db.cases.orderBy('submittedAt').reverse().toArray(), []) || [];
  const stats = useMemo(() => computeIncidentStats(logs), [logs]);

  const rankedAgencies = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = THAI_AGENCIES.filter((a) => {
      if (filterCats.length > 0 && !filterCats.some((c) => a.bestFor.includes(c))) {
        return false;
      }
      if (!q) return true;
      return `${a.nameTh} ${a.nameEn} ${a.hotline} ${a.descTh} ${a.descEn}`
        .toLowerCase()
        .includes(q);
    });

    return list.sort((a, b) => {
      const scoreA = a.bestFor.reduce((sum, cat) => sum + (stats.categoryCounts[cat] || 0), 0);
      const scoreB = b.bestFor.reduce((sum, cat) => sum + (stats.categoryCounts[cat] || 0), 0);
      return scoreB - scoreA;
    });
  }, [search, filterCats, stats.categoryCounts]);

  const handleCopySummary = async (agencyName: string) => {
    playTapSound();
    const realLogs = logs.filter((l) => !l.isDemo);
    const source = realLogs.length > 0 ? realLogs : logs.slice(0, 5);
    const pattern = buildPatternSummaryText(source, lang, t);
    const latest = source[0];

    const text =
      lang === 'th'
        ? [
            `แจ้งเรื่องร้องเรียนมลพิษทางอากาศถึง: ${agencyName}`,
            pattern || `พบเหตุการณ์จำนวน ${source.length} รายการ`,
            latest
              ? `เหตุการณ์ล่าสุด: ${t(CATEGORY_MAP[latest.category].labelKey)} (ระดับ ${latest.severity}/5) บริเวณ ${latest.areaLabel} — ${latest.notes}`
              : '',
            latest
              ? `ค่าฝุ่นอ้างอิง Air4Thai: PM2.5 ${latest.airSnapshot.pm25 ?? '-'} µg/m³ (${latest.airSnapshot.stationNameTh})`
              : '',
            '(บันทึกผ่าน AIRTRACE · ซ่อนบ้านเลขที่เพื่อความปลอดภัย)',
          ]
            .filter(Boolean)
            .join('\n')
        : [
            `Air Pollution Complaint to: ${agencyName}`,
            pattern || `${source.length} recorded incidents`,
            latest
              ? `Latest: ${t(CATEGORY_MAP[latest.category].labelKey)} (Level ${latest.severity}/5) near ${latest.areaLabel} — ${latest.notes}`
              : '',
            '(Compiled with AIRTRACE · Exact address obscured)',
          ]
            .filter(Boolean)
            .join('\n');

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
    }
    onToast(t('reportCopiedToast'));
  };

  const handleAddCase = async () => {
    const agency = THAI_AGENCIES.find((a) => a.id === agencyId) || THAI_AGENCIES[0];
    const nowIso = new Date().toISOString();
    const record: CaseTrackRecord = {
      id: `case-${Date.now()}`,
      agencyId: agency.id,
      agencyName: lang === 'th' ? agency.nameTh : agency.nameEn,
      referenceNo: referenceNo.trim() || (lang === 'th' ? 'ไม่มีเลขรับเรื่อง' : 'No Ref'),
      submittedAt: new Date(`${submittedAt}T09:00:00`).toISOString(),
      status,
      incidentIds: [],
      note: note.trim(),
      updatedAt: nowIso,
    };
    await db.cases.put(record);
    playSuccessSound();
    setReferenceNo('');
    setNote('');
    setAddModalOpen(false);
  };

  const handleStatusChange = async (id: string, nextStatus: CaseStatus) => {
    playTapSound();
    await db.cases.update(id, { status: nextStatus, updatedAt: new Date().toISOString() });
  };

  const handleDeleteCase = async (id: string) => {
    playTapSound();
    await db.cases.delete(id);
  };

  const statusMeta: Record<CaseStatus, { label: string; className: string }> = {
    submitted: { label: t('trackerStatusSubmitted'), className: 'bg-muted text-ink' },
    inspecting: { label: t('trackerStatusInspecting'), className: 'bg-warn-bg text-warn-fg' },
    resolved: { label: t('trackerStatusResolved'), className: 'bg-good-bg text-good-fg' },
    stalled: { label: t('trackerStatusStalled'), className: 'bg-danger-bg text-danger-fg' },
  };

  const statusSelectOptions = [
    { value: 'submitted' as const, label: t('trackerStatusSubmitted') },
    { value: 'inspecting' as const, label: t('trackerStatusInspecting') },
    { value: 'resolved' as const, label: t('trackerStatusResolved') },
    { value: 'stalled' as const, label: t('trackerStatusStalled') },
  ];

  const agencySelectOptions = THAI_AGENCIES.map((a) => ({
    value: a.id,
    label: lang === 'th' ? a.nameTh : a.nameEn,
    sublabel: a.hotline ? `${t('agenciesCallBtn')} ${a.hotline}` : a.channelLabelTh,
  }));

  const categoryFilterOptions = POLLUTION_CATEGORIES.map((cat) => ({
    value: cat,
    label: t(CATEGORY_MAP[cat].shortKey),
    dotClass: CATEGORY_MAP[cat].barClass,
  }));

  return (
    <section className="panel-enter flex flex-col gap-4">
      {/* Sliding Sub-tabs */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div
          className="relative inline-grid grid-cols-2 p-1 rounded-[10px] bg-muted border border-subtle w-full sm:max-w-sm"
          role="tablist"
        >
          <span
            aria-hidden="true"
            className="sliding-pill absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-[6px] bg-card shadow-xs pointer-events-none"
            style={{ transform: subTab === 'tracker' ? 'translateX(100%)' : 'translateX(0%)' }}
          />
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'directory'}
            onClick={() => {
              playTapSound();
              setSubTab('directory');
            }}
            className={`relative z-10 min-h-[38px] px-3 text-[12px] font-semibold ${
              subTab === 'directory' ? 'text-ink' : 'text-ink-secondary'
            }`}
          >
            {t('agenciesTabDirectory')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'tracker'}
            onClick={() => {
              playTapSound();
              setSubTab('tracker');
            }}
            className={`relative z-10 min-h-[38px] px-3 text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 ${
              subTab === 'tracker' ? 'text-ink' : 'text-ink-secondary'
            }`}
          >
            <span>{t('agenciesTabTracker')}</span>
            {cases.length > 0 && (
              <span className="font-mono text-[10.5px] px-1.5 rounded bg-canvas border border-subtle tabular-nums">
                {cases.length}
              </span>
            )}
          </button>
        </div>

        {subTab === 'tracker' && (
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setAddModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover text-[12.5px] font-semibold active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" strokeWidth={2.2} />
            <span>{t('trackerAddBtn')}</span>
          </button>
        )}
      </div>

      {/* TAB 1: Agency Directory */}
      {subTab === 'directory' && (
        <div className="flex flex-col gap-4">
          <div className="surface-card rounded-[16px] border border-subtle p-3.5 flex flex-col gap-3">
            <div className="relative max-w-xl">
              <Search
                className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('agenciesSearchPlaceholder')}
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-[10px] bg-canvas border border-subtle text-[12.5px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
              />
            </div>

            <MultiFilterBar
              label={lang === 'th' ? 'กรองตามปัญหาที่เจอ' : 'Filter by issue'}
              options={categoryFilterOptions}
              selected={filterCats}
              onChange={setFilterCats}
              clearLabel={t('filterClearAll')}
              allLabel={t('catAll')}
              extraCount={search.trim() ? 1 : 0}
              onClearAll={() => {
                setFilterCats([]);
                setSearch('');
              }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rankedAgencies.map((agency, idx) => {
              const isTopMatch =
                idx < 2 &&
                stats.topCategory !== null &&
                agency.bestFor.includes(stats.topCategory);
              const name = lang === 'th' ? agency.nameTh : agency.nameEn;
              const prepList = lang === 'th' ? agency.prepareTh : agency.prepareEn;

              return (
                <article
                  key={agency.id}
                  style={{ animationDelay: `${idx * 40}ms` }}
                  className="stagger-card surface-card rounded-[18px] border border-subtle p-4 lg:p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-[12px] bg-[#F8F9F7] p-1.5 media-frame flex items-center justify-center shrink-0 overflow-hidden">
                          <img
                            src={agency.logoUrl}
                            alt={name}
                            className="w-full h-full object-contain"
                            loading="lazy"
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[13.5px] font-bold text-ink leading-[1.45]">{name}</h3>
                          <span className="text-[11px] text-ink-secondary">
                            {lang === 'th' ? agency.responseTimeTh : agency.responseTimeEn}
                          </span>
                        </div>
                      </div>
                      {agency.hotline && (
                        <span className="font-mono text-[12px] font-bold px-2.5 py-1 rounded-[8px] bg-accent-soft text-on-accent-soft tabular-nums shrink-0">
                          {agency.hotline}
                        </span>
                      )}
                    </div>

                    {isTopMatch && (
                      <div>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-accent-soft text-on-accent-soft text-[11px] font-semibold">
                          {t('agenciesRecommendedBadge')}
                        </span>
                      </div>
                    )}

                    <p className="text-[12.5px] leading-[1.6] text-ink-secondary">
                      {lang === 'th' ? agency.descTh : agency.descEn}
                    </p>

                    {/* สิ่งที่ควรเตรียมก่อนแจ้งเรื่อง */}
                    <div className="rounded-[10px] bg-canvas border border-subtle p-3 flex flex-col gap-1.5">
                      <div className="text-[11px] font-bold text-ink inline-flex items-center gap-1.5">
                        <ClipboardList className="w-3.5 h-3.5 text-on-accent-soft" strokeWidth={2} />
                        <span>
                          {lang === 'th' ? 'เตรียมไว้ก่อนโทร / ส่งเรื่อง' : 'Prepare before reporting'}
                        </span>
                      </div>
                      <ul className="flex flex-col gap-1 text-[11px] leading-[1.55] text-ink-secondary">
                        {prepList.map((step) => (
                          <li key={step} className="flex items-start gap-1.5">
                            <span className="text-on-accent-soft font-bold">·</span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {agency.bestFor.map((cat) => (
                        <span
                          key={cat}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-canvas border border-subtle text-[11px] text-ink-secondary"
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${CATEGORY_MAP[cat].barClass}`} />
                          {t(CATEGORY_MAP[cat].shortKey)}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-subtle flex flex-wrap items-center gap-2">
                    {agency.hotline && (
                      <a
                        href={`tel:${agency.hotline}`}
                        className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover active:scale-[0.97] text-[12px] font-semibold"
                      >
                        <PhoneCall className="w-4 h-4" strokeWidth={2} />
                        <span>
                          {t('agenciesCallBtn')} {agency.hotline}
                        </span>
                      </a>
                    )}

                    <a
                      href={agency.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-[10px] bg-card border border-subtle hover:bg-muted active:scale-[0.97] text-[12px] font-semibold text-ink"
                    >
                      <ExternalLink className="w-4 h-4" strokeWidth={1.75} />
                      <span>{t('agenciesOpenLinkBtn')}</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => void handleCopySummary(name)}
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-[10px] bg-muted text-ink hover:opacity-85 active:scale-[0.97] text-[12px] font-semibold"
                    >
                      <Copy className="w-4 h-4" strokeWidth={1.75} />
                      <span>{t('agenciesCopyMsgBtn')}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: Case Tracker */}
      {subTab === 'tracker' && (
        <div className="flex flex-col gap-3">
          {cases.length === 0 ? (
            <div className="surface-card rounded-[16px] border border-subtle p-8 text-center flex flex-col items-center gap-3">
              <Clock className="w-8 h-8 text-ink-muted" strokeWidth={1.5} />
              <div className="text-[13.5px] font-bold text-ink">{t('trackerEmptyTitle')}</div>
              <p className="text-[12.5px] text-ink-secondary max-w-md leading-[1.6]">
                {t('trackerEmptyDesc')}
              </p>
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="min-h-[44px] px-4 py-2 rounded-[10px] bg-accent text-on-accent text-[12.5px] font-semibold"
              >
                {t('trackerAddBtn')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {cases.map((item) => {
                const elapsed = daysSince(item.submittedAt);
                const isOverdue =
                  elapsed >= 7 && item.status !== 'resolved' && item.status !== 'inspecting';
                const displayStatus: CaseStatus = isOverdue ? 'stalled' : item.status;

                return (
                  <article
                    key={item.id}
                    className="surface-card stagger-card rounded-[16px] border border-subtle p-4 flex flex-col gap-3"
                  >
                    <header className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-[13.5px] font-bold text-ink leading-[1.4]">
                          {item.agencyName}
                        </h3>
                        <div className="font-mono text-[11px] text-ink-secondary tabular-nums mt-0.5">
                          {item.referenceNo} · {formatDateShort(item.submittedAt, lang)}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleDeleteCase(item.id)}
                        aria-label={t('detailDelete')}
                        className="min-w-[36px] min-h-[36px] rounded-[8px] text-ink-muted hover:text-danger-fg hover:bg-danger-bg flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </header>

                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] text-[11px] font-semibold ${statusMeta[displayStatus].className}`}
                      >
                        {displayStatus === 'resolved' && <AnimatedCheck checked size="sm" />}
                        {statusMeta[displayStatus].label}
                      </span>
                    </div>

                    {isOverdue && (
                      <div className="rounded-[8px] bg-danger-bg text-danger-fg px-3 py-2 text-[11px] leading-[1.5] flex items-start gap-1.5">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} />
                        <span>{t('trackerStalledAlert')}</span>
                      </div>
                    )}

                    {item.note && (
                      <p className="text-[12px] leading-[1.6] text-ink-secondary">{item.note}</p>
                    )}

                    <div className="pt-2 border-t border-subtle flex items-center justify-between gap-2">
                      <span className="text-[11px] text-ink-secondary">
                        {t('trackerStatusLabel')}
                      </span>
                      <CustomSelect
                        ariaLabel={t('trackerStatusLabel')}
                        value={item.status}
                        options={statusSelectOptions}
                        onChange={(val) => void handleStatusChange(item.id, val)}
                        align="right"
                        className="w-[210px]"
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal เพิ่มเรื่องที่แจ้งไปแล้ว (ใช้ CustomSelect แทน native select) */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title={t('trackerAddBtn')}
        maxWidthClass="lg:max-w-[460px]"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-[8px] bg-card border border-subtle text-[12.5px] font-semibold text-ink"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              onClick={() => void handleAddCase()}
              className="min-h-[44px] px-4 py-2 rounded-[8px] bg-accent text-on-accent text-[12.5px] font-semibold"
            >
              {t('save')}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-ink">{t('trackerAgencyLabel')}</span>
            <CustomSelect
              ariaLabel={t('trackerAgencyLabel')}
              value={agencyId}
              options={agencySelectOptions}
              onChange={setAgencyId}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-ink">{t('trackerRefNo')}</label>
            <input
              type="text"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder={t('trackerRefPlaceholder')}
              className="min-h-[44px] px-3 py-2 rounded-[10px] bg-card border border-subtle text-[12.5px] text-ink placeholder:text-ink-muted"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-semibold text-ink">{t('trackerDateLabel')}</label>
              <input
                type="date"
                value={submittedAt}
                onChange={(e) => setSubmittedAt(e.target.value)}
                className="min-h-[42px] px-3 py-2 rounded-[10px] bg-card border border-subtle text-[12.5px] text-ink"
              />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-ink">{t('trackerStatusLabel')}</span>
              <CustomSelect
                ariaLabel={t('trackerStatusLabel')}
                value={status}
                options={statusSelectOptions.slice(0, 3)}
                onChange={setStatus}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-ink">{t('trackerNoteLabel')}</label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="px-3 py-2 rounded-[10px] bg-card border border-subtle text-[12.5px] text-ink"
            />
          </div>
        </div>
      </Modal>
    </section>
  );
}
