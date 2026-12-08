import { useEffect, useMemo, useState } from 'react';
import { Search, FileText, ShieldCheck, MapPin, ArrowUpRight, Pencil } from 'lucide-react';
import {
  POLLUTION_CATEGORIES,
  type IncidentRecord,
  type PollutionCategory,
} from '../../types/incident';
import { CATEGORY_MAP, getSeverityColorVar } from '../../lib/categories';
import { formatDateGroupLabel, formatNumber, formatTimeShort } from '../../lib/format';
import { PhotoThumb } from '../../components/ui/PhotoThumb';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { MultiFilterBar } from '../../components/ui/MultiFilterBar';
import { AnimatedCheck } from '../../components/ui/AnimatedCheck';
import { EvidencePatternCard } from '../../components/ui/EvidencePatternCard';
import { formatRingelmannShort } from '../../components/ui/RingelmannScalePicker';
import { formatDurationMinutes } from '../../lib/analytics';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/th';
import { playTapSound } from '../../lib/sound';

interface TimelineViewProps {
  logs: IncidentRecord[];
  initialCategories?: PollutionCategory[];
  privacyVeil?: boolean;
  onOpenLog: () => void;
  onInspect: (record: IncidentRecord) => void;
  onEdit: (record: IncidentRecord) => void;
  onGoToReport: () => void;
  onOpenGlossary?: (term?: string) => void;
}

export function TimelineView({
  logs,
  initialCategories = [],
  privacyVeil = false,
  onOpenLog,
  onInspect,
  onEdit,
  onGoToReport,
  onOpenGlossary,
}: TimelineViewProps) {
  const { t, lang } = useI18n();
  const [query, setQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<PollutionCategory[]>(
    initialCategories
  );
  const [severityFilter, setSeverityFilter] = useState<'all' | 'high'>('all');
  const [dateRange, setDateRange] = useState<'all' | '7d' | '30d'>('all');
  const [draftOnly, setDraftOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    return logs.filter((log) => {
      if (selectedCategories.length > 0 && !selectedCategories.includes(log.category)) return false;
      if (severityFilter === 'high' && log.severity < 4) return false;
      if (draftOnly && !log.isDraft) return false;
      if (dateRange === '7d' && now - new Date(log.createdAt).getTime() > 7 * 86400 * 1000) {
        return false;
      }
      if (dateRange === '30d' && now - new Date(log.createdAt).getTime() > 30 * 86400 * 1000) {
        return false;
      }
      if (q) {
        const catLabel = t(CATEGORY_MAP[log.category].labelKey).toLowerCase();
        const syms = log.symptoms
          .map((id) => t(`sym_${id}` as TranslationKey).toLowerCase())
          .join(' ');
        const hay = `${log.notes} ${log.areaLabel} ${log.shortCode} ${catLabel} ${syms}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, query, selectedCategories, severityFilter, draftOnly, dateRange, t]);

  const grouped = useMemo(() => {
    const map = new Map<string, IncidentRecord[]>();
    for (const item of filtered) {
      const key = formatDateGroupLabel(item.createdAt, lang);
      const arr = map.get(key) || [];
      arr.push(item);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [filtered, lang]);

  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !filtered.some((item) => item.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [filtered, selectedId]);

  const activePreview = useMemo(
    () => filtered.find((item) => item.id === selectedId) || filtered[0] || null,
    [filtered, selectedId]
  );

  const extraFilterCount =
    (severityFilter === 'high' ? 1 : 0) +
    (draftOnly ? 1 : 0) +
    (dateRange !== 'all' ? 1 : 0) +
    (query.trim() !== '' ? 1 : 0);

  const hasFilters = selectedCategories.length > 0 || extraFilterCount > 0;

  const resetFilters = () => {
    setQuery('');
    setSelectedCategories([]);
    setSeverityFilter('all');
    setDateRange('all');
    setDraftOnly(false);
  };

  const categoryOptions = POLLUTION_CATEGORIES.map((cat) => ({
    value: cat,
    label: t(CATEGORY_MAP[cat].labelKey),
    dotClass: CATEGORY_MAP[cat].barClass,
  }));

  const dateOptions = [
    { value: 'all' as const, label: t('filterDateAll') },
    { value: '7d' as const, label: t('filterDate7') },
    { value: '30d' as const, label: t('filterDate30') },
  ];

  return (
    <section className="panel-enter flex flex-col gap-4">
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-[18px] font-bold text-ink leading-[1.45]">{t('pageTitleTimeline')}</h2>
          <p className="font-mono text-[12px] text-ink-secondary tabular-nums mt-0.5">
            {formatNumber(filtered.length, lang)} / {formatNumber(logs.length, lang)}{' '}
            {t('reportUnitItems')}
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToReport}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-[10px] bg-card border border-subtle hover:bg-muted text-[13px] font-semibold text-ink active:scale-[0.98]"
        >
          <FileText className="w-4 h-4 text-on-accent-soft" strokeWidth={1.75} />
          <span>{t('quickPdfTitle')}</span>
        </button>
      </header>

      {/* Search + Custom UI Filters */}
      <div className="surface-card rounded-[16px] border border-subtle p-3.5 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-[10px] bg-canvas border border-subtle text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Custom Select แทน native <select> */}
            <CustomSelect
              ariaLabel={t('reportDateRange')}
              value={dateRange}
              options={dateOptions}
              onChange={setDateRange}
              className="min-w-[155px]"
            />

            <button
              type="button"
              role="checkbox"
              aria-checked={severityFilter === 'high'}
              onClick={() => {
                playTapSound();
                setSeverityFilter((prev) => (prev === 'high' ? 'all' : 'high'));
              }}
              className={`inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-[10px] border text-[13px] font-semibold active:scale-[0.97] ${
                severityFilter === 'high'
                  ? 'bg-accent-soft text-on-accent-soft border-accent/45'
                  : 'bg-card text-ink border-subtle hover:bg-muted'
              }`}
            >
              <AnimatedCheck checked={severityFilter === 'high'} size="sm" />
              <span>{t('filterSevHigh')}</span>
            </button>

            <button
              type="button"
              role="checkbox"
              aria-checked={draftOnly}
              onClick={() => {
                playTapSound();
                setDraftOnly((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-[10px] border text-[13px] font-semibold active:scale-[0.97] ${
                draftOnly
                  ? 'bg-warn-bg text-warn-fg border-warn-dot/40'
                  : 'bg-card text-ink border-subtle hover:bg-muted'
              }`}
            >
              <AnimatedCheck checked={draftOnly} size="sm" />
              <span>{t('filterDraftOnly')}</span>
            </button>
          </div>
        </div>

        {/* Multi-select Category Filter Bar + ปุ่มล้างตัวกรอง */}
        <MultiFilterBar
          label={t('filterMultiLabel')}
          options={categoryOptions}
          selected={selectedCategories}
          onChange={setSelectedCategories}
          clearLabel={t('filterClearAll')}
          allLabel={t('catAll')}
          extraCount={extraFilterCount}
          onClearAll={resetFilters}
        />
      </div>

      {/* การ์ดรูปแบบการเกิดมลพิษ (Upwind 8 ทิศ + ช่วงเวลา + อาการร่วม + FIDOL/Ringelmann) */}
      <EvidencePatternCard logs={logs} onOpenGlossary={onOpenGlossary} />

      {/* Grouped Timeline List */}
      {grouped.length === 0 ? (
        <div className="surface-card rounded-[16px] border border-subtle p-8 text-center flex flex-col items-center gap-3">
          <p className="text-[14px] text-ink-secondary">{t('timelineEmptyTitle')}</p>
          <div className="flex items-center gap-2">
            {hasFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[44px] px-4 py-2 rounded-[10px] bg-card border border-subtle text-ink text-[14px] font-semibold hover:bg-muted"
              >
                {t('timelineClearFilter')}
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenLog}
                className="min-h-[44px] px-4 py-2 rounded-[10px] bg-accent text-on-accent text-[14px] font-semibold"
              >
                {t('timelineEmptyAction')}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start pt-1">
          {/* Left 7 Columns: Grouped Timeline Feed */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            {grouped.map(([dateLabel, items]) => (
              <div key={dateLabel} className="flex flex-col gap-3">
                <div className="text-[13px] font-bold text-ink-secondary">{dateLabel}</div>
                <div className="relative pl-4 border-l border-subtle flex flex-col gap-3">
                  {items.map((item, idx) => {
                    const syms = item.symptoms
                      .map((id) => t(`sym_${id}` as TranslationKey))
                      .join(', ');
                    const isSelectedDesktop = activePreview?.id === item.id;
                    return (
                      <article
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          playTapSound();
                          if (window.innerWidth >= 1024) {
                            setSelectedId(item.id);
                          } else {
                            onInspect(item);
                          }
                        }}
                        onDoubleClick={() => onInspect(item)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            if (window.innerWidth >= 1024) {
                              setSelectedId(item.id);
                            } else {
                              onInspect(item);
                            }
                          }
                        }}
                        style={{ animationDelay: `${Math.min(idx * 35, 210)}ms` }}
                        className={`stagger-card relative surface-card-interactive rounded-[16px] border p-4 cursor-pointer ${
                          isSelectedDesktop
                            ? 'lg:border-accent lg:ring-2 lg:ring-accent/15 border-subtle hover:border-strong'
                            : 'border-subtle hover:border-strong'
                        }`}
                      >
                        <span
                          className={`w-2.5 h-2.5 rounded-full ring-3 ring-canvas absolute -left-[22px] top-5 ${
                            isSelectedDesktop ? 'bg-accent' : 'bg-strong'
                          }`}
                          aria-hidden="true"
                        />

                        <header className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] bg-muted text-ink text-[12px] font-semibold">
                              <span
                                className={`w-2 h-2 rounded-full ${CATEGORY_MAP[item.category].barClass}`}
                              />
                              {t(CATEGORY_MAP[item.category].labelKey)}
                            </span>
                            <span
                              className="px-2 py-0.5 rounded-[6px] border border-subtle font-mono text-[12px] font-semibold tabular-nums"
                              style={{ color: getSeverityColorVar(item.severity) }}
                            >
                              {t('sevShort')} {item.severity}/5
                            </span>
                            {item.isDraft && (
                              <span className="px-2 py-0.5 rounded-[6px] bg-warn-bg text-warn-fg text-[12px] font-semibold">
                                {t('logDraftBadge')}
                              </span>
                            )}
                            {item.ringelmannLevel !== undefined && (
                              <span className="px-2 py-0.5 rounded-[6px] bg-warn-bg/75 border border-warn-dot/35 font-mono text-[11px] font-semibold text-warn-fg tabular-nums">
                                R#{item.ringelmannLevel} ({item.ringelmannLevel * 20}%)
                              </span>
                            )}
                            {item.durationMinutes !== undefined && (
                              <span className="px-2 py-0.5 rounded-[6px] bg-muted border border-subtle font-mono text-[11px] font-semibold text-ink-secondary tabular-nums">
                                {formatDurationMinutes(item.durationMinutes, lang)}
                              </span>
                            )}
                            <span className="font-mono text-[12px] text-ink-secondary tabular-nums">
                              {formatTimeShort(item.createdAt, lang)}
                            </span>
                          </div>
                          <span className="font-mono text-[12px] text-ink-muted tabular-nums">
                            #{item.shortCode}
                          </span>
                        </header>

                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 flex flex-col gap-1">
                            <p
                              className={`text-[14px] leading-[1.6] text-ink ${
                                privacyVeil ? 'privacy-veil-blur' : ''
                              }`}
                            >
                              {item.notes}
                            </p>
                            <p
                              className={`text-[13px] text-ink-secondary ${
                                privacyVeil ? 'privacy-veil-blur' : ''
                              }`}
                            >
                              {t('symptomsTitle')}: {syms || t('noSymptoms')}
                            </p>
                            {item.isDraft && !item.isDemo && (
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onEdit(item);
                                  }}
                                  className="text-[12px] font-semibold text-on-accent-soft underline underline-offset-2"
                                >
                                  {t('logCompleteDraftBtn')}
                                </button>
                              </div>
                            )}
                          </div>

                          {item.photoIds[0] ? (
                            <div className={privacyVeil ? 'privacy-veil-blur shrink-0' : 'shrink-0'}>
                              <PhotoThumb
                                photoId={item.photoIds[0]}
                                alt={`Evidence #${item.shortCode}`}
                                className="w-16 h-16"
                              />
                            </div>
                          ) : (
                            /* Orbix-style compact blurred zone radar thumbnail when no photo */
                            <div
                              aria-hidden="true"
                              className="w-16 h-16 rounded-[10px] bg-canvas border border-subtle shrink-0 overflow-hidden flex items-center justify-center"
                            >
                              <svg viewBox="0 0 64 64" className="w-full h-full">
                                <line x1="0" y1="24" x2="64" y2="34" stroke="var(--border-subtle)" strokeWidth="3" />
                                <line x1="28" y1="0" x2="34" y2="64" stroke="var(--border-subtle)" strokeWidth="2.5" />
                                <circle
                                  cx="32"
                                  cy="32"
                                  r="17"
                                  fill="var(--accent-primary)"
                                  fillOpacity="0.14"
                                  stroke="var(--accent-primary)"
                                  strokeWidth="1.2"
                                  strokeDasharray="3 2"
                                />
                                <circle
                                  cx="32"
                                  cy="32"
                                  r="4.5"
                                  fill={CATEGORY_MAP[item.category].colorVar}
                                  stroke="var(--surface-card)"
                                  strokeWidth="1.5"
                                />
                              </svg>
                            </div>
                          )}
                        </div>

                        <footer className="border-t border-subtle pt-2.5 mt-3 flex items-center gap-3 flex-wrap text-[12px] text-ink-secondary">
                          <span className="font-mono tabular-nums">
                            Air4Thai PM2.5: {item.airSnapshot.pm25 ?? '–'} µg/m³
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span className={privacyVeil ? 'privacy-veil-blur' : ''}>
                              {item.areaLabel} (~{item.blurRadiusM} {t('meterUnit')})
                            </span>
                          </span>
                          {item.photoIds.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-on-accent-soft">
                              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={2} />
                              {item.photoIds.length}{' '}
                              {lang === 'th' ? 'รูป (ลบพิกัดแล้ว)' : 'photo(s) stripped'}
                            </span>
                          )}
                        </footer>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Right 5 Columns: Sticky Master-Detail Preview Panel on Desktop (Airy Historical) */}
          {activePreview && (
            <aside className="hidden lg:flex lg:col-span-5 flex-col gap-3 sticky top-[76px]">
              <div className="surface-card rounded-[18px] border border-subtle overflow-hidden">
                <header className="px-4 py-3 border-b border-subtle bg-canvas/70 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[6px] bg-muted text-ink text-[12px] font-semibold">
                      <span
                        className={`w-2 h-2 rounded-full ${CATEGORY_MAP[activePreview.category].barClass}`}
                      />
                      {t(CATEGORY_MAP[activePreview.category].labelKey)}
                    </span>
                    <span className="font-mono text-[12px] text-ink-muted tabular-nums">
                      #{activePreview.shortCode}
                    </span>
                  </div>
                  <span className="font-mono text-[12px] text-ink-secondary tabular-nums">
                    {formatDateGroupLabel(activePreview.createdAt, lang)} ·{' '}
                    {formatTimeShort(activePreview.createdAt, lang)}
                  </span>
                </header>

                <div className="p-4 flex flex-col gap-3.5">
                  <div>
                    <div className="text-[11.5px] font-semibold text-ink-muted">
                      {lang === 'th' ? 'พื้นที่เหตุการณ์ (เบลอพิกัดอัตโนมัติ)' : 'Blurred Area'}
                    </div>
                    <div
                      className={`text-[15px] font-bold text-ink mt-0.5 ${
                        privacyVeil ? 'privacy-veil-blur' : ''
                      }`}
                    >
                      {activePreview.areaLabel}
                    </div>
                  </div>

                  {/* Severity & Official PM2.5 Structural Hairline Strip */}
                  <div className="rounded-[12px] bg-canvas/75 border border-subtle grid grid-cols-2 divide-x divide-subtle overflow-hidden">
                    <div className="p-2.5">
                      <div className="text-[11.5px] text-ink-muted leading-[1.4]">{t('sevShort')}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className="font-mono text-[15px] font-bold tabular-nums"
                          style={{ color: getSeverityColorVar(activePreview.severity) }}
                        >
                          {activePreview.severity}/5
                        </span>
                        <div className="flex items-center gap-0.5 flex-1">
                          {[1, 2, 3, 4, 5].map((lv) => (
                            <span
                              key={lv}
                              className="h-1.5 flex-1 rounded-full"
                              style={{
                                backgroundColor:
                                  lv <= activePreview.severity
                                    ? getSeverityColorVar(activePreview.severity)
                                    : 'var(--surface-muted)',
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="p-2.5">
                      <div className="text-[11.5px] text-ink-muted leading-[1.4]">Air4Thai PM2.5</div>
                      <div className="font-mono text-[15px] font-bold text-ink tabular-nums mt-0.5 leading-[1.35]">
                        {activePreview.airSnapshot.pm25 ?? '–'}{' '}
                        <span className="text-[11px] font-normal text-ink-secondary">µg/m³</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-[11.5px] font-semibold text-ink-muted">
                      {lang === 'th' ? 'บันทึกรายละเอียด' : 'Notes'}
                    </div>
                    <p
                      className={`text-[13.5px] leading-[1.65] text-ink mt-1 ${
                        privacyVeil ? 'privacy-veil-blur' : ''
                      }`}
                    >
                      {activePreview.notes}
                    </p>
                  </div>

                  {(activePreview.ringelmannLevel !== undefined ||
                    activePreview.durationMinutes !== undefined ||
                    activePreview.receptorType !== undefined) && (
                    <div className="flex flex-wrap gap-1.5">
                      {activePreview.ringelmannLevel !== undefined && (
                        <span className="px-2 py-0.5 rounded-[6px] bg-warn-bg/80 border border-warn-dot/35 font-mono text-[11px] font-semibold text-warn-fg tabular-nums">
                          {formatRingelmannShort(activePreview.ringelmannLevel, lang)}
                        </span>
                      )}
                      {activePreview.durationMinutes !== undefined && (
                        <span className="px-2 py-0.5 rounded-[6px] bg-muted border border-subtle font-mono text-[11px] font-semibold text-ink-secondary tabular-nums">
                          FIDOL: {formatDurationMinutes(activePreview.durationMinutes, lang)}
                        </span>
                      )}
                      {activePreview.receptorType && (
                        <span className="px-2 py-0.5 rounded-[6px] bg-accent-soft border border-accent/25 text-[11px] font-semibold text-on-accent-soft">
                          {t(`receptor_${activePreview.receptorType}`)}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="rounded-[10px] bg-accent-soft/55 border border-accent/25 px-3 py-2.5 text-[12px] text-on-accent-soft flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={2} />
                      <span>
                        {lang === 'th'
                          ? `เบลอพิกัด ~${activePreview.blurRadiusM} ม. · ล้าง EXIF แล้ว`
                          : `Blurred ~${activePreview.blurRadiusM}m · EXIF stripped`}
                      </span>
                    </span>
                    <span className="font-mono tabular-nums">
                      {activePreview.photoIds.length} {lang === 'th' ? 'รูป' : 'img'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onInspect(activePreview)}
                      className="flex-1 min-h-[42px] px-3.5 py-2 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.98]"
                    >
                      <span>{lang === 'th' ? 'เปิดหลักฐานเต็ม' : 'Open Full Record'}</span>
                      <ArrowUpRight className="w-4 h-4" strokeWidth={2} />
                    </button>
                    {!activePreview.isDemo && (
                      <button
                        type="button"
                        onClick={() => onEdit(activePreview)}
                        className="min-h-[42px] px-3.5 py-2 rounded-[10px] bg-card border border-subtle hover:bg-muted text-[13px] font-semibold text-ink inline-flex items-center gap-1.5"
                      >
                        <Pencil className="w-3.5 h-3.5" strokeWidth={2} />
                        <span>{lang === 'th' ? 'แก้ไข' : 'Edit'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </aside>
          )}
        </div>
      )}
    </section>
  );
}
