import { useEffect, useMemo, useState } from 'react';
import {
  Printer,
  Share2,
  Copy,
  ShieldCheck,
  Plus,
  FileCheck2,
  Users,
} from 'lucide-react';
import type {
  AirSnapshot,
  BlurRadiusM,
  CommunityPointRecord,
  IncidentRecord,
  PhotoRecord,
} from '../../types/incident';
import { CATEGORY_MAP } from '../../lib/categories';
import { buildPatternSummaryText, computeIncidentStats } from '../../lib/analytics';
import { formatDateShort, formatNumber, formatTimeShort } from '../../lib/format';
import { formatBlurredCoords } from '../../lib/geo';
import { generateLineShareCard } from '../../lib/shareCard';
import { THAI_AGENCIES } from '../agencies/agenciesData';
import { EvidenceVerifierCard } from './EvidenceVerifierCard';
import { shareContent } from '../../platform';
import { db } from '../../db/database';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { AnimatedCheck } from '../../components/ui/AnimatedCheck';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/th';
import { playTapSound } from '../../lib/sound';

interface ReportViewProps {
  realLogs: IncidentRecord[];
  communityPoints: CommunityPointRecord[];
  airSnapshot: AirSnapshot;
  blurRadiusM: BlurRadiusM;
  onOpenLog: () => void;
  onToast: (msg: string) => void;
}

export function ReportView({
  realLogs,
  communityPoints,
  airSnapshot,
  blurRadiusM,
  onOpenLog,
  onToast,
}: ReportViewProps) {
  const { t, lang } = useI18n();
  const [docStyle, setDocStyle] = useState<'formal' | 'summary'>('formal');
  const [selectedIds, setSelectedIds] = useState<string[]>(() => realLogs.map((l) => l.id));
  const [dateFilter, setDateFilter] = useState<'all' | '7d' | '30d'>('all');
  const [includePhotos, setIncludePhotos] = useState(true);
  const [includeHash, setIncludeHash] = useState(true);
  const [includeCommunity, setIncludeCommunity] = useState(true);

  // ฟิลด์หนังสือร้องเรียนราชการ
  const [recipientAgencyId, setRecipientAgencyId] = useState(THAI_AGENCIES[0].id);
  const [subjectText, setSubjectText] = useState(
    'ขอให้ตรวจสอบและแก้ไขปัญหามลพิษทางอากาศในพื้นที่ชุมชน'
  );
  const [anonymousReporter, setAnonymousReporter] = useState(true);
  const [witnessesText, setWitnessesText] = useState('');

  const [creatingCard, setCreatingCard] = useState(false);
  const [photoMap, setPhotoMap] = useState<Record<string, { url: string; record: PhotoRecord }>>({});

  useEffect(() => {
    setSelectedIds((prev) => {
      const validSet = new Set(realLogs.map((l) => l.id));
      const kept = prev.filter((id) => validSet.has(id));
      return kept.length > 0 ? kept : realLogs.map((l) => l.id);
    });
  }, [realLogs]);

  const rangeFiltered = useMemo(() => {
    const now = Date.now();
    return realLogs.filter((l) => {
      if (dateFilter === '7d') return now - new Date(l.createdAt).getTime() <= 7 * 86400 * 1000;
      if (dateFilter === '30d') return now - new Date(l.createdAt).getTime() <= 30 * 86400 * 1000;
      return true;
    });
  }, [realLogs, dateFilter]);

  const chosenLogs = useMemo(
    () => rangeFiltered.filter((l) => selectedIds.includes(l.id)),
    [rangeFiltered, selectedIds]
  );

  useEffect(() => {
    if (!includePhotos) return;
    const ids = chosenLogs.flatMap((l) => l.photoIds.slice(0, 2));
    if (ids.length === 0) {
      setPhotoMap({});
      return;
    }

    let active = true;
    const urls: string[] = [];

    db.photos
      .bulkGet(ids)
      .then((rows) => {
        if (!active) return;
        const map: Record<string, { url: string; record: PhotoRecord }> = {};
        for (const rec of rows) {
          if (!rec) continue;
          const url = URL.createObjectURL(rec.blob);
          urls.push(url);
          map[rec.id] = { url, record: rec };
        }
        setPhotoMap(map);
      })
      .catch(() => {
        if (active) setPhotoMap({});
      });

    return () => {
      active = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [chosenLogs, includePhotos]);

  const toggleId = (id: string) => {
    playTapSound();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handlePrintPdf = () => {
    playTapSound();
    window.print();
  };

  const handleCreateLineCard = async () => {
    if (chosenLogs.length === 0 || creatingCard) return;
    playTapSound();
    setCreatingCard(true);
    try {
      const file = await generateLineShareCard(chosenLogs, lang, t);
      await shareContent({
        title: t('reportDocHeader'),
        text: buildPatternSummaryText(chosenLogs, lang, t) || t('reportDocHeader'),
        file,
      });
      onToast(t('reportCardReadyToast'));
    } finally {
      setCreatingCard(false);
    }
  };

  const handleCopyText = async () => {
    if (chosenLogs.length === 0) return;
    playTapSound();
    const pattern = buildPatternSummaryText(chosenLogs, lang, t);
    const agency = THAI_AGENCIES.find((a) => a.id === recipientAgencyId) || THAI_AGENCIES[0];
    const lines = [
      `เรียน ${lang === 'th' ? agency.nameTh : agency.nameEn}`,
      `เรื่อง ${subjectText}`,
      pattern || '',
      ...chosenLogs.slice(0, 8).map(
        (l, idx) =>
          `${idx + 1}. [${t(CATEGORY_MAP[l.category].shortKey)}] ${formatDateShort(
            l.createdAt,
            lang
          )} ${formatTimeShort(l.createdAt, lang)} (${t('sevShort')} ${l.severity}/5) — ${
            l.areaLabel
          }: ${l.notes}`
      ),
      communityPoints.length > 0 && includeCommunity
        ? `ข้อมูลร่วมจากเพื่อนบ้านในพื้นที่: +${communityPoints.length} จุด (เบลอ 500 ม.)`
        : '',
      `Air4Thai Ref: PM2.5 ${airSnapshot.pm25 ?? '-'} µg/m³ (${
        lang === 'th' ? airSnapshot.stationNameTh : airSnapshot.stationNameEn
      })`,
    ].filter(Boolean);

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(lines.join('\n'));
    }
    onToast(t('reportCopiedToast'));
  };

  if (realLogs.length === 0) {
    return (
      <section className="panel-enter flex flex-col gap-4 max-w-xl mx-auto">
        <div className="surface-card rounded-[16px] border border-subtle p-8 text-center flex flex-col items-center gap-3">
          <ShieldCheck className="w-9 h-9 text-on-accent-soft" strokeWidth={1.75} />
          <h2 className="text-[16px] font-bold text-ink">{t('reportNoRealLogsTitle')}</h2>
          <p className="text-[14px] leading-[1.65] text-ink-secondary">
            {t('reportNoRealLogsDesc')}
          </p>
          <button
            type="button"
            onClick={onOpenLog}
            className="min-h-[46px] px-5 py-2.5 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover text-[14px] font-semibold inline-flex items-center gap-1.5 mt-1"
          >
            <Plus className="w-4 h-4" strokeWidth={2.2} />
            <span>{t('logIncidentBtn')}</span>
          </button>
        </div>

        {/* แม้ยังไม่มีบันทึกในเครื่อง เจ้าหน้าที่หรือผู้รับเอกสารยังใช้ตรวจยืนยันรูป SHA-256 ได้ */}
        <EvidenceVerifierCard />
      </section>
    );
  }

  const stats = computeIncidentStats(chosenLogs);
  const patternText = buildPatternSummaryText(chosenLogs, lang, t);
  const recipientAgency =
    THAI_AGENCIES.find((a) => a.id === recipientAgencyId) || THAI_AGENCIES[0];
  const witnessList = witnessesText
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <section className="panel-enter grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left 5 Cols: Controls + Verifier */}
      <aside className="no-print lg:col-span-5 flex flex-col gap-4">
        <div className="surface-card rounded-[16px] border border-subtle p-4 flex flex-col gap-3.5">
          <div>
            <h2 className="text-[16px] font-bold text-ink">{t('reportTitle')}</h2>
            <p className="text-[13px] leading-[1.6] text-ink-secondary mt-1">{t('reportDesc')}</p>
          </div>

          {/* เลือกรูปแบบเอกสาร: หนังสือร้องเรียนราชการ vs รายงานสรุป */}
          <div
            className="relative grid grid-cols-2 p-1 rounded-[10px] bg-muted border border-subtle"
            role="tablist"
          >
            <span
              aria-hidden="true"
              className="sliding-pill absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-[6px] bg-card shadow-xs pointer-events-none"
              style={{ transform: docStyle === 'summary' ? 'translateX(100%)' : 'translateX(0%)' }}
            />
            <button
              type="button"
              role="tab"
              aria-selected={docStyle === 'formal'}
              onClick={() => {
                playTapSound();
                setDocStyle('formal');
              }}
              className={`relative z-10 min-h-[36px] text-[12px] font-semibold inline-flex items-center justify-center gap-1 ${
                docStyle === 'formal' ? 'text-ink' : 'text-ink-secondary'
              }`}
            >
              <FileCheck2 className="w-3.5 h-3.5" strokeWidth={2} />
              <span>{lang === 'th' ? 'หนังสือร้องเรียนราชการ' : 'Official Letter'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={docStyle === 'summary'}
              onClick={() => {
                playTapSound();
                setDocStyle('summary');
              }}
              className={`relative z-10 min-h-[36px] text-[12px] font-semibold ${
                docStyle === 'summary' ? 'text-ink' : 'text-ink-secondary'
              }`}
            >
              {lang === 'th' ? 'รายงานสรุปสั้น' : 'Summary Dossier'}
            </button>
          </div>

          {/* ตั้งค่าหัวหนังสือร้องเรียน */}
          {docStyle === 'formal' && (
            <div className="rounded-[12px] bg-canvas border border-subtle p-3 flex flex-col gap-2.5">
              <div className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-ink">
                  {lang === 'th' ? 'เรียน (หน่วยงานผู้รับเรื่อง)' : 'Addressed To'}
                </span>
                <CustomSelect
                  value={recipientAgencyId}
                  options={THAI_AGENCIES.map((a) => ({
                    value: a.id,
                    label: lang === 'th' ? a.nameTh : a.nameEn,
                    sublabel: a.hotline ? `สายด่วน ${a.hotline}` : a.channelLabelTh,
                  }))}
                  onChange={setRecipientAgencyId}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-ink">
                  {lang === 'th' ? 'เรื่อง' : 'Subject'}
                </label>
                <input
                  type="text"
                  value={subjectText}
                  onChange={(e) => setSubjectText(e.target.value)}
                  className="w-full min-h-[38px] px-2.5 py-1.5 rounded-[8px] bg-card border border-subtle text-[13px] text-ink focus:outline-none focus:border-accent"
                />
              </div>

              <button
                type="button"
                role="checkbox"
                aria-checked={anonymousReporter}
                onClick={() => {
                  playTapSound();
                  setAnonymousReporter((prev) => !prev);
                }}
                className="inline-flex items-center gap-2 text-left text-[13px] font-medium text-ink min-h-[34px]"
              >
                <AnimatedCheck checked={anonymousReporter} size="sm" />
                <span>
                  {lang === 'th'
                    ? 'ขอสงวนชื่อ-ที่อยู่ผู้ร้องเรียน (เพื่อความปลอดภัย)'
                    : 'Keep reporter anonymous (privacy protection)'}
                </span>
              </button>

              {!anonymousReporter && (
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-semibold text-ink">
                    {lang === 'th'
                      ? 'รายชื่อผู้ร้องเรียน / พยานในชุมชน (บรรทัดละ 1 ชื่อ)'
                      : 'Reporter / Witness Names (one per line)'}
                  </label>
                  <textarea
                    rows={2}
                    value={witnessesText}
                    onChange={(e) => setWitnessesText(e.target.value)}
                    placeholder={lang === 'th' ? 'ตัวแทนชุมชนหมู่ ...\nพยานร่วมลงชื่อ ...' : 'Community witness...'}
                    className="w-full px-2.5 py-1.5 rounded-[8px] bg-card border border-subtle text-[13px] text-ink focus:outline-none focus:border-accent"
                  />
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CustomSelect
              ariaLabel={t('reportDateRange')}
              value={dateFilter}
              options={[
                { value: 'all' as const, label: t('filterDateAll') },
                { value: '7d' as const, label: t('filterDate7') },
                { value: '30d' as const, label: t('filterDate30') },
              ]}
              onChange={setDateFilter}
              className="min-w-[155px]"
            />

            <div className="flex items-center gap-2 text-[12px]">
              <button
                type="button"
                onClick={() => setSelectedIds(rangeFiltered.map((l) => l.id))}
                className="font-semibold text-on-accent-soft underline underline-offset-2"
              >
                {t('reportSelectAll')}
              </button>
              <span className="text-ink-muted">·</span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="font-semibold text-ink-secondary underline underline-offset-2"
              >
                {t('reportDeselectAll')}
              </button>
            </div>
          </div>

          {/* Checklist of real incidents */}
          <div className="max-h-[220px] overflow-y-auto divide-y divide-subtle border border-subtle rounded-[10px] bg-canvas">
            {rangeFiltered.map((log) => {
              const checked = selectedIds.includes(log.id);
              return (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => toggleId(log.id)}
                  className="w-full px-3 py-2.5 text-left flex items-start gap-2.5 hover:bg-muted/60"
                >
                  <AnimatedCheck checked={checked} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="font-semibold text-ink truncate">
                        [{t(CATEGORY_MAP[log.category].shortKey)}] #{log.shortCode}
                      </span>
                      <span className="font-mono text-ink-secondary tabular-nums shrink-0">
                        {formatDateShort(log.createdAt, lang)}
                      </span>
                    </div>
                    <p className="text-[12px] text-ink-secondary line-clamp-1 mt-0.5">{log.notes}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-1.5 text-[13px] text-ink">
            <button
              type="button"
              role="checkbox"
              aria-checked={includePhotos}
              onClick={() => {
                playTapSound();
                setIncludePhotos((prev) => !prev);
              }}
              className="inline-flex items-center gap-2.5 text-left min-h-[34px]"
            >
              <AnimatedCheck checked={includePhotos} size="sm" />
              <span>{t('reportIncludePhotos')}</span>
            </button>
            <button
              type="button"
              role="checkbox"
              aria-checked={includeHash}
              onClick={() => {
                playTapSound();
                setIncludeHash((prev) => !prev);
              }}
              className="inline-flex items-center gap-2.5 text-left min-h-[34px]"
            >
              <AnimatedCheck checked={includeHash} size="sm" />
              <span>{t('reportIncludeHash')}</span>
            </button>
            {communityPoints.length > 0 && (
              <button
                type="button"
                role="checkbox"
                aria-checked={includeCommunity}
                onClick={() => {
                  playTapSound();
                  setIncludeCommunity((prev) => !prev);
                }}
                className="inline-flex items-center gap-2.5 text-left min-h-[34px]"
              >
                <AnimatedCheck checked={includeCommunity} size="sm" />
                <span>
                  {lang === 'th'
                    ? `แนบสรุปจุดชุมชนจากเพื่อนบ้าน (+${communityPoints.length} จุด)`
                    : `Include merged neighbor points (+${communityPoints.length})`}
                </span>
              </button>
            )}
          </div>

          <div className="px-3 py-2 rounded-[8px] bg-muted flex items-center justify-between text-[13px]">
            <span className="text-ink-secondary">{t('reportSelectedCount')}</span>
            <span className="font-mono font-bold text-ink tabular-nums">
              {formatNumber(chosenLogs.length, lang)} {t('reportUnitItems')}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={chosenLogs.length === 0}
              onClick={handlePrintPdf}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover disabled:opacity-45 text-[14px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" strokeWidth={2} />
              <span>{t('reportPrintBtn')}</span>
            </button>

            <button
              type="button"
              disabled={chosenLogs.length === 0 || creatingCard}
              onClick={() => void handleCreateLineCard()}
              className="w-full min-h-[44px] px-4 py-2 rounded-[10px] bg-card border border-subtle hover:bg-muted disabled:opacity-45 text-[13px] font-semibold text-ink inline-flex items-center justify-center gap-2"
            >
              <Share2 className="w-4 h-4 text-on-accent-soft" strokeWidth={2} />
              <span>{t('reportLineCardBtn')}</span>
            </button>

            <button
              type="button"
              disabled={chosenLogs.length === 0}
              onClick={() => void handleCopyText()}
              className="w-full min-h-[42px] px-4 py-2 rounded-[10px] bg-muted text-ink hover:opacity-85 disabled:opacity-45 text-[13px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <Copy className="w-4 h-4" strokeWidth={1.75} />
              <span>{t('reportCopyTextBtn')}</span>
            </button>
          </div>
        </div>

        <EvidenceVerifierCard />
      </aside>

      {/* Right 7 Cols: Live A4 Printable Dossier / Formal Thai Letter */}
      <article className="lg:col-span-7 surface-card rounded-[16px] border border-subtle p-5 lg:p-7 flex flex-col gap-5 print:border-0 print:shadow-none print:p-0">
        {docStyle === 'formal' ? (
          <header className="border-b border-subtle pb-4 flex flex-col gap-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="font-mono text-[11px] font-semibold text-ink-secondary">
                AIRTRACE · OFFICIAL CITIZEN PETITION
              </div>
              <div className="font-mono text-[12px] text-ink-secondary tabular-nums">
                {lang === 'th' ? 'วันที่ ' : 'Date: '}
                {formatDateShort(new Date().toISOString(), lang)}
              </div>
            </div>

            <h1 className="text-[18px] font-bold text-ink leading-[1.45]">
              {lang === 'th' ? 'หนังสือร้องเรียนและแนบหลักฐานมลพิษทางอากาศ' : 'Formal Air Pollution Complaint Petition'}
            </h1>

            <div className="text-[13px] leading-[1.7] text-ink flex flex-col gap-0.5">
              <div>
                <strong>{lang === 'th' ? 'เรื่อง: ' : 'Subject: '}</strong>
                {subjectText}
              </div>
              <div>
                <strong>{lang === 'th' ? 'เรียน: ' : 'To: '}</strong>
                {lang === 'th'
                  ? `ผู้มีอำนาจรับผิดชอบ ${recipientAgency.nameTh}`
                  : recipientAgency.nameEn}
              </div>
              <div>
                <strong>{lang === 'th' ? 'ผู้ร้องเรียน: ' : 'Submitted by: '}</strong>
                {anonymousReporter
                  ? lang === 'th'
                    ? 'ประชาชนผู้ได้รับผลกระทบในพื้นที่ (ขอสงวนชื่อ-ที่อยู่เพื่อความปลอดภัย)'
                    : 'Affected local resident (identity withheld for safety)'
                  : witnessList.length > 0
                    ? witnessList.join(', ')
                    : lang === 'th'
                      ? 'ตัวแทนประชาชนในพื้นที่'
                      : 'Local community representative'}
              </div>
            </div>

            <p className="text-[13px] leading-[1.7] text-ink-secondary pt-1">
              {lang === 'th'
                ? 'ข้าพเจ้าและผู้อยู่อาศัยในพื้นที่ได้รับผลกระทบจากปัญหามลพิษทางอากาศซ้ำต่อเนื่อง จึงขอส่งมอบบันทึกหลักฐานภาคประชาชนพร้อมค่าฝุ่นอ้างอิงจากสถานีตรวจวัดภาครัฐตามรายการแนบท้าย เพื่อโปรดพิจารณาส่งเจ้าหน้าที่ลงพื้นที่ตรวจสอบและดำเนินการแก้ไขต่อไป'
                : 'We respectfully submit the attached chronological citizen evidence dossier alongside official Air4Thai monitoring data for your formal inspection and corrective action.'}
            </p>
          </header>
        ) : (
          <header className="border-b border-subtle pb-4 flex items-start justify-between gap-3">
            <div>
              <div className="font-mono text-[11px] font-semibold text-ink-secondary">
                AIRTRACE · CIVIC EVIDENCE DOSSIER
              </div>
              <h1 className="text-[19px] font-bold text-ink mt-1 leading-[1.4]">
                {t('reportDocHeader')}
              </h1>
              <p className="text-[12px] text-ink-secondary mt-0.5">{t('reportDocSub')}</p>
            </div>
            <div className="text-right font-mono text-[12px] text-ink-secondary tabular-nums shrink-0">
              {formatDateShort(new Date().toISOString(), lang)}
            </div>
          </header>
        )}

        {/* Reference & Summary Box */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-[10px] bg-canvas border border-subtle print-break-avoid">
          <div>
            <div className="text-[12px] text-ink-secondary">{t('statsTotalLabel')}</div>
            <div className="font-mono text-[16px] font-bold text-ink tabular-nums">
              {formatNumber(chosenLogs.length, lang)} {t('reportUnitItems')} (
              {t('sevShort')} {formatNumber(stats.avgSeverity, lang, 1)}/5)
            </div>
          </div>
          <div>
            <div className="text-[12px] text-ink-secondary">{t('airTitle')}</div>
            <div className="font-mono text-[14px] font-bold text-ink tabular-nums">
              PM2.5: {airSnapshot.pm25 ?? '–'} · PM10: {airSnapshot.pm10 ?? '–'} µg/m³
            </div>
          </div>
          <div>
            <div className="text-[12px] text-ink-secondary">{t('detailBlurLabel')}</div>
            <div className="font-mono text-[14px] font-bold text-ink tabular-nums">
              ~{blurRadiusM} {t('meterUnit')} · EXIF 0%
            </div>
          </div>

          {/* 5-Tier Official Thailand PCD PM2.5 Reference Legend (Riyadh Civic Standard) */}
          <div className="sm:col-span-3 pt-2.5 border-t border-subtle flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] text-ink-secondary">
              <span className="font-semibold">
                {lang === 'th'
                  ? 'เกณฑ์มาตรฐานค่าฝุ่น PM2.5 กรมควบคุมมลพิษ (µg/m³)'
                  : 'Thailand PCD PM2.5 Reference Scale (µg/m³)'}
              </span>
              <span className="font-mono tabular-nums">0 — 75+ µg/m³</span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {[
                { color: '#0284C7', labelTh: '0–15 ดีมาก', labelEn: '0–15 Very Good' },
                { color: '#15803D', labelTh: '15.1–25 ดี', labelEn: '15.1–25 Good' },
                { color: '#D97706', labelTh: '25.1–37.5 ปานกลาง', labelEn: '25.1–37.5 Mod.' },
                { color: '#EA580C', labelTh: '37.6–75 เริ่มกระทบ', labelEn: '37.6–75 USG' },
                { color: '#DC2626', labelTh: '>75 กระทบสุขภาพ', labelEn: '>75 Unhealthy' },
              ].map((tier) => (
                <div key={tier.labelEn} className="flex flex-col gap-1 min-w-0">
                  <div className="h-1.5 rounded-full" style={{ backgroundColor: tier.color }} />
                  <span className="font-sans text-[11px] leading-[1.45] text-ink-secondary truncate tabular-nums">
                    {lang === 'th' ? tier.labelTh : tier.labelEn}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {patternText && (
          <div className="p-3.5 rounded-[10px] bg-accent-soft/50 border border-subtle print-break-avoid">
            <div className="text-[12px] font-bold text-on-accent-soft">{t('patternTitle')}</div>
            <p className="text-[13px] leading-[1.6] text-ink mt-0.5">{patternText}</p>
          </div>
        )}

        {/* สรุปจุดรวมจากเพื่อนบ้าน (ถ้ามีการนำเข้า) */}
        {includeCommunity && communityPoints.length > 0 && (
          <div className="p-3.5 rounded-[10px] bg-canvas border border-subtle print-break-avoid flex items-start gap-2.5">
            <Users className="w-4 h-4 text-on-accent-soft shrink-0 mt-0.5" strokeWidth={2} />
            <div className="text-[13px] leading-[1.6] text-ink">
              <strong>
                {lang === 'th'
                  ? `หลักฐานเสริมจากชุมชน (+${communityPoints.length} จุดรายงาน จาก ${
                      new Set(communityPoints.map((p) => p.batchId)).size
                    } ชุดไฟล์): `
                  : `Merged community corroboration (+${communityPoints.length} points): `}
              </strong>
              <span className="text-ink-secondary">
                {lang === 'th'
                  ? 'ยืนยันว่าผลกระทบเกิดขึ้นหลายครัวเรือนในบริเวณเดียวกัน (ส่งมอบเฉพาะพิกัดเบลอระดับ 500 ม. เพื่อคุ้มครองผู้แจ้ง)'
                  : 'Confirms multi-household impact across the same zone (500m blurred coordinates only).'}
              </span>
            </div>
          </div>
        )}

        {/* Chronological Evidence Rows */}
        <div className="flex flex-col divide-y divide-subtle border-t border-subtle">
          {chosenLogs.map((log, idx) => {
            const syms = log.symptoms
              .map((id) => t(`sym_${id}` as TranslationKey))
              .join(', ');
            return (
              <div key={log.id} className="py-3.5 flex flex-col gap-2 print-break-avoid">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="text-[14px] font-bold text-ink">
                    {idx + 1}. [{t(CATEGORY_MAP[log.category].labelKey)}] #{log.shortCode}
                  </div>
                  <div className="font-mono text-[12px] text-ink-secondary tabular-nums">
                    {formatDateShort(log.createdAt, lang)} · {formatTimeShort(log.createdAt, lang)} ·{' '}
                    {t('sevShort')} {log.severity}/5
                  </div>
                </div>

                <p className="text-[13px] leading-[1.6] text-ink">{log.notes}</p>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-secondary">
                  <span>
                    {t('symptomsTitle')}: {syms || t('noSymptoms')}
                  </span>
                  <span>
                    {log.areaLabel} ({formatBlurredCoords(log.blurredLat, log.blurredLng)} · ~
                    {log.blurRadiusM} {t('meterUnit')})
                  </span>
                  <span className="font-mono tabular-nums">
                    Air4Thai PM2.5: {log.airSnapshot.pm25 ?? '–'} µg/m³
                  </span>
                </div>

                {includePhotos && log.photoIds.length > 0 && (
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {log.photoIds.slice(0, 2).map((pid) => {
                      const entry = photoMap[pid];
                      if (!entry) return null;
                      return (
                        <figure key={pid} className="flex flex-col gap-1 max-w-[210px]">
                          <img
                            src={entry.url}
                            alt={`Evidence #${log.shortCode}`}
                            className="w-[190px] h-[126px] object-cover rounded-[8px] media-frame"
                          />
                          {includeHash && (
                            <figcaption className="font-mono text-[10px] text-ink-secondary break-all">
                              SHA256: {entry.record.sha256.slice(0, 20)}…
                            </figcaption>
                          )}
                        </figure>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* ท้ายหนังสือลงชื่อ (เฉพาะโหมดหนังสือร้องเรียนราชการ) */}
        {docStyle === 'formal' && (
          <footer className="pt-6 border-t border-subtle print-break-avoid flex flex-col items-end gap-3 text-[13px] text-ink">
            <div className="text-center min-w-[220px] flex flex-col gap-2">
              <span>{lang === 'th' ? 'ขอแสดงความนับถือ' : 'Respectfully submitted,'}</span>
              <div className="h-8 border-b border-dashed border-strong" />
              <span className="text-[12px] text-ink-secondary">
                {anonymousReporter
                  ? lang === 'th'
                    ? '(ผู้ร้องเรียน — ขอสงวนชื่อเพื่อความปลอดภัย)'
                    : '(Anonymous Citizen Reporter)'
                  : witnessList.length > 0
                    ? `(${witnessList[0]}${witnessList.length > 1 ? ` และพยานรวม ${witnessList.length} คน` : ''})`
                    : lang === 'th'
                      ? '(ลงชื่อผู้ร้องเรียน / ตัวแทนชุมชน)'
                      : '(Signature)'}
              </span>
            </div>
          </footer>
        )}
      </article>
    </section>
  );
}
