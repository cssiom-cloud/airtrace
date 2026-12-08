import type { Language, RingelmannLevel } from '../../types/incident';
import { playTapSound } from '../../lib/sound';
import { useI18n } from '../../i18n';

interface RingelmannScalePickerProps {
  value: RingelmannLevel | undefined;
  onChange: (next: RingelmannLevel | undefined) => void;
}

interface RingelmannSpec {
  level: RingelmannLevel;
  opacityPct: number;
  labelTh: string;
  labelEn: string;
  /** สัดส่วนเส้นตารางดำตามมาตรฐานตารางเทียบ Ringelmann (US EPA Visible Emissions) */
  strokeWidth: number;
  fillSolid?: string;
}

export const RINGELMANN_SPECS: readonly RingelmannSpec[] = [
  { level: 0, opacityPct: 0, labelTh: 'ใส / ไม่มีควัน', labelEn: 'Clear', strokeWidth: 0, fillSolid: '#FFFFFF' },
  { level: 1, opacityPct: 20, labelTh: 'ควันจาง 20%', labelEn: '20% Light', strokeWidth: 1.05 },
  { level: 2, opacityPct: 40, labelTh: 'ควันปานกลาง 40%', labelEn: '40% Mod.', strokeWidth: 2.25 },
  { level: 3, opacityPct: 60, labelTh: 'ควันทึบ 60%', labelEn: '60% Dense', strokeWidth: 3.65 },
  { level: 4, opacityPct: 80, labelTh: 'ควันทึบมาก 80%', labelEn: '80% Heavy', strokeWidth: 5.55 },
  { level: 5, opacityPct: 100, labelTh: 'ควันดำทึบ 100%', labelEn: '100% Black', strokeWidth: 0, fillSolid: '#111A16' },
] as const;

/** ลายตาราง Ringelmann แบบ Inline SVG (10x10 ต่อหน่วยตาราง ให้ค่าพื้นที่ดำตรง 0/20/40/60/80/100%) */
export function RingelmannSwatchSvg({
  level,
  className = 'w-full h-9',
}: {
  level: RingelmannLevel;
  className?: string;
}) {
  const spec = RINGELMANN_SPECS[level];
  const patternId = `ringelmann-grid-${level}`;

  return (
    <svg
      viewBox="0 0 60 30"
      className={`${className} rounded-[5px] border border-strong/70 block`}
      aria-hidden="true"
    >
      {spec.fillSolid ? (
        <rect x="0" y="0" width="60" height="30" fill={spec.fillSolid} />
      ) : (
        <>
          <defs>
            <pattern
              id={patternId}
              width="10"
              height="10"
              patternUnits="userSpaceOnUse"
            >
              <rect width="10" height="10" fill="#FFFFFF" />
              <line
                x1="0"
                y1="5"
                x2="10"
                y2="5"
                stroke="#111A16"
                strokeWidth={spec.strokeWidth}
              />
              <line
                x1="5"
                y1="0"
                x2="5"
                y2="10"
                stroke="#111A16"
                strokeWidth={spec.strokeWidth}
              />
            </pattern>
          </defs>
          <rect x="0" y="0" width="60" height="30" fill={`url(#${patternId})`} />
        </>
      )}
    </svg>
  );
}

export function formatRingelmannShort(level: RingelmannLevel, lang: Language): string {
  const pct = level * 20;
  return lang === 'th' ? `Ringelmann เบอร์ ${level} (${pct}%)` : `Ringelmann #${level} (${pct}%)`;
}

export function RingelmannScalePicker({ value, onChange }: RingelmannScalePickerProps) {
  const { t, lang } = useI18n();

  return (
    <section className="rounded-[12px] bg-canvas/85 border border-subtle p-3 flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          {/* Inline SVG Smoke Density Icon */}
          <svg
            viewBox="0 0 20 20"
            className="w-4 h-4 text-ink-secondary shrink-0"
            fill="none"
            aria-hidden="true"
          >
            <rect x="2.5" y="3.5" width="15" height="13" rx="2" stroke="currentColor" strokeWidth="1.5" />
            <line x1="7.5" y1="3.5" x2="7.5" y2="16.5" stroke="currentColor" strokeWidth="1.2" />
            <line x1="12.5" y1="3.5" x2="12.5" y2="16.5" stroke="currentColor" strokeWidth="1.2" />
            <line x1="2.5" y1="10" x2="17.5" y2="10" stroke="currentColor" strokeWidth="1.2" />
          </svg>
          <span className="text-[13px] font-semibold text-ink">{t('ringelmannTitle')}</span>
        </div>

        {value !== undefined && (
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onChange(undefined);
            }}
            className="text-[11.5px] font-semibold text-ink-secondary hover:text-ink underline underline-offset-2"
          >
            {t('ringelmannClear')}
          </button>
        )}
      </div>

      <div
        className="grid grid-cols-3 sm:grid-cols-6 gap-1.5"
        role="radiogroup"
        aria-label={t('ringelmannTitle')}
      >
        {RINGELMANN_SPECS.map((spec) => {
          const selected = value === spec.level;
          const isDense = spec.level >= 1;
          return (
            <button
              key={spec.level}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                playTapSound();
                onChange(selected ? undefined : spec.level);
              }}
              className={`rounded-[9px] border p-1.5 flex flex-col items-center gap-1 text-center transition-colors duration-100 ${
                selected
                  ? isDense
                    ? 'bg-warn-bg/85 border-warn-dot text-ink ring-1 ring-warn-dot/50'
                    : 'bg-accent-soft border-accent text-ink ring-1 ring-accent/40'
                  : 'bg-card border-subtle text-ink hover:bg-muted'
              }`}
            >
              <RingelmannSwatchSvg level={spec.level} className="w-full h-7" />
              <div className="flex items-baseline justify-center gap-1 leading-none">
                <span className="font-mono text-[12px] font-bold tabular-nums">#{spec.level}</span>
                <span className="font-mono text-[10.5px] text-ink-secondary tabular-nums">
                  {spec.opacityPct}%
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <p className="text-[11.5px] leading-[1.5] text-ink-secondary flex items-start gap-1.5">
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${
            value !== undefined && value >= 1 ? 'bg-warn-dot' : 'bg-strong'
          }`}
          aria-hidden="true"
        />
        <span>
          {value !== undefined && (
            <strong className="text-ink mr-1">
              {lang === 'th'
                ? `เลือกเบอร์ ${value} (${RINGELMANN_SPECS[value].labelTh}) ·`
                : `Selected #${value} (${RINGELMANN_SPECS[value].labelEn}) ·`}
            </strong>
          )}
          {t('ringelmannNote')}
        </span>
      </p>
    </section>
  );
}
