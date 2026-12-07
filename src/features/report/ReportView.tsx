import { useEffect, useMemo, useState } from 'react';
import {
  Printer,
  Share2,
  Copy,
  ShieldCheck,
  Plus,
} from 'lucide-react';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { AnimatedCheck } from '../../components/ui/AnimatedCheck';
import type { AirSnapshot, BlurRadiusM, IncidentRecord, PhotoRecord } from '../../types/incident';
import { CATEGORY_MAP } from '../../lib/categories';
import { buildPatternSummaryText, computeIncidentStats } from '../../lib/analytics';
import { formatDateShort, formatNumber, formatTimeShort } from '../../lib/format';
import { formatBlurredCoords } from '../../lib/geo';
import { generateLineShareCard } from '../../lib/shareCard';
import { shareContent } from '../../platform';
import { db } from '../../db/database';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/th';
import { playTapSound } from '../../lib/sound';

interface ReportViewProps {
  realLogs: IncidentRecord[];
  airSnapshot: AirSnapshot;
  blurRadiusM: BlurRadiusM;
  onOpenLog: () => void;
  onToast: (msg: string) => void;
}

export function ReportView({
  realLogs,
  airSnapshot,
  blurRadiusM,
  onOpenLog,
  onToast,
}: ReportViewProps) {
  const { t, lang } = useI18n();
  const [selectedIds, setSelectedIds] = useState<string[]>(() => realLogs.map((l) => l.id));
  const [dateFilter, setDateFilter] = useState<'all' | '7d' | '30d'>('all');
  const [includePhotos, setIncludePhotos] = useState(true);
  const [includeHash, setIncludeHash] = useState(true);
  const [creatingCard, setCreatingCard] = useState(false);
  const [photoMap, setPhotoMap] = useState<Record<string, { url: string; record: PhotoRecord }>>({});

  // ซิงก์รายการที่ติ๊กไว้เมื่อมีบันทึกใหม่เพิ่มเข้ามา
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

  // โหลดรูปภาพสำหรับพรีวิว A4 และสั่งพิมพ์ PDF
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
    const lines = [
      t('reportDocHeader'),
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
      <section className="panel-enter surface-card rounded-[16px] border border-subtle p-8 text-center flex flex-col items-center gap-3 max-w-xl mx-auto">
        <ShieldCheck className="w-9 h-9 text-accent" strokeWidth={1.75} />
        <h2 className="text-[14px] font-bold text-ink">{t('reportNoRealLogsTitle')}</h2>
        <p className="text-[12.5px] leading-[1.65] text-ink-secondary">{t('reportNoRealLogsDesc')}</p>
        <button
          type="button"
          onClick={onOpenLog}
          className="min-h-[46px] px-5 py-2.5 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover text-[12.5px] font-semibold inline-flex items-center gap-1.5 mt-1"
        >
          <Plus className="w-4 h-4" strokeWidth={2.2} />
          <span>{t('logIncidentBtn')}</span>
        </button>
      </section>
    );
  }

  const stats = computeIncidentStats(chosenLogs);
  const patternText = buildPatternSummaryText(chosenLogs, lang, t);

  return (
    <section className="panel-enter grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left 5 Cols: Selector & Actions (Hidden when printing) */}
      <aside className="no-print lg:col-span-5 flex flex-col gap-4">
        <div className="surface-card rounded-[16px] border border-subtle p-4 flex flex-col gap-3.5">
          <div>
            <h2 className="text-[14px] font-bold text-ink">{t('reportTitle')}</h2>
            <p className="text-[12px] leading-[1.6] text-ink-secondary mt-1">{t('reportDesc')}</p>
          </div>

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

            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setSelectedIds(rangeFiltered.map((l) => l.id))}
                className="font-semibold text-accent underline underline-offset-2"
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
          <div className="max-h-[260px] overflow-y-auto divide-y divide-subtle border border-subtle rounded-[10px] bg-canvas">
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
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-ink truncate">
                        [{t(CATEGORY_MAP[log.category].shortKey)}] #{log.shortCode}
                      </span>
                      <span className="font-mono text-ink-secondary tabular-nums shrink-0">
                        {formatDateShort(log.createdAt, lang)}
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-secondary line-clamp-1 mt-0.5">{log.notes}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Options พร้อมอนิเมชั่นติ๊กถูก */}
          <div className="flex flex-col gap-2 text-[12px] text-ink">
            <button
              type="button"
              role="checkbox"
              aria-checked={includePhotos}
              onClick={() => {
                playTapSound();
                setIncludePhotos((prev) => !prev);
              }}
              className="inline-flex items-center gap-2.5 text-left min-h-[36px]"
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
              className="inline-flex items-center gap-2.5 text-left min-h-[36px]"
            >
              <AnimatedCheck checked={includeHash} size="sm" />
              <span>{t('reportIncludeHash')}</span>
            </button>
          </div>

          <div className="px-3 py-2 rounded-[8px] bg-muted flex items-center justify-between text-[12px]">
            <span className="text-ink-secondary">{t('reportSelectedCount')}</span>
            <span className="font-mono font-bold text-ink tabular-nums">
              {formatNumber(chosenLogs.length, lang)} {t('reportUnitItems')}
            </span>
          </div>

          {/* Primary Export Buttons */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={chosenLogs.length === 0}
              onClick={handlePrintPdf}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover disabled:opacity-45 text-[12.5px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" strokeWidth={2} />
              <span>{t('reportPrintBtn')}</span>
            </button>

            <button
              type="button"
              disabled={chosenLogs.length === 0 || creatingCard}
              onClick={() => void handleCreateLineCard()}
              className="w-full min-h-[44px] px-4 py-2 rounded-[10px] bg-card border border-subtle hover:bg-muted disabled:opacity-45 text-[12px] font-semibold text-ink inline-flex items-center justify-center gap-2"
            >
              <Share2 className="w-4 h-4 text-accent" strokeWidth={2} />
              <span>{t('reportLineCardBtn')}</span>
            </button>

            <button
              type="button"
              disabled={chosenLogs.length === 0}
              onClick={() => void handleCopyText()}
              className="w-full min-h-[42px] px-4 py-2 rounded-[10px] bg-muted text-ink hover:opacity-85 disabled:opacity-45 text-[12px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <Copy className="w-4 h-4" strokeWidth={1.75} />
              <span>{t('reportCopyTextBtn')}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Right 7 Cols: Live A4 Printable Dossier */}
      <article className="lg:col-span-7 surface-card rounded-[16px] border border-subtle p-5 lg:p-7 flex flex-col gap-5 print:border-0 print:shadow-none print:p-0">
        <header className="border-b border-subtle pb-4 flex items-start justify-between gap-3">
          <div>
            <div className="font-mono text-[10.5px] font-semibold text-ink-secondary">
              AIRTRACE · CIVIC EVIDENCE DOSSIER
            </div>
            <h1 className="text-[16px] font-bold text-ink mt-1 leading-[1.4]">
              {t('reportDocHeader')}
            </h1>
            <p className="text-[11px] text-ink-secondary mt-0.5">{t('reportDocSub')}</p>
          </div>
          <div className="text-right font-mono text-[11px] text-ink-secondary tabular-nums shrink-0">
            {formatDateShort(new Date().toISOString(), lang)}
          </div>
        </header>

        {/* Reference & Summary Box */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-[10px] bg-canvas border border-subtle print-break-avoid">
          <div>
            <div className="text-[11px] text-ink-secondary">{t('statsTotalLabel')}</div>
            <div className="font-mono text-[14px] font-bold text-ink tabular-nums">
              {formatNumber(chosenLogs.length, lang)} {t('reportUnitItems')} (
              {t('sevShort')} {formatNumber(stats.avgSeverity, lang, 1)}/5)
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-secondary">{t('airTitle')}</div>
            <div className="font-mono text-[12.5px] font-bold text-ink tabular-nums">
              PM2.5: {airSnapshot.pm25 ?? '–'} · PM10: {airSnapshot.pm10 ?? '–'} µg/m³
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-secondary">{t('detailBlurLabel')}</div>
            <div className="font-mono text-[12.5px] font-bold text-ink tabular-nums">
              ~{blurRadiusM} {t('meterUnit')} · EXIF 0%
            </div>
          </div>
        </div>

        {patternText && (
          <div className="p-3.5 rounded-[10px] bg-accent-soft/50 border border-subtle print-break-avoid">
            <div className="text-[11px] font-bold text-on-accent-soft">{t('patternTitle')}</div>
            <p className="text-[12px] leading-[1.6] text-ink mt-0.5">{patternText}</p>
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
                  <div className="text-[12.5px] font-bold text-ink">
                    {idx + 1}. [{t(CATEGORY_MAP[log.category].labelKey)}] #{log.shortCode}
                  </div>
                  <div className="font-mono text-[11px] text-ink-secondary tabular-nums">
                    {formatDateShort(log.createdAt, lang)} · {formatTimeShort(log.createdAt, lang)} ·{' '}
                    {t('sevShort')} {log.severity}/5
                  </div>
                </div>

                <p className="text-[12px] leading-[1.6] text-ink">{log.notes}</p>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-secondary">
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
                        <figure key={pid} className="flex flex-col gap-1 max-w-[200px]">
                          <img
                            src={entry.url}
                            alt={`Evidence #${log.shortCode}`}
                            className="w-[180px] h-[120px] object-cover rounded-[8px] media-frame"
                          />
                          {includeHash && (
                            <figcaption className="font-mono text-[10px] text-ink-secondary break-all">
                              SHA256: {entry.record.sha256.slice(0, 18)}…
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
      </article>
    </section>
  );
}
