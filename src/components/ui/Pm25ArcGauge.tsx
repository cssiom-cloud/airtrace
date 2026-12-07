import type { Language } from '../../types/incident';
import { formatNumber } from '../../lib/format';

interface Pm25ArcGaugeProps {
  pm25: number | null;
  level: 1 | 2 | 3 | 4 | 5;
  lang: Language;
  size?: 'sm' | 'md';
}

/**
 * เกจโค้ง 270 องศาสำหรับแสดงค่า PM2.5 (ผสานแนวคิด Purio + Precision Instrument)
 * ใช้สีตามโทเคนความรุนแรงของ AIRTRACE และบังคับตัวเลข tabular-nums
 */
export function Pm25ArcGauge({ pm25, level, lang, size = 'md' }: Pm25ArcGaugeProps) {
  const maxScale = 120;
  const numericVal = pm25 !== null && Number.isFinite(pm25) ? Math.max(0, pm25) : 0;
  const ratio = pm25 === null ? 0 : Math.min(1, Math.max(0.04, numericVal / maxScale));

  const radius = 58;
  const cx = 76;
  const cy = 74;
  const arcLength = 2 * Math.PI * radius * 0.75; // 270 deg
  const dashOffset = arcLength * (1 - ratio);

  const strokeColor =
    pm25 === null
      ? 'var(--border-strong)'
      : level <= 2
        ? 'var(--status-good-dot)'
        : level <= 4
          ? 'var(--status-warn-dot)'
          : 'var(--status-danger-solid)';

  const dimClass = size === 'sm' ? 'w-[126px] h-[112px]' : 'w-[152px] h-[134px]';

  return (
    <div
      className={`relative ${dimClass} shrink-0 flex items-center justify-center select-none`}
      role="img"
      aria-label={
        pm25 !== null
          ? `PM2.5 ${formatNumber(pm25, lang)} µg/m³`
          : lang === 'th'
            ? 'ไม่มีข้อมูล PM2.5'
            : 'No PM2.5 reading'
      }
    >
      <svg viewBox="0 0 152 138" className="w-full h-full overflow-visible">
        {/* Track 270 deg */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="var(--surface-muted)"
          strokeWidth={11}
          strokeLinecap="round"
          strokeDasharray={`${arcLength.toFixed(1)} 999`}
          transform={`rotate(135 ${cx} ${cy})`}
        />
        {/* Active Arc */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={11}
          strokeLinecap="round"
          strokeDasharray={`${arcLength.toFixed(1)} 999`}
          strokeDashoffset={dashOffset.toFixed(1)}
          transform={`rotate(135 ${cx} ${cy})`}
          className="gauge-arc-stroke"
        />

        {/* Center Value */}
        <text
          x={cx}
          y={cy - 2}
          textAnchor="middle"
          fill="var(--ink-primary)"
          fontSize={size === 'sm' ? 28 : 31}
          fontWeight={700}
          className="font-mono tabular-nums"
        >
          {pm25 !== null ? formatNumber(pm25, lang) : '–'}
        </text>
        <text
          x={cx}
          y={cy + 18}
          textAnchor="middle"
          fill="var(--ink-secondary)"
          fontSize={11.5}
          fontWeight={500}
          className="font-mono"
        >
          µg/m³ PM2.5
        </text>

        {/* Scale anchors */}
        <text
          x={29}
          y={128}
          textAnchor="middle"
          fill="var(--ink-muted)"
          fontSize={10.5}
          className="font-mono tabular-nums"
        >
          0
        </text>
        <text
          x={123}
          y={128}
          textAnchor="middle"
          fill="var(--ink-muted)"
          fontSize={10.5}
          className="font-mono tabular-nums"
        >
          120+
        </text>
      </svg>
    </div>
  );
}
