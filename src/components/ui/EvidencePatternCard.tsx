import { useMemo, useState } from 'react';
import type { IncidentRecord } from '../../types/incident';
import {
  analyzeEvidencePattern,
  formatDurationMinutes,
  formatPatternTimeWindow,
} from '../../lib/analytics';
import { formatNumber } from '../../lib/format';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/th';
import { playTapSound } from '../../lib/sound';

interface EvidencePatternCardProps {
  logs: IncidentRecord[];
  onOpenGlossary?: (term?: string) => void;
}

/**
 * แผนภาพ Upwind Rose 8 ทิศ (±22.5°) แบบ Inline SVG (ธีม Civic Tech ไร้ Glow/Neon)
 * แสดงสัดส่วนทิศลมต้นทางที่พบบ่อยเวลาเกิดเหตุ ตามแนวคิด Smell Pittsburgh (CMU CREATE Lab, 2020)
 */
function UpwindRoseSvg({
  sectorStats,
  dominantId,
  lang,
}: {
  sectorStats: NonNullable<ReturnType<typeof analyzeEvidencePattern>>['sectorStats'];
  dominantId: string | null;
  lang: 'th' | 'en';
}) {
  const cx = 60;
  const cy = 60;
  const maxR = 40;
  const maxCount = Math.max(1, ...sectorStats.map((s) => s.count));

  return (
    <svg
      viewBox="0 0 120 120"
      className="w-[108px] h-[108px] shrink-0"
      role="img"
      aria-label={lang === 'th' ? 'แผนภาพทิศลมต้นทาง 8 ทิศ' : '8-sector upwind rose'}
    >
      {/* วงแหวนอ้างอิง */}
      <circle cx={cx} cy={cy} r={maxR} fill="var(--surface-canvas)" stroke="var(--border-subtle)" strokeWidth="1" />
      <circle cx={cx} cy={cy} r={maxR * 0.55} fill="none" stroke="var(--border-subtle)" strokeWidth="1" strokeDasharray="2 2" />
      <line x1={cx} y1={cy - maxR} x2={cx} y2={cy + maxR} stroke="var(--border-subtle)" strokeWidth="0.9" />
      <line x1={cx - maxR} y1={cy} x2={cx + maxR} y2={cy} stroke="var(--border-subtle)" strokeWidth="0.9" />

      {/* กลีบ 8 ทิศ (ช่วงละ ±22.5°) */}
      {sectorStats.map((entry) => {
        if (entry.count === 0) return null;
        const r = 10 + ((maxR - 10) * entry.count) / maxCount;
        const a1 = ((entry.sector.centerDeg - 21 - 90) * Math.PI) / 180;
        const a2 = ((entry.sector.centerDeg + 21 - 90) * Math.PI) / 180;
        const x1 = cx + Math.cos(a1) * r;
        const y1 = cy + Math.sin(a1) * r;
        const x2 = cx + Math.cos(a2) * r;
        const y2 = cy + Math.sin(a2) * r;
        const isDom = entry.sector.id === dominantId;
        const path = `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;

        return (
          <path
            key={entry.sector.id}
            d={path}
            fill={isDom ? 'var(--accent-primary)' : 'var(--status-warn-dot)'}
            fillOpacity={isDom ? 0.72 : 0.34}
            stroke={isDom ? 'var(--accent-primary)' : 'var(--status-warn-fg)'}
            strokeWidth={isDom ? 1.4 : 0.9}
          />
        );
      })}

      <circle cx={cx} cy={cy} r="3.2" fill="var(--surface-card)" stroke="var(--accent-primary)" strokeWidth="1.5" />

      {/* ทิศหลัก 4 ทิศ */}
      <text x={cx} y="12" textAnchor="middle" fill="var(--ink-secondary)" fontSize="9.5" fontWeight="700">
        {lang === 'th' ? 'น.' : 'N'}
      </text>
      <text x="111" y={cy + 3.5} textAnchor="middle" fill="var(--ink-secondary)" fontSize="9.5" fontWeight="700">
        {lang === 'th' ? 'ตอ.' : 'E'}
      </text>
      <text x={cx} y="114" textAnchor="middle" fill="var(--ink-secondary)" fontSize="9.5" fontWeight="700">
        {lang === 'th' ? 'ต.' : 'S'}
      </text>
      <text x="9" y={cy + 3.5} textAnchor="middle" fill="var(--ink-secondary)" fontSize="9.5" fontWeight="700">
        {lang === 'th' ? 'ตต.' : 'W'}
      </text>
    </svg>
  );
}

export function EvidencePatternCard({ logs, onOpenGlossary }: EvidencePatternCardProps) {
  const { t, lang } = useI18n();
  const [windowDays, setWindowDays] = useState<7 | 30>(30);

  const pattern = useMemo(
    () => analyzeEvidencePattern(logs, windowDays),
    [logs, windowDays]
  );

  if (!pattern || pattern.totalIncidents < 2) return null;

  const topSym = pattern.topSymptoms[0];
  const secondSym = pattern.topSymptoms[1];
  const dominantDuration = formatDurationMinutes(pattern.dominantDurationMinutes ?? undefined, lang);

  return (
    <section className="surface-card rounded-[16px] border border-subtle p-4 flex flex-col gap-3">
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Inline SVG Correlation Icon */}
            <svg
              viewBox="0 0 20 20"
              className="w-4 h-4 text-on-accent-soft shrink-0"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.5" />
              <path
                d="M10 10L14.8 5.2M10 2.5v2M17.5 10h-2M10 17.5v-2M2.5 10h2"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <h3 className="text-[14.5px] font-bold text-ink">{t('evidencePatternTitle')}</h3>
            <span className="px-2 py-0.5 rounded-[6px] bg-accent-soft text-on-accent-soft font-mono text-[11px] font-semibold tabular-nums">
              {pattern.usedFallbackAll
                ? lang === 'th'
                  ? `ทั้งหมด (${pattern.totalIncidents})`
                  : `All (${pattern.totalIncidents})`
                : `${windowDays}d · ${pattern.totalIncidents}`}
            </span>
          </div>
          <p className="text-[12px] text-ink-secondary mt-0.5 leading-[1.45]">
            {t('evidencePatternSub')}
            {onOpenGlossary && (
              <>
                {' '}
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onOpenGlossary('Upwind');
                  }}
                  className="text-on-accent-soft font-semibold underline underline-offset-2 hover:opacity-80"
                >
                  {lang === 'th' ? 'ดูคำนิยาม' : 'Glossary'}
                </button>
              </>
            )}
          </p>
        </div>

        {/* Window Toggle 7d / 30d */}
        <div className="inline-flex rounded-[8px] bg-muted border border-subtle p-0.5 shrink-0">
          {([7, 30] as const).map((days) => {
            const active = windowDays === days;
            return (
              <button
                key={days}
                type="button"
                onClick={() => {
                  playTapSound();
                  setWindowDays(days);
                }}
                className={`min-h-[30px] px-2.5 rounded-[6px] font-mono text-[11.5px] font-semibold tabular-nums transition-colors duration-100 ${
                  active ? 'bg-card text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {lang === 'th' ? `${days} วัน` : `${days}d`}
              </button>
            );
          })}
        </div>
      </header>

      <div className="flex flex-col sm:flex-row items-center sm:items-stretch gap-3.5">
        <div className="rounded-[12px] bg-canvas/85 border border-subtle px-3 py-2 flex flex-col items-center justify-center shrink-0">
          <UpwindRoseSvg
            sectorStats={pattern.sectorStats}
            dominantId={pattern.dominantSector?.sector.id ?? null}
            lang={lang}
          />
          <span className="font-mono text-[10.5px] text-ink-muted tabular-nums mt-0.5">
            {lang === 'th' ? '8 ทิศลม (±22.5°)' : '8 Sectors (±22.5°)'}
          </span>
        </div>

        <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* 1. Dominant Upwind Sector */}
          <div className="rounded-[11px] bg-canvas/80 border border-subtle px-3 py-2.5 flex flex-col justify-between gap-1">
            <span className="text-[11.5px] font-semibold text-ink-muted">
              {t('evidencePatternUpwindLabel')}
            </span>
            {pattern.dominantSector ? (
              <>
                <div className="text-[14px] font-bold text-ink leading-[1.3]">
                  {lang === 'th'
                    ? `ทิศ${pattern.dominantSector.sector.labelTh} (${pattern.dominantSector.sector.id})`
                    : `${pattern.dominantSector.sector.labelEn} (${pattern.dominantSector.sector.id})`}
                </div>
                <div className="font-mono text-[11.5px] text-on-accent-soft font-semibold tabular-nums">
                  {pattern.dominantSector.count}/{pattern.windLoggedCount}{' '}
                  {lang === 'th' ? 'ครั้ง' : 'logs'} ({pattern.dominantSector.sharePct}%) ·{' '}
                  {pattern.dominantSector.avgSpeedKmh} {t('kmhUnit')}
                </div>
              </>
            ) : (
              <div className="text-[12.5px] text-ink-secondary">
                {lang === 'th' ? 'ยังไม่มีข้อมูลลมในบันทึก' : 'No wind records yet'}
              </div>
            )}
          </div>

          {/* 2. Recurrence & Frequency (FIDOL F) */}
          <div className="rounded-[11px] bg-canvas/80 border border-subtle px-3 py-2.5 flex flex-col justify-between gap-1">
            <span className="text-[11.5px] font-semibold text-ink-muted">
              {t('evidencePatternRecurrenceLabel')}
            </span>
            <div className="font-mono text-[15px] font-bold text-ink tabular-nums leading-[1.3]">
              {formatNumber(pattern.totalIncidents, lang)} {lang === 'th' ? 'ครั้ง' : 'logs'}{' '}
              <span className="text-[12px] font-semibold text-ink-secondary">
                (~{formatNumber(pattern.frequencyPerWeek, lang, 1)}/{lang === 'th' ? 'สัปดาห์' : 'wk'})
              </span>
            </div>
            <div className="font-mono text-[11.5px] text-ink-secondary tabular-nums">
              {t('statsAvgSeverity')}: {formatNumber(pattern.avgSeverity, lang, 1)}/5
              {dominantDuration ? ` · ${dominantDuration}` : ''}
            </div>
          </div>

          {/* 3. Peak Time Window */}
          <div className="rounded-[11px] bg-canvas/80 border border-subtle px-3 py-2.5 flex flex-col justify-between gap-1">
            <span className="text-[11.5px] font-semibold text-ink-muted">
              {t('evidencePatternTimeLabel')}
            </span>
            {pattern.peakTimeWindow ? (
              <>
                <div className="text-[13.5px] font-bold text-ink leading-[1.35]">
                  {formatPatternTimeWindow(pattern.peakTimeWindow.id, lang)}
                </div>
                <div className="font-mono text-[11.5px] text-ink-secondary tabular-nums">
                  {pattern.peakTimeWindow.count}/{pattern.totalIncidents}{' '}
                  {lang === 'th' ? 'ครั้ง' : 'logs'} ({pattern.peakTimeWindow.sharePct}%)
                </div>
              </>
            ) : (
              <span className="text-[12.5px] text-ink-secondary">–</span>
            )}
          </div>

          {/* 4. Top Co-Occurring Symptoms */}
          <div className="rounded-[11px] bg-canvas/80 border border-subtle px-3 py-2.5 flex flex-col justify-between gap-1">
            <span className="text-[11.5px] font-semibold text-ink-muted">
              {t('evidencePatternSymptomLabel')}
            </span>
            {topSym ? (
              <>
                <div className="text-[13.5px] font-bold text-ink leading-[1.35] truncate">
                  {t(`sym_${topSym.symptomId}` as TranslationKey)}
                </div>
                <div className="font-mono text-[11.5px] text-ink-secondary tabular-nums truncate">
                  {topSym.count} {lang === 'th' ? 'ครั้ง' : 'logs'} ({topSym.sharePct}%)
                  {secondSym
                    ? ` · ${t(`sym_${secondSym.symptomId}` as TranslationKey)} (${secondSym.count})`
                    : ''}
                </div>
              </>
            ) : (
              <div className="text-[12.5px] text-ink-secondary">{t('noSymptoms')}</div>
            )}
          </div>
        </div>
      </div>

      {/* แถบสรุป FIDOL Receptor & Ringelmann เพิ่มเติม (แสดงเฉพาะเมื่อมีการบันทึก) */}
      {(pattern.vulnerableReceptorCount > 0 || pattern.ringelmannDenseCount > 0) && (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-subtle text-[11.5px]">
          {pattern.ringelmannDenseCount > 0 && pattern.maxRingelmannLevel !== null && (
            <span className="px-2.5 py-0.5 rounded-[6px] bg-warn-bg/80 border border-warn-dot/35 text-warn-fg font-semibold font-mono tabular-nums">
              {lang === 'th'
                ? `ควันทึบ Ringelmann ≥1: ${pattern.ringelmannDenseCount} ครั้ง (สูงสุด #${pattern.maxRingelmannLevel} · ${pattern.maxRingelmannLevel * 20}%)`
                : `Dense smoke Ringelmann ≥1: ${pattern.ringelmannDenseCount} logs (max #${pattern.maxRingelmannLevel} · ${pattern.maxRingelmannLevel * 20}%)`}
            </span>
          )}
          {pattern.vulnerableReceptorCount > 0 && (
            <span className="px-2.5 py-0.5 rounded-[6px] bg-accent-soft border border-accent/25 text-on-accent-soft font-semibold">
              {lang === 'th'
                ? `พื้นที่เปราะบาง (โรงเรียน/รพ./บ้านกลุ่มเสี่ยง): ${pattern.vulnerableReceptorCount} ครั้ง`
                : `Sensitive receptors (school/hospital/vulnerable): ${pattern.vulnerableReceptorCount} logs`}
            </span>
          )}
        </div>
      )}
    </section>
  );
}
