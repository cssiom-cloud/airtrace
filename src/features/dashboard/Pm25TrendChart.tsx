import { useEffect, useMemo, useState } from 'react';
import { TrendingUp, Clock, Flame } from 'lucide-react';
import type { HealthGroup, IncidentRecord, Language } from '../../types/incident';
import { fetchPm25Trend7dAnd24h, type Pm25TrendResult } from '../../lib/weather';
import { HEALTH_PROFILES } from '../../lib/healthProfile';
import { playTapSound } from '../../lib/sound';

interface Pm25TrendChartProps {
  lat: number;
  lng: number;
  logs: IncidentRecord[];
  healthGroup: HealthGroup;
  nearbyHotspotCount: number;
  lang: Language;
  onOpenMap: () => void;
}

export function Pm25TrendChart({
  lat,
  lng,
  logs,
  healthGroup,
  nearbyHotspotCount,
  lang,
  onOpenMap,
}: Pm25TrendChartProps) {
  const [mode, setMode] = useState<'7d' | '24h'>('7d');
  const [trend, setTrend] = useState<Pm25TrendResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPm25Trend7dAnd24h(lat, lng)
      .then((res) => {
        if (active) setTrend(res);
      })
      .catch(() => {
        if (active) setTrend(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [lat, lng]);

  const threshold = HEALTH_PROFILES[healthGroup].warnPm25;

  // นับจำนวนเหตุการณ์ที่ผู้ใช้บันทึกในแต่ละวัน (YYYY-MM-DD) เพื่อเทียบกับกราฟ PM2.5
  const logCountByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const log of logs) {
      const key = log.createdAt.slice(0, 10);
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [logs]);

  const points =
    mode === '7d'
      ? (trend?.dailyPast7 || []).map((d) => ({
          key: d.dateIso,
          label: new Intl.DateTimeFormat(lang === 'th' ? 'th-TH' : 'en-GB', {
            day: 'numeric',
            month: 'short',
          }).format(new Date(`${d.dateIso}T12:00:00`)),
          value: d.avgPm25,
          peak: d.maxPm25,
          loggedCount: logCountByDay.get(d.dateIso) || 0,
        }))
      : (trend?.next24h || []).map((slot) => ({
          key: slot.isoTime,
          label: slot.hourLabel,
          value: slot.pm25,
          peak: slot.pm25,
          loggedCount: 0,
        }));

  const maxY = Math.max(threshold + 15, ...points.map((p) => p.peak), 55);
  const thresholdPct = Math.min(92, Math.max(8, (threshold / maxY) * 100));

  return (
    <section className="surface-card stagger-card rounded-[18px] border border-subtle p-4 lg:p-5 flex flex-col gap-3.5">
      <header className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-on-accent-soft shrink-0" strokeWidth={2} />
          <h3 className="text-[14px] font-bold text-ink">
            {lang === 'th' ? 'แนวโน้มค่าฝุ่น PM2.5' : 'PM2.5 Trend & Forecast'}
          </h3>
        </div>

        <div
          className="relative inline-grid grid-cols-2 p-0.5 rounded-[8px] bg-muted border border-subtle"
          role="tablist"
        >
          <span
            aria-hidden="true"
            className="sliding-pill absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-[6px] bg-card shadow-xs pointer-events-none"
            style={{ transform: mode === '24h' ? 'translateX(100%)' : 'translateX(0%)' }}
          />
          <button
            type="button"
            role="tab"
            aria-selected={mode === '7d'}
            onClick={() => {
              playTapSound();
              setMode('7d');
            }}
            className={`relative z-10 min-h-[36px] px-3 text-[12px] font-semibold leading-[1.4] ${
              mode === '7d' ? 'text-ink' : 'text-ink-secondary'
            }`}
          >
            {lang === 'th' ? 'ย้อนหลัง 7 วัน' : 'Past 7 Days'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === '24h'}
            onClick={() => {
              playTapSound();
              setMode('24h');
            }}
            className={`relative z-10 min-h-[36px] px-3 text-[12px] font-semibold leading-[1.4] inline-flex items-center justify-center gap-1 ${
              mode === '24h' ? 'text-ink' : 'text-ink-secondary'
            }`}
          >
            <Clock className="w-3 h-3" strokeWidth={2} />
            <span>{lang === 'th' ? 'พยากรณ์ 24 ชม.' : 'Next 24h'}</span>
          </button>
        </div>
      </header>

      {loading ? (
        <div className="h-[146px] rounded-[10px] bg-muted animate-pulse" />
      ) : points.length === 0 ? (
        <div className="h-[120px] rounded-[10px] bg-canvas border border-subtle flex items-center justify-center text-[13px] text-ink-secondary px-4 text-center">
          {lang === 'th'
            ? 'ยังโหลดกราฟย้อนหลังไม่ได้ในโหมดออฟไลน์'
            : 'Trend chart unavailable while offline'}
        </div>
      ) : (
        <div className="relative pt-4 pb-1">
          {/* เส้นกริดแนวนอนบางๆ แบบ Airy Dashboard */}
          <div className="pointer-events-none absolute inset-x-0 top-6 bottom-7 flex flex-col justify-between opacity-45">
            <div className="border-t border-subtle" />
            <div className="border-t border-subtle" />
            <div className="border-t border-subtle" />
          </div>

          {/* เส้นประเกณฑ์ปลอดภัยตามกลุ่มสุขภาพของผู้ใช้ */}
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-warn-dot/80 z-10 flex justify-end"
            style={{ bottom: `calc(${thresholdPct}% * 0.72 + 28px)` }}
          >
            <span className="font-mono text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-warn-bg border border-warn-dot/30 text-warn-fg -mt-3">
              {lang === 'th' ? 'เกณฑ์กลุ่มคุณ' : 'Your limit'} {threshold}
            </span>
          </div>

          <div className="grid grid-cols-7 sm:grid-cols-8 gap-1.5 items-end h-[132px]">
            {points.map((p) => {
              const heightPct = Math.max(10, Math.round((p.value / maxY) * 100));
              const isOver = p.value >= threshold;
              return (
                <div
                  key={p.key}
                  className="flex flex-col items-center justify-end h-full gap-1 min-w-0"
                  title={`${p.label}: ${p.value} µg/m³${p.loggedCount > 0 ? ` (${p.loggedCount} logs)` : ''}`}
                >
                  <span className="font-mono text-[11.5px] font-semibold text-ink tabular-nums leading-[1.25]">
                    {p.value}
                  </span>
                  <div className="w-full max-w-[30px] flex-1 flex items-end justify-center relative">
                    <div
                      className={`w-full rounded-t-[6px] transition-[height] duration-300 ease-out ${
                        isOver ? 'bg-warn-dot/85' : 'bg-accent/75'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                    {p.loggedCount > 0 && (
                      <span
                        className="absolute -top-2 w-4 h-4 rounded-full bg-danger-solid text-on-danger font-mono text-[10px] font-bold flex items-center justify-center shadow-xs"
                        title={`${p.loggedCount} ${lang === 'th' ? 'บันทึกของคุณ' : 'your logs'}`}
                      >
                        {p.loggedCount}
                      </span>
                    )}
                  </div>
                  <span className="text-[11.5px] text-ink-secondary truncate max-w-full leading-[1.45]">
                    {p.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <footer className="pt-2.5 border-t border-subtle flex items-center justify-between gap-2 flex-wrap text-[12px]">
        <span className="text-ink-secondary">
          {mode === '7d'
            ? lang === 'th'
              ? 'จุดสีแดงบนแท่ง = วันที่คุณกดบันทึกเหตุการณ์'
              : 'Red badge = days you logged an incident'
            : lang === 'th'
              ? 'คาดการณ์ราย 3 ชั่วโมงจาก Open-Meteo'
              : '3-hour forecast from Open-Meteo'}
        </span>

        <button
          type="button"
          onClick={onOpenMap}
          className="inline-flex items-center gap-1 font-semibold text-on-accent-soft hover:underline"
        >
          <Flame className="w-3.5 h-3.5 text-warn-dot" strokeWidth={2} />
          <span>
            {lang === 'th'
              ? `จุดความร้อนใกล้พื้นที่ (50 กม.): ${nearbyHotspotCount} จุด`
              : `Nearby fire hotspots (50 km): ${nearbyHotspotCount}`}
          </span>
        </button>
      </footer>
    </section>
  );
}
