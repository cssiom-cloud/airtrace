import type { Language } from '../../types/incident';
import { formatWindDirection } from '../../lib/format';

interface WindCompassProps {
  directionDeg: number;
  speedKmh: number;
  lang: Language;
  size?: 'sm' | 'md';
}

/**
 * เข็มทิศทิศทางลมแบบเรเดียล (แนว Airy Dashboard)
 * ชี้ทิศต้นทางที่ลมพัดมา พร้อมความเร็วลมแบบ km/h และ m/s
 */
export function WindCompass({ directionDeg, speedKmh, lang, size = 'md' }: WindCompassProps) {
  const windInfo = formatWindDirection(directionDeg, lang);
  const px = size === 'sm' ? 54 : 74;

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 80 80"
      className="shrink-0 select-none"
      role="img"
      aria-label={`${lang === 'th' ? 'ทิศลม' : 'Wind'} ${windInfo.label} ${speedKmh} km/h`}
    >
      <circle
        cx="40"
        cy="40"
        r="35"
        fill="var(--surface-muted)"
        stroke="var(--border-strong)"
        strokeWidth="1"
      />
      <circle
        cx="40"
        cy="40"
        r="24"
        fill="none"
        stroke="var(--border-subtle)"
        strokeWidth="1"
        strokeDasharray="2 3"
      />

      <text x="40" y="15" textAnchor="middle" fill="var(--ink-secondary)" fontSize="9.5" fontWeight="700" className="font-mono">
        N
      </text>
      <text x="68" y="43" textAnchor="middle" fill="var(--ink-muted)" fontSize="9" className="font-mono">
        E
      </text>
      <text x="40" y="72" textAnchor="middle" fill="var(--ink-muted)" fontSize="9" className="font-mono">
        S
      </text>
      <text x="12" y="43" textAnchor="middle" fill="var(--ink-muted)" fontSize="9" className="font-mono">
        W
      </text>

      {/* Arrow pointing FROM source direction toward center/downwind */}
      <g
        transform={`rotate(${Math.round(directionDeg)} 40 40)`}
        className="wind-needle"
      >
        <line
          x1="40"
          y1="56"
          x2="40"
          y2="23"
          stroke="var(--accent-primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <polygon points="40,17 34.5,28 45.5,28" fill="var(--accent-primary)" />
      </g>
      <circle
        cx="40"
        cy="40"
        r="3.5"
        fill="var(--surface-card)"
        stroke="var(--accent-primary)"
        strokeWidth="2"
      />
    </svg>
  );
}
