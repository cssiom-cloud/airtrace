import { useEffect, useState } from 'react';
import {
  RefreshCw,
  ArrowRight,
  FileText,
  Landmark,
  HeartPulse,
  Smartphone,
  Camera,
  MapPin,
  Repeat,
  Zap,
  AlertCircle,
  Shield,
  Thermometer,
  Droplets,
  Crosshair,
  Settings,
} from 'lucide-react';
import {
  POLLUTION_CATEGORIES,
  type AirSnapshot,
  type AirStation,
  type BlurRadiusM,
  type FireHotspot,
  type HealthGroup,
  type IncidentRecord,
  type LiveWeatherPoint,
  type NavTab,
  type UserLocationSetting,
} from '../../types/incident';
import { CATEGORY_MAP, getAqiStatus, getSeverityColorVar } from '../../lib/categories';
import { buildPatternSummaryText, computeIncidentStats, type TimeBucket } from '../../lib/analytics';
import {
  formatNumber,
  formatRelativeDateTime,
  formatTimeShort,
  formatWindDirection,
} from '../../lib/format';
import { describeWeatherCode, fetchWeatherAndAirAtPoint, getAirQualityBadge } from '../../lib/weather';
import { evaluatePersonalRisk, HEALTH_PROFILES } from '../../lib/healthProfile';
import { getNearbyHotspots } from '../../lib/hotspots';
import { HealthGuideCard } from '../../components/ui/HealthGuideCard';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { MiniLeafletMap } from '../map/MiniLeafletMap';
import { Pm25TrendChart } from './Pm25TrendChart';
import { isNativeApp } from '../../platform';
import { useI18n } from '../../i18n';
import { playTapSound } from '../../lib/sound';

interface DashboardViewProps {
  logs: IncidentRecord[];
  stations: AirStation[];
  selectedStation: AirStation;
  airSnapshot: AirSnapshot;
  airLoading: boolean;
  airError: boolean;
  blurRadiusM: BlurRadiusM;
  theme: 'light' | 'dark';
  userLocation: UserLocationSetting | null;
  healthGroup: HealthGroup;
  onChangeHealthGroup: (group: HealthGroup) => void;
  hotspots: FireHotspot[];
  privacyVeil: boolean;
  locatingUser: boolean;
  onDetectLocation: () => void;
  onPickLocationOnMap: () => void;
  onOpenSettings: () => void;
  onRefreshAir: () => void;
  onSelectStationId: (stationId: string) => void;
  onNavigate: (tab: NavTab) => void;
  onOpenLog: () => void;
  onOpenQuickCapture: () => void;
  onInspectIncident: (record: IncidentRecord) => void;
  onEditIncident: (record: IncidentRecord) => void;
}

export function DashboardView({
  logs,
  stations,
  selectedStation,
  airSnapshot,
  airLoading,
  airError,
  blurRadiusM,
  theme,
  userLocation,
  healthGroup,
  onChangeHealthGroup,
  hotspots,
  privacyVeil,
  locatingUser,
  onDetectLocation,
  onPickLocationOnMap,
  onOpenSettings,
  onRefreshAir,
  onSelectStationId,
  onNavigate,
  onOpenLog,
  onOpenQuickCapture,
  onInspectIncident,
  onEditIncident,
}: DashboardViewProps) {
  const { t, lang } = useI18n();
  const native = isNativeApp();
  const [liveWeather, setLiveWeather] = useState<LiveWeatherPoint | null>(null);

  useEffect(() => {
    let active = true;
    const targetLat = userLocation ? userLocation.lat : selectedStation.lat;
    const targetLng = userLocation ? userLocation.lng : selectedStation.lng;
    fetchWeatherAndAirAtPoint(targetLat, targetLng, {
      id: userLocation ? 'user-area' : selectedStation.stationId,
      nameTh: userLocation ? userLocation.label || selectedStation.nameTh : selectedStation.nameTh,
      nameEn: userLocation ? userLocation.label || selectedStation.nameEn : selectedStation.nameEn,
    })
      .then((wx) => {
        if (active) setLiveWeather(wx);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [
    userLocation,
    selectedStation.stationId,
    selectedStation.lat,
    selectedStation.lng,
    selectedStation.nameTh,
    selectedStation.nameEn,
  ]);

  const stats = computeIncidentStats(logs);
  const patternText = buildPatternSummaryText(logs, lang, t);

  const effectivePm25 = airSnapshot.pm25 ?? liveWeather?.pm25 ?? null;
  const effectivePm10 = airSnapshot.pm10 ?? liveWeather?.pm10 ?? null;
  const effectiveWind = liveWeather?.wind || airSnapshot.wind || null;
  const aqi = getAqiStatus(effectivePm25, airSnapshot.aqiLevel);
  const verdict = getAirQualityBadge(effectivePm25, lang);
  const windInfo = effectiveWind ? formatWindDirection(effectiveWind.directionDeg, lang) : null;
  const personalRisk = evaluatePersonalRisk(effectivePm25, healthGroup, lang);
  const centerLat = userLocation ? userLocation.lat : selectedStation.lat;
  const centerLng = userLocation ? userLocation.lng : selectedStation.lng;
  const nearbyHotspotCount = getNearbyHotspots(hotspots, centerLat, centerLng, 50).length;

  const sourceLabelMap: Record<AirSnapshot['source'], string> = {
    live: t('airSourceLive'),
    'github-json': t('airSourceGithub'),
    cache: t('airSourceCache'),
    fallback: t('airSourceFallback'),
  };

  const recentLogs = logs.slice(0, 4);
  const maxTimeBucket = Math.max(
    1,
    stats.timeBuckets.morning,
    stats.timeBuckets.afternoon,
    stats.timeBuckets.evening,
    stats.timeBuckets.night
  );

  const timeRows: { id: TimeBucket; label: string }[] = [
    { id: 'morning', label: t('timeMorning') },
    { id: 'afternoon', label: t('timeAfternoon') },
    { id: 'evening', label: t('timeEvening') },
    { id: 'night', label: t('timeNight') },
  ];

  const stationOptions = stations.map((s) => ({
    value: s.stationId,
    label: lang === 'th' ? s.nameTh : s.nameEn,
    sublabel: lang === 'th' ? s.areaTh : s.areaEn,
  }));

  return (
    <section className="panel-enter grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
      {/* Left 7 Columns */}
      <div className="lg:col-span-7 flex flex-col gap-4">
        {/* แถบตั้งค่าพื้นที่และเริ่มเทสจริงเมื่อยังไม่มีข้อมูล */}
        {logs.length === 0 && (
          <section className="surface-card stagger-card rounded-[18px] border border-accent/35 bg-accent-soft/35 p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div>
                <h2 className="text-[15px] font-bold text-ink leading-[1.4]">
                  {lang === 'th'
                    ? 'พร้อมใช้งานจริง — ระบุตำแหน่งและปรับตั้งค่าได้เลย'
                    : 'Clean workspace ready — set your area & preferences'}
                </h2>
                <p className="text-[13px] leading-[1.55] text-ink-secondary mt-0.5">
                  {userLocation
                    ? lang === 'th'
                      ? `พื้นที่ปัจจุบัน: ${userLocation.label} (เบลอ ~${blurRadiusM} ม.) · ยังไม่มีบันทึกเหตุการณ์ในเครื่อง`
                      : `Current area: ${userLocation.label} (blurred ~${blurRadiusM}m) · 0 records stored`
                    : lang === 'th'
                      ? 'ระบบเริ่มต้นแบบไม่มีข้อมูลค้าง กดระบุตำแหน่งเพื่อจับสถานีใกล้ตัวและเช็กค่าฝุ่นจริง หรือปรับตั้งค่าก่อนเริ่มบันทึกได้ทันที'
                      : 'Starts completely empty for real testing. Set your location to match the nearest station or open settings first.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={locatingUser}
                onClick={() => {
                  playTapSound();
                  onDetectLocation();
                }}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover disabled:opacity-60 active:scale-[0.97] text-[13px] font-semibold"
              >
                <Crosshair className={`w-4 h-4 ${locatingUser ? 'animate-spin' : ''}`} strokeWidth={2} />
                <span>
                  {locatingUser
                    ? t('logGpsLoading')
                    : lang === 'th'
                      ? 'ระบุตำแหน่งของฉัน (GPS)'
                      : 'Use My Location (GPS)'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onPickLocationOnMap();
                }}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-[10px] bg-card border border-subtle hover:bg-muted active:scale-[0.97] text-[13px] font-semibold text-ink"
              >
                <MapPin className="w-4 h-4 text-on-accent-soft" strokeWidth={2} />
                <span>{lang === 'th' ? 'เลือกพื้นที่บนแผนที่' : 'Pick area on map'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onOpenSettings();
                }}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-[10px] bg-card border border-subtle hover:bg-muted active:scale-[0.97] text-[13px] font-semibold text-ink"
              >
                <Settings className="w-4 h-4 text-ink-secondary" strokeWidth={1.85} />
                <span>{lang === 'th' ? 'ปรับตั้งค่าแอป' : 'App settings'}</span>
              </button>
            </div>
          </section>
        )}

        {/* Official Air4Thai + Live Open-Meteo Weather Card */}
        <article className="surface-card stagger-card rounded-[18px] border border-subtle p-4 lg:p-5">
          <header className="flex items-start justify-between gap-2 mb-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-[15px] font-semibold leading-[1.45] text-ink">
                {t('airTitle')}
              </h2>
              <span className="px-2 py-0.5 rounded-[6px] bg-muted border border-subtle font-mono text-[11px] font-medium text-ink-secondary">
                {t('airBadge')}
              </span>
            </div>

            <button
              type="button"
              disabled={airLoading}
              onClick={() => {
                playTapSound();
                onRefreshAir();
              }}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[8px] bg-canvas border border-subtle text-[13px] font-semibold text-ink hover:bg-muted active:scale-[0.97]"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-ink-secondary ${airLoading ? 'animate-spin' : ''}`}
                strokeWidth={2}
              />
              <span>{airLoading ? t('airUpdating') : t('airRefresh')}</span>
              <span className="font-mono text-[12px] text-ink-secondary tabular-nums">
                {formatTimeShort(airSnapshot.fetchedAt, lang)}
              </span>
            </button>
          </header>

          {airError && (
            <div className="mb-3 px-3 py-2 rounded-[8px] bg-warn-bg text-warn-fg text-[12px] flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={2} />
                <span>{t('airErrorMsg')}</span>
              </span>
              <button
                type="button"
                onClick={onRefreshAir}
                className="font-semibold underline shrink-0"
              >
                {t('airRetry')}
              </button>
            </div>
          )}

          {airLoading && effectivePm25 === null ? (
            <div className="grid grid-cols-2 gap-4 py-4 border-y border-subtle">
              <div className="h-14 rounded-[8px] bg-muted animate-pulse" />
              <div className="h-14 rounded-[8px] bg-muted animate-pulse" />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-4 items-center border-y border-subtle py-4">
              <div className="sm:pr-5 flex flex-col gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-[32px] lg:text-[36px] font-bold leading-[1.08] tracking-[-0.025em] text-ink tabular-nums">
                    {effectivePm25 !== null ? formatNumber(effectivePm25, lang) : '–'}
                  </span>
                  <span className="font-mono text-[12px] text-ink-secondary">µg/m³ PM2.5</span>
                </div>
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold ${aqi.badgeClass}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${aqi.dotClass}`} aria-hidden="true" />
                    <span>{t(aqi.labelKey)}</span>
                  </span>
                </div>
              </div>

              <div className="sm:pl-5 sm:border-l border-subtle flex flex-col gap-2.5 min-w-0">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] leading-[1.4] text-ink-secondary">
                      {t('airStationLabel')}
                    </span>
                    <button
                      type="button"
                      disabled={locatingUser}
                      onClick={() => {
                        playTapSound();
                        onDetectLocation();
                      }}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-on-accent-soft hover:underline"
                    >
                      <Crosshair className={`w-3.5 h-3.5 ${locatingUser ? 'animate-spin' : ''}`} strokeWidth={2} />
                      <span>{lang === 'th' ? 'ใช้ตำแหน่งฉัน' : 'My GPS'}</span>
                    </button>
                  </div>
                  <CustomSelect
                    ariaLabel={t('airStationLabel')}
                    value={selectedStation.stationId}
                    options={stationOptions}
                    onChange={onSelectStationId}
                    searchable
                    searchPlaceholder={lang === 'th' ? 'ค้นหาชื่อสถานีหรือจังหวัด...' : 'Search station...'}
                  />
                </div>

                <div className="flex items-center gap-3 flex-wrap font-mono text-[12px] text-ink-secondary tabular-nums">
                  <span>PM10: {effectivePm10 !== null ? `${effectivePm10} µg/m³` : '–'}</span>
                  {liveWeather?.tempC !== null && liveWeather && (
                    <span className="inline-flex items-center gap-1 font-sans text-[12px] text-ink">
                      <Thermometer className="w-3.5 h-3.5 text-ink-secondary" />
                      {liveWeather.tempC}°C · {describeWeatherCode(liveWeather.weatherCode, lang)}
                    </span>
                  )}
                  {liveWeather?.humidityPct !== null && liveWeather && (
                    <span className="inline-flex items-center gap-0.5">
                      <Droplets className="w-3.5 h-3.5" />
                      {liveWeather.humidityPct}%
                    </span>
                  )}
                  {effectiveWind && windInfo && (
                    <span className="font-sans text-[12px] text-ink-secondary">
                      {t('airWindLabel')}: {windInfo.arrow} {windInfo.label} (
                      <span className="font-mono tabular-nums">
                        {effectiveWind.speedKmh} {t('kmhUnit')}
                      </span>
                      )
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="pt-2.5 flex items-center justify-between gap-2 flex-wrap text-[12px]">
            <span className="font-medium text-ink">{verdict.verdict}</span>
            <span className="text-ink-muted">{sourceLabelMap[airSnapshot.source]}</span>
          </div>
        </article>

        {/* Personal Health Sensitivity Risk Card */}
        <section
          className={`surface-card stagger-card rounded-[16px] border p-4 flex flex-col gap-3 ${
            personalRisk.status === 'danger'
              ? 'border-danger-solid/45 bg-danger-bg/45'
              : personalRisk.status === 'warn'
                ? 'border-warn-dot/45 bg-warn-bg/45'
                : 'border-subtle'
          }`}
          style={{ animationDelay: '25ms' }}
        >
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <HeartPulse
                  className={`w-4 h-4 shrink-0 ${
                    personalRisk.status === 'danger'
                      ? 'text-danger-fg'
                      : personalRisk.status === 'warn'
                        ? 'text-warn-fg'
                        : 'text-on-accent-soft'
                  }`}
                  strokeWidth={2}
                />
                <span className="text-[14px] font-bold text-ink leading-[1.4]">
                  {personalRisk.headline}
                </span>
              </div>
              <p className="text-[13px] text-ink-secondary leading-[1.55] mt-1">
                {personalRisk.advice}
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-[6px] bg-card border border-subtle font-mono text-[11px] font-semibold text-ink tabular-nums shrink-0">
              {lang === 'th' ? 'เกณฑ์' : 'Limit'} {personalRisk.threshold} µg/m³
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(['general', 'sensitive', 'respiratory'] as HealthGroup[]).map((gid) => {
              const active = healthGroup === gid;
              const shortLabel =
                gid === 'general'
                  ? lang === 'th'
                    ? 'บุคคลทั่วไป'
                    : 'General'
                  : gid === 'sensitive'
                    ? lang === 'th'
                      ? 'เด็ก / ผู้สูงอายุ'
                      : 'Sensitive'
                    : lang === 'th'
                      ? 'หอบหืด / ภูมิแพ้'
                      : 'Respiratory';
              return (
                <button
                  key={gid}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    playTapSound();
                    onChangeHealthGroup(gid);
                  }}
                  title={lang === 'th' ? HEALTH_PROFILES[gid].descTh : HEALTH_PROFILES[gid].descEn}
                  className={`min-h-[34px] px-2.5 py-1 rounded-[8px] border text-[12px] font-semibold transition-colors active:scale-[0.97] ${
                    active
                      ? 'bg-accent text-on-accent border-accent'
                      : 'bg-card text-ink-secondary border-subtle hover:text-ink hover:bg-muted'
                  }`}
                >
                  {shortLabel}
                </button>
              );
            })}
          </div>
        </section>

        {/* 7-Day History + 24h PM2.5 Forecast Chart */}
        <Pm25TrendChart
          lat={centerLat}
          lng={centerLng}
          logs={logs}
          healthGroup={healthGroup}
          nearbyHotspotCount={nearbyHotspotCount}
          lang={lang}
          onOpenMap={() => onNavigate('map')}
        />

        {/* Health Protection Notice */}
        <HealthGuideCard symptoms={[]} pm25={effectivePm25} />

        {/* Mobile Quick Capture Bar */}
        <div className="lg:hidden grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onOpenLog();
            }}
            className="min-h-[48px] px-3.5 py-2.5 rounded-[12px] bg-accent text-on-accent text-[14px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98]"
          >
            <span>+ {t('logIncidentBtn')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onOpenQuickCapture();
            }}
            className="min-h-[48px] px-3.5 py-2.5 rounded-[12px] bg-card border border-subtle text-ink text-[14px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98]"
          >
            <Zap className="w-4 h-4 text-on-accent-soft" strokeWidth={2} />
            <span>{t('quickCaptureBtn')}</span>
          </button>
        </div>

        {/* Evidence Stats + 5 Categories + Time-of-Day */}
        <section
          className="surface-card stagger-card rounded-[18px] border border-subtle p-4 lg:p-5 flex flex-col gap-4"
          style={{ animationDelay: '45ms' }}
        >
          <div className="grid grid-cols-3 gap-3 pb-3 border-b border-subtle">
            <div>
              <div className="text-[12px] text-ink-secondary leading-[1.45]">
                {t('statsTotalLabel')}
              </div>
              <div className="font-mono text-[21px] font-bold text-ink tabular-nums mt-0.5">
                {formatNumber(stats.total, lang)}
              </div>
            </div>
            <div className="border-l border-subtle pl-3">
              <div className="text-[12px] text-ink-secondary leading-[1.45]">
                {t('statsAvgSeverity')}
              </div>
              <div className="font-mono text-[21px] font-bold text-ink tabular-nums mt-0.5">
                {stats.total > 0 ? `${formatNumber(stats.avgSeverity, lang, 1)}/5` : '–'}
              </div>
            </div>
            <div className="border-l border-subtle pl-3">
              <div className="text-[12px] text-ink-secondary leading-[1.45]">
                {stats.draftCount > 0 ? t('statsDraftCount') : t('statsTopCategory')}
              </div>
              <div className="text-[14px] font-bold text-ink mt-1.5 leading-[1.4] truncate">
                {stats.draftCount > 0
                  ? `${formatNumber(stats.draftCount, lang)}`
                  : stats.topCategory
                    ? t(CATEGORY_MAP[stats.topCategory].shortKey)
                    : '–'}
              </div>
            </div>
          </div>

          {/* 5-Category Stacked Bar */}
          <div className="flex flex-col gap-2">
            <div className="text-[13px] font-semibold text-ink">{t('statsCategoriesTitle')}</div>
            <div
              className="w-full h-2.5 rounded-full bg-muted overflow-hidden flex divide-x-2 divide-card"
              role="img"
              aria-label={t('statsCategoriesTitle')}
            >
              {POLLUTION_CATEGORIES.map((cat) => {
                const pct = stats.total > 0 ? (stats.categoryCounts[cat] / stats.total) * 100 : 0;
                if (pct <= 0) return null;
                return (
                  <div
                    key={cat}
                    className={`h-full transition-all duration-300 ${CATEGORY_MAP[cat].barClass}`}
                    style={{ width: `${pct}%` }}
                  />
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-ink-secondary tabular-nums">
              {POLLUTION_CATEGORIES.map((cat) => (
                <span key={cat} className="inline-flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${CATEGORY_MAP[cat].barClass}`}
                    aria-hidden="true"
                  />
                  <span>
                    {t(CATEGORY_MAP[cat].shortKey)} {formatNumber(stats.categoryCounts[cat], lang)}
                  </span>
                </span>
              ))}
            </div>
          </div>

          {/* Time-of-Day Distribution */}
          <div className="pt-3 border-t border-subtle flex flex-col gap-2">
            <div className="text-[13px] font-semibold text-ink">{t('statsTimeOfDayTitle')}</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {timeRows.map((row) => {
                const count = stats.timeBuckets[row.id];
                const pct = Math.round((count / maxTimeBucket) * 100);
                return (
                  <div
                    key={row.id}
                    className="rounded-[10px] bg-canvas border border-subtle p-2.5 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between text-[12px] text-ink-secondary">
                      <span className="truncate">{row.label}</span>
                      <span className="font-mono font-semibold text-ink tabular-nums">{count}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-accent transition-all duration-300"
                        style={{ width: `${count > 0 ? Math.max(12, pct) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recurring Pattern Summary */}
          <div className="rounded-[12px] bg-accent-soft/65 border border-subtle p-3.5 flex items-start gap-2.5">
            <Repeat className="w-[18px] h-[18px] text-on-accent-soft shrink-0 mt-0.5" strokeWidth={2} />
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-on-accent-soft">{t('patternTitle')}</div>
              <p className="text-[13px] leading-[1.6] text-ink mt-0.5">
                {patternText || t('patternEmpty')}
              </p>
            </div>
          </div>
        </section>

        {/* Recent Logs */}
        <section className="flex flex-col gap-2.5 stagger-card" style={{ animationDelay: '90ms' }}>
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 className="text-[15px] font-semibold text-ink">{t('recentTitle')}</h2>
            <button
              type="button"
              onClick={() => onNavigate('timeline')}
              className="inline-flex items-center gap-1 min-h-[40px] px-2 text-[13px] font-semibold text-on-accent-soft hover:underline"
            >
              <span>{t('viewAll')}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>

          {recentLogs.length === 0 ? (
            <div className="surface-card rounded-[16px] border border-subtle p-6 text-center flex flex-col items-center gap-3">
              <p className="text-[14px] text-ink-secondary">
                {lang === 'th'
                  ? 'ยังไม่มีบันทึกเหตุการณ์ในเครื่องนี้ กดปุ่มด้านล่างเพื่อเริ่มบันทึกจริงได้เลย'
                  : 'No incidents recorded on this device yet. Tap below to start logging.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onOpenLog}
                  className="min-h-[44px] px-4 py-2 rounded-[10px] bg-accent text-on-accent text-[14px] font-semibold"
                >
                  {t('timelineEmptyAction')}
                </button>
                <button
                  type="button"
                  onClick={onOpenQuickCapture}
                  className="min-h-[44px] px-4 py-2 rounded-[10px] bg-card border border-subtle text-ink text-[14px] font-semibold hover:bg-muted inline-flex items-center gap-1.5"
                >
                  <Zap className="w-4 h-4 text-on-accent-soft" strokeWidth={2} />
                  <span>{t('quickCaptureBtn')}</span>
                </button>
              </div>
            </div>
          ) : (
            <ul className="surface-card rounded-[16px] border border-subtle divide-y divide-subtle overflow-hidden">
              {recentLogs.map((log) => (
                <li key={log.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onInspectIncident(log)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onInspectIncident(log);
                      }
                    }}
                    className="w-full px-4 py-3.5 hover:bg-muted/60 transition-colors duration-100 cursor-pointer flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] bg-muted text-ink text-[12px] font-semibold">
                          <span
                            className={`w-2 h-2 rounded-full ${CATEGORY_MAP[log.category].barClass}`}
                          />
                          {t(CATEGORY_MAP[log.category].shortKey)}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-[6px] border border-subtle font-mono text-[12px] font-semibold tabular-nums"
                          style={{ color: getSeverityColorVar(log.severity) }}
                        >
                          {t('sevShort')} {log.severity}/5
                        </span>
                        {log.isDraft && (
                          <span className="px-2 py-0.5 rounded-[6px] bg-warn-bg text-warn-fg text-[12px] font-semibold">
                            {t('logDraftBadge')}
                          </span>
                        )}
                        <span className="font-mono text-[12px] text-ink-secondary tabular-nums">
                          {formatRelativeDateTime(log.createdAt, lang)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-ink-muted shrink-0">
                        {log.photoIds.length > 0 && <Camera className="w-4 h-4" strokeWidth={1.75} />}
                        <MapPin className="w-4 h-4" strokeWidth={1.75} />
                      </div>
                    </div>

                    <p
                      className={`text-[14px] leading-[1.6] text-ink line-clamp-2 ${
                        privacyVeil ? 'privacy-veil-blur' : ''
                      }`}
                    >
                      {log.notes}
                    </p>

                    {log.isDraft && !log.isDemo && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditIncident(log);
                          }}
                          className="text-[12px] font-semibold text-on-accent-soft underline underline-offset-2"
                        >
                          {t('logCompleteDraftBtn')}
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Right 5 Columns */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        <section
          className="surface-card stagger-card rounded-[18px] border border-subtle overflow-hidden"
          style={{ animationDelay: '60ms' }}
        >
          <header className="px-4 py-3 border-b border-subtle flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Shield className="w-4 h-4 text-on-accent-soft shrink-0" strokeWidth={2} />
              <span className="text-[14px] font-semibold text-ink truncate">
                {t('miniMapTitle')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="text-[13px] font-semibold text-on-accent-soft hover:underline shrink-0"
            >
              {t('openFullMap')} →
            </button>
          </header>

          <MiniLeafletMap
            station={selectedStation}
            userLocation={userLocation}
            logs={logs}
            blurRadiusM={blurRadiusM}
            theme={theme}
            pm25={effectivePm25}
            onClickMap={() => onNavigate('map')}
          />

          <footer className="px-4 py-2.5 border-t border-subtle flex items-center justify-between text-[12px] text-ink-secondary">
            <span>
              {t('detailBlurLabel')}{' '}
              <span className="font-mono font-semibold text-ink tabular-nums">
                ~{blurRadiusM} {t('meterUnit')}
              </span>
            </span>
            <span className="font-mono tabular-nums">
              {formatNumber(logs.length, lang)} {t('mapPointsCount')}
            </span>
          </footer>
        </section>

        {/* Quick Actions */}
        <section className="flex flex-col gap-2.5 stagger-card" style={{ animationDelay: '100ms' }}>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onNavigate('symptoms');
            }}
            className="surface-card min-h-[66px] px-4 py-3 rounded-[14px] border border-subtle hover:bg-muted/70 text-left flex items-center gap-3 active:scale-[0.99] transition-transform duration-100"
          >
            <div className="w-10 h-10 rounded-[10px] bg-danger-bg flex items-center justify-center text-danger-fg shrink-0">
              <HeartPulse className="w-5 h-5" strokeWidth={1.85} />
            </div>
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-ink leading-[1.4]">
                {t('navSymptoms')}
              </div>
              <div className="text-[12px] text-ink-secondary leading-[1.45] mt-0.5">
                {lang === 'th'
                  ? 'ดูวิธีดูแลตัวเองตามอาการที่พบและสัญญาณอันตราย'
                  : 'Check symptom care steps and urgent warning signs'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              onNavigate('agencies');
            }}
            className="surface-card min-h-[66px] px-4 py-3 rounded-[14px] border border-subtle hover:bg-muted/70 text-left flex items-center gap-3 active:scale-[0.99] transition-transform duration-100"
          >
            <div className="w-10 h-10 rounded-[10px] bg-muted flex items-center justify-center text-ink shrink-0">
              <Landmark className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-ink leading-[1.4]">
                {t('quickAgencyTitle')}
              </div>
              <div className="text-[12px] text-ink-secondary leading-[1.45] mt-0.5">
                {t('quickAgencySub')}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              onNavigate('report');
            }}
            className="surface-card min-h-[66px] px-4 py-3 rounded-[14px] border border-subtle hover:bg-muted/70 text-left flex items-center gap-3 active:scale-[0.99] transition-transform duration-100"
          >
            <div className="w-10 h-10 rounded-[10px] bg-muted flex items-center justify-center text-ink shrink-0">
              <FileText className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-ink leading-[1.4]">
                {t('quickPdfTitle')}
              </div>
              <div className="text-[12px] text-ink-secondary leading-[1.45] mt-0.5">
                {t('quickPdfSub')}
              </div>
            </div>
          </button>

          {!native && (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onNavigate('download');
              }}
              className="surface-card min-h-[66px] px-4 py-3 rounded-[14px] border border-subtle hover:bg-muted/70 text-left flex items-center gap-3 active:scale-[0.99] transition-transform duration-100"
            >
              <div className="w-10 h-10 rounded-[10px] bg-accent-soft flex items-center justify-center text-on-accent-soft shrink-0">
                <Smartphone className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-ink leading-[1.4]">
                  {t('quickDownloadTitle')}
                </div>
                <div className="text-[12px] text-ink-secondary leading-[1.45] mt-0.5">
                  {t('quickDownloadSub')}
                </div>
              </div>
            </button>
          )}
        </section>
      </div>
    </section>
  );
}
