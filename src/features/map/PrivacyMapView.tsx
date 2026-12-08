import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Shield,
  Plus,
  Minus,
  Crosshair,
  Wind,
  ArrowRight,
  MapPin,
  CloudSun,
  RotateCcw,
  Thermometer,
  Droplets,
  Compass,
  Flame,
  Users,
} from 'lucide-react';
import {
  POLLUTION_CATEGORIES,
  type AirStation,
  type BlurRadiusM,
  type CommunityPointRecord,
  type FireHotspot,
  type IncidentRecord,
  type LiveWeatherPoint,
  type PollutionCategory,
  type ThemeMode,
  type UserLocationSetting,
} from '../../types/incident';
import { CommunityMergeBar } from './CommunityMergeBar';
import { CATEGORY_MAP, getSeverityColorVar } from '../../lib/categories';
import { buildUpwindCone, formatBlurredCoords, getDonutRangeForRadius } from '../../lib/geo';
import { formatDurationMinutes } from '../../lib/analytics';
import { formatRingelmannShort } from '../../components/ui/RingelmannScalePicker';
import { formatNumber, formatRelativeDateTime, formatWindDirection } from '../../lib/format';
import {
  describeWeatherCode,
  fetchRegionalWeatherGrid,
  fetchWeatherAndAirAtPoint,
  getAirQualityBadge,
} from '../../lib/weather';
import { MultiFilterBar } from '../../components/ui/MultiFilterBar';
import { AnimatedCheck } from '../../components/ui/AnimatedCheck';
import { WindCompass } from '../../components/ui/WindCompass';
import { getCurrentCoords } from '../../platform';
import { useI18n } from '../../i18n';
import { playTapSound } from '../../lib/sound';

interface PrivacyMapViewProps {
  logs: IncidentRecord[];
  realLogs: IncidentRecord[];
  communityPoints: CommunityPointRecord[];
  hotspots: FireHotspot[];
  stations: AirStation[];
  station: AirStation;
  userLocation?: UserLocationSetting | null;
  blurRadiusM: BlurRadiusM;
  theme: ThemeMode;
  pickMode: boolean;
  pickModeLabel?: string;
  onPickedPoint: (coords: { lat: number; lng: number }) => void;
  onCancelPick: () => void;
  onInspectIncident: (record: IncidentRecord) => void;
  onOpenTimelineCategory: (cats: PollutionCategory[]) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function PrivacyMapView({
  logs,
  realLogs,
  communityPoints,
  hotspots,
  stations,
  station,
  userLocation,
  blurRadiusM,
  theme,
  pickMode,
  pickModeLabel,
  onPickedPoint,
  onCancelPick,
  onInspectIncident,
  onOpenTimelineCategory,
  onToast,
}: PrivacyMapViewProps) {
  const { t, lang } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);

  const [selectedCategories, setSelectedCategories] = useState<PollutionCategory[]>([]);
  const [showIncidents, setShowIncidents] = useState(true);
  const [showWeatherLayer, setShowWeatherLayer] = useState(true);
  const [showWindCone, setShowWindCone] = useState(true);
  const [showHotspots, setShowHotspots] = useState(true);
  const [showCommunity, setShowCommunity] = useState(true);

  const [selectedLog, setSelectedLog] = useState<IncidentRecord | null>(null);
  const [selectedWeather, setSelectedWeather] = useState<LiveWeatherPoint | null>(null);
  const [regionalWeather, setRegionalWeather] = useState<LiveWeatherPoint[]>([]);
  const [tappedWeatherPins, setTappedWeatherPins] = useState<LiveWeatherPoint[]>([]);
  const [loadingTapPoint, setLoadingTapPoint] = useState(false);
  const [locating, setLocating] = useState(false);

  const filteredLogs = useMemo(() => {
    if (selectedCategories.length === 0) return logs;
    return logs.filter((l) => selectedCategories.includes(l.category));
  }, [logs, selectedCategories]);

  // ดึงข้อมูลสภาพอากาศ + ค่าฝุ่น + ทิศทางลมจริงรอบพื้นที่จาก Open-Meteo
  useEffect(() => {
    let active = true;
    fetchRegionalWeatherGrid(stations)
      .then((points) => {
        if (active) setRegionalWeather(points);
      })
      .catch(() => {
        // กรณีออฟไลน์ยังดูหมุดสถานี Air4Thai และวงเบลอเดิมได้ปกติ
      });
    return () => {
      active = false;
    };
  }, [stations]);

  // เริ่มต้น Leaflet Map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const centerLat = userLocation ? userLocation.lat : station.lat;
    const centerLng = userLocation ? userLocation.lng : station.lng;
    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 12,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layersRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, []);

  // เลื่อนแผนที่ใหญ่ตามตำแหน่งผู้ใช้หรือสถานีที่เลือกไว้
  useEffect(() => {
    const targetLat = userLocation ? userLocation.lat : station.lat;
    const targetLng = userLocation ? userLocation.lng : station.lng;
    mapRef.current?.setView([targetLat, targetLng], 12, { animate: true });
  }, [userLocation, station.stationId, station.lat, station.lng]);

  // แตะแผนที่: ถ้าอยู่ในโหมดเลือกจุดให้ส่งพิกัดกลับฟอร์ม ถ้าอยู่โหมดปกติให้ดึงค่าฝุ่น+สภาพอากาศ+ทิศลมของจุดนั้นทันที
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const onClick = async (e: L.LeafletMouseEvent) => {
      playTapSound();
      if (pickMode) {
        onPickedPoint({ lat: e.latlng.lat, lng: e.latlng.lng });
        return;
      }
      if (!showWeatherLayer) return;

      setLoadingTapPoint(true);
      try {
        const point = await fetchWeatherAndAirAtPoint(e.latlng.lat, e.latlng.lng, {
          isCustomSpot: true,
        });
        setTappedWeatherPins((prev) => [point, ...prev.slice(0, 7)]);
        setSelectedWeather(point);
        setSelectedLog(null);
      } finally {
        setLoadingTapPoint(false);
      }
    };

    map.on('click', onClick);
    return () => {
      map.off('click', onClick);
    };
  }, [pickMode, onPickedPoint, showWeatherLayer]);

  // วาดทุกชั้นข้อมูลบน Leaflet Map
  useEffect(() => {
    const group = layersRef.current;
    if (!group) return;
    group.clearLayers();

    const isDark = theme === 'dark';

    // 1) วงเบลอเหตุการณ์ที่บันทึก + กรวยแนวทิศทางลมต้นทาง
    if (showIncidents) {
      for (const item of filteredLogs) {
        const meta = CATEGORY_MAP[item.category];
        const strokeColor = isDark ? meta.hexDark : meta.hexLight;
        const isSelected = selectedLog?.id === item.id;

        const windDeg = item.airSnapshot.wind?.directionDeg ?? station.wind?.directionDeg;
        if (
          showWindCone &&
          typeof windDeg === 'number' &&
          (isSelected || filteredLogs.indexOf(item) < 3)
        ) {
          const coneCoords = buildUpwindCone(item.blurredLat, item.blurredLng, windDeg, 1200, 20);
          L.polygon(coneCoords, {
            color: strokeColor,
            weight: 1.3,
            dashArray: '5 5',
            fillColor: strokeColor,
            fillOpacity: isSelected ? 0.16 : 0.07,
            interactive: false,
          }).addTo(group);
        }

        const ringRadius = item.blurRadiusM || blurRadiusM;
        L.circle([item.blurredLat, item.blurredLng], {
          radius: ringRadius,
          color: strokeColor,
          weight: isSelected ? 2.5 : 1.5,
          dashArray: isSelected ? undefined : '5 4',
          fillColor: strokeColor,
          fillOpacity: isSelected ? 0.28 : 0.16,
        })
          .on('click', (ev) => {
            L.DomEvent.stopPropagation(ev);
            playTapSound();
            setSelectedLog(item);
            setSelectedWeather(null);
          })
          .addTo(group);

        L.circleMarker([item.blurredLat, item.blurredLng], {
          radius: isSelected ? 6 : 4,
          color: strokeColor,
          fillColor: strokeColor,
          fillOpacity: 0.9,
          weight: 1,
        })
          .on('click', (ev) => {
            L.DomEvent.stopPropagation(ev);
            playTapSound();
            setSelectedLog(item);
            setSelectedWeather(null);
          })
          .addTo(group);
      }
    }

    // 2) หมุดค่าฝุ่น + สภาพอากาศ + ลูกศรทิศทางลมสด (Open-Meteo)
    if (showWeatherLayer) {
      const allWxPoints = [...regionalWeather, ...tappedWeatherPins];
      for (const pt of allWxPoints) {
        const badge = getAirQualityBadge(pt.pm25, lang);
        const windDeg = pt.wind?.directionDeg ?? 0;
        // หมุนลูกศรตามทิศที่ลมพัดไป (+180 จากทิศที่พัดมา)
        const blowDeg = (windDeg + 180) % 360;
        const selectedRing =
          selectedWeather?.id === pt.id ? 'box-shadow:0 0 0 3px rgba(20,83,45,0.45);' : '';

        const icon = L.divIcon({
          className: 'airtrace-wx-pin',
          html: `<div style="display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border-radius:999px;background:${
            isDark ? '#151E1A' : '#FFFFFF'
          };color:${
            isDark ? '#EEF2EF' : '#111A16'
          };font-family:'IBM Plex Sans Condensed','IBM Plex Mono',sans-serif;font-size:11px;font-weight:700;letter-spacing:-0.015em;white-space:nowrap;border:1.5px solid ${
            badge.colorHex
          };${selectedRing}box-shadow:0 3px 8px rgba(0,0,0,0.18);">
            <span style="width:7px;height:7px;border-radius:999px;background:${
              badge.colorHex
            };display:inline-block;"></span>
            <span>PM2.5 ${pt.pm25 ?? '-'}</span>
            ${pt.tempC !== null ? `<span style="opacity:.75;">${pt.tempC}°</span>` : ''}
            ${
              pt.wind
                ? `<span style="display:inline-block;transform:rotate(${blowDeg}deg);font-size:12px;line-height:1;" title="Wind direction">↑</span>`
                : ''
            }
          </div>`,
          iconSize: [120, 28],
          iconAnchor: [60, 14],
        });

        L.marker([pt.lat, pt.lng], { icon })
          .on('click', (ev) => {
            L.DomEvent.stopPropagation(ev);
            playTapSound();
            setSelectedWeather(pt);
            setSelectedLog(null);
          })
          .addTo(group);
      }
    }

    // 3) จุดความร้อนไฟป่า/การเผาจากดาวเทียม NASA FIRMS (24 ชม. ล่าสุด)
    if (showHotspots && hotspots.length > 0) {
      for (const hs of hotspots) {
        const radius = hs.frp >= 30 ? 7 : hs.frp >= 12 ? 5.5 : 4;
        L.circleMarker([hs.lat, hs.lng], {
          radius,
          color: '#EA580C',
          weight: 1.2,
          fillColor: '#F97316',
          fillOpacity: 0.72,
        })
          .bindTooltip(
            `${lang === 'th' ? 'จุดความร้อนดาวเทียม' : 'Satellite Hotspot'} · ${hs.satellite}<br/>FRP: ${hs.frp} MW · ${hs.acqDate} ${hs.acqTime} UTC`,
            { direction: 'top', offset: [0, -4] }
          )
          .addTo(group);
      }
    }

    // 4) จุดรวมจากเพื่อนบ้าน (นำเข้าผ่านไฟล์ชุมชน LINE แบบไม่ระบุตัวตน)
    if (showCommunity && communityPoints.length > 0) {
      for (const cp of communityPoints) {
        if (selectedCategories.length > 0 && !selectedCategories.includes(cp.category)) continue;
        L.circle([cp.blurredLat, cp.blurredLng], {
          radius: cp.blurRadiusM || 500,
          color: '#7C3AED',
          weight: 1.5,
          dashArray: '3 5',
          fillColor: '#7C3AED',
          fillOpacity: 0.14,
        })
          .bindTooltip(
            `${lang === 'th' ? 'จุดชุมชน' : 'Community'}: ${t(CATEGORY_MAP[cp.category].shortKey)} (${cp.severity}/5) · ${cp.areaLabel}`,
            { direction: 'top' }
          )
          .addTo(group);
      }
    }
  }, [
    filteredLogs,
    communityPoints,
    hotspots,
    regionalWeather,
    tappedWeatherPins,
    station,
    blurRadiusM,
    theme,
    showIncidents,
    showWeatherLayer,
    showWindCone,
    showHotspots,
    showCommunity,
    selectedCategories,
    selectedLog,
    selectedWeather,
    lang,
    t,
  ]);

  const handleLocateMe = async () => {
    playTapSound();
    setLocating(true);
    try {
      const coords = await getCurrentCoords();
      mapRef.current?.flyTo([coords.lat, coords.lng], 13, { duration: 0.6 });
      if (showWeatherLayer) {
        const pt = await fetchWeatherAndAirAtPoint(coords.lat, coords.lng, {
          nameTh: 'ตำแหน่งปัจจุบันของคุณ',
          nameEn: 'Your current area',
          isCustomSpot: true,
        });
        setTappedWeatherPins((prev) => [pt, ...prev.slice(0, 7)]);
        setSelectedWeather(pt);
        setSelectedLog(null);
      }
    } catch {
      mapRef.current?.flyTo([station.lat, station.lng], 12, { duration: 0.6 });
    } finally {
      setLocating(false);
    }
  };

  const handleResetAllMap = () => {
    playTapSound();
    setSelectedCategories([]);
    setTappedWeatherPins([]);
    setShowIncidents(true);
    setShowWeatherLayer(true);
    setShowWindCone(true);
    setSelectedWeather(null);
    setSelectedLog(null);
  };

  const categoryFilterOptions = POLLUTION_CATEGORIES.map((cat) => ({
    value: cat,
    label: t(CATEGORY_MAP[cat].shortKey),
    dotClass: CATEGORY_MAP[cat].barClass,
  }));

  const activeWeather = selectedWeather || regionalWeather[0] || null;
  const activeLog = selectedLog || (!selectedWeather ? filteredLogs[0] || null : null);
  const donutRange = getDonutRangeForRadius(blurRadiusM);

  return (
    <section className="panel-enter flex flex-col gap-4">
      {pickMode && (
        <div className="rounded-[12px] bg-accent-soft border border-accent/40 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-on-accent-soft">
            <MapPin className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span>{pickModeLabel || t('mapPickModeHint')}</span>
          </span>
          <button
            type="button"
            onClick={onCancelPick}
            className="min-h-[38px] px-3 py-1 rounded-[8px] bg-card border border-subtle text-[13px] font-semibold text-ink"
          >
            {t('cancel')}
          </button>
        </div>
      )}

      {/* แถบชั้นข้อมูล + ตัวกรองหลายหมวด + ปุ่มล้างทั้งหมด */}
      <div className="relative z-20 surface-card rounded-[16px] border border-subtle p-3.5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-[13px] text-ink">
            <Shield className="w-4 h-4 text-on-accent-soft shrink-0" strokeWidth={2} />
            <span>
              {t('donutMaskLabel')}:{' '}
              <strong className="font-mono tabular-nums">
                {donutRange.rMinM}–{donutRange.rMaxM} {t('meterUnit')}
              </strong>{' '}
              <span className="text-ink-secondary hidden sm:inline">
                ({lang === 'th' ? 'จุดศูนย์กลางไม่ตรงบ้านจริง' : 'displaced center'})
              </span>
            </span>
          </div>

          <span className="font-mono text-[12px] text-ink-secondary tabular-nums">
            {formatNumber(filteredLogs.length, lang)} {t('mapPointsCount')}
          </span>
        </div>

        {/* Multi-Select Filter + Toggleable Map Layers */}
        <div className="flex flex-wrap items-center gap-2">
          <MultiFilterBar
            label={t('mapFilterCategories')}
            options={categoryFilterOptions}
            selected={selectedCategories}
            onChange={setSelectedCategories}
            clearLabel={t('filterClearAll')}
            allLabel={t('catAll')}
            extraCount={tappedWeatherPins.length}
            onClearAll={handleResetAllMap}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-subtle">
          <button
            type="button"
            role="switch"
            aria-checked={showWeatherLayer}
            onClick={() => {
              playTapSound();
              setShowWeatherLayer((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[8px] border text-[12px] font-semibold ${
              showWeatherLayer
                ? 'bg-accent-soft text-on-accent-soft border-accent/40'
                : 'bg-canvas text-ink-secondary border-subtle'
            }`}
          >
            <AnimatedCheck checked={showWeatherLayer} size="sm" />
            <CloudSun className="w-3.5 h-3.5" strokeWidth={2} />
            <span>{t('mapWeatherLayer')}</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={showIncidents}
            onClick={() => {
              playTapSound();
              setShowIncidents((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-[10px] border text-[12px] font-semibold transition-colors duration-150 ${
              showIncidents
                ? 'bg-accent-soft text-on-accent-soft border-accent/40'
                : 'bg-canvas text-ink-secondary border-subtle'
            }`}
          >
            <AnimatedCheck checked={showIncidents} size="sm" />
            <span>{t('mapIncidentLayer')}</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={showWindCone}
            onClick={() => {
              playTapSound();
              setShowWindCone((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-[10px] border text-[12px] font-semibold transition-colors duration-150 ${
              showWindCone
                ? 'bg-accent-soft text-on-accent-soft border-accent/40'
                : 'bg-canvas text-ink-secondary border-subtle'
            }`}
          >
            <AnimatedCheck checked={showWindCone} size="sm" />
            <Wind className="w-3.5 h-3.5" strokeWidth={2} />
            <span>{t('mapWindConeToggle')}</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={showHotspots}
            onClick={() => {
              playTapSound();
              setShowHotspots((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-[10px] border text-[12px] font-semibold transition-colors duration-150 ${
              showHotspots
                ? 'bg-warn-bg text-warn-fg border-warn-dot/40'
                : 'bg-canvas text-ink-secondary border-subtle'
            }`}
          >
            <AnimatedCheck checked={showHotspots} size="sm" />
            <Flame className="w-3.5 h-3.5" strokeWidth={2} />
            <span>
              {lang === 'th' ? `จุดไฟป่าดาวเทียม (${hotspots.length})` : `Fire Hotspots (${hotspots.length})`}
            </span>
          </button>

          {communityPoints.length > 0 && (
            <button
              type="button"
              role="switch"
              aria-checked={showCommunity}
              onClick={() => {
                playTapSound();
                setShowCommunity((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[8px] border text-[12px] font-semibold ${
                showCommunity
                  ? 'bg-accent-soft text-on-accent-soft border-accent/40'
                  : 'bg-canvas text-ink-secondary border-subtle'
              }`}
            >
              <AnimatedCheck checked={showCommunity} size="sm" />
              <Users className="w-3.5 h-3.5" strokeWidth={2} />
              <span>
                {lang === 'th'
                  ? `จุดชุมชน (${communityPoints.length})`
                  : `Community (${communityPoints.length})`}
              </span>
            </button>
          )}

          {tappedWeatherPins.length > 0 && (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setTappedWeatherPins([]);
                if (selectedWeather?.isCustomSpot) setSelectedWeather(null);
              }}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[8px] bg-muted text-ink hover:bg-danger-bg hover:text-danger-fg text-[12px] font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
              <span>
                {t('mapClearWeatherPins')} ({tappedWeatherPins.length})
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Map + Live Weather & Zone Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 relative isolate z-0 rounded-[18px] border border-subtle overflow-hidden bg-muted min-h-[430px] lg:min-h-[580px] surface-card">
          <div ref={containerRef} className="w-full h-full min-h-[430px] lg:min-h-[580px]" />

          {/* คำแนะนำแตะจุดไหนก็ได้เพื่อเช็กสภาพอากาศ */}
          {showWeatherLayer && !pickMode && (
            <div className="pointer-events-none absolute top-3 left-3 right-14 z-[400]">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full floating-panel border border-subtle text-[12px] font-medium text-ink">
                <Compass className="w-3.5 h-3.5 text-on-accent-soft shrink-0" strokeWidth={2} />
                <span className="truncate">
                  {loadingTapPoint
                    ? t('airUpdating')
                    : t('mapTapToInspectWeather')}
                </span>
              </div>
            </div>
          )}

          {/* Floating Wind Compass + Privacy Radius HUD (Orbix + Airy) */}
          {!pickMode && (
            <div className="pointer-events-none absolute left-3 bottom-6 z-[400] flex flex-col gap-1.5 max-w-[calc(100%-76px)]">
              {activeWeather?.wind && (
                <div className="floating-panel rounded-[16px] border border-subtle px-2.5 py-2 flex items-center gap-2.5">
                  <WindCompass
                    directionDeg={activeWeather.wind.directionDeg}
                    speedKmh={activeWeather.wind.speedKmh}
                    lang={lang}
                    size="sm"
                  />
                  <div className="pr-1 min-w-0">
                    <div className="text-[11px] text-ink-muted leading-[1.45]">
                      {lang === 'th' ? 'ทิศลมต้นทาง' : 'Upwind'}
                    </div>
                    <div className="text-[12.5px] font-bold text-ink truncate leading-[1.45]">
                      {formatWindDirection(activeWeather.wind.directionDeg, lang).arrow}{' '}
                      {formatWindDirection(activeWeather.wind.directionDeg, lang).label}
                    </div>
                    <div className="font-mono text-[11.5px] text-ink-secondary tabular-nums leading-[1.35]">
                      {activeWeather.wind.speedKmh} {t('kmhUnit')}
                    </div>
                  </div>
                </div>
              )}

              <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full floating-panel border border-subtle text-[11.5px] font-semibold text-on-accent-soft">
                <Shield className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                <span className="font-mono tabular-nums">
                  {lang === 'th'
                    ? `Donut ${donutRange.rMinM}–${donutRange.rMaxM} ม.`
                    : `Donut ${donutRange.rMinM}–${donutRange.rMaxM}m`}
                </span>
                <span className="text-ink-muted">·</span>
                <span className="font-mono text-ink tabular-nums">
                  {formatNumber(filteredLogs.length, lang)} {t('mapPointsCount')}
                </span>
              </div>
            </div>
          )}

          {/* Custom Map Zoom & Locate Controls */}
          <div className="absolute right-3 bottom-6 z-[400] floating-panel rounded-[12px] border border-subtle flex flex-col divide-y divide-subtle overflow-hidden">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              aria-label="Zoom in"
              className="w-11 h-11 flex items-center justify-center text-ink hover:bg-muted"
            >
              <Plus className="w-[18px] h-[18px]" strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
              aria-label="Zoom out"
              className="w-11 h-11 flex items-center justify-center text-ink hover:bg-muted"
            >
              <Minus className="w-[18px] h-[18px]" strokeWidth={2} />
            </button>
            <button
              type="button"
              disabled={locating}
              onClick={() => void handleLocateMe()}
              aria-label={t('mapLocateMe')}
              className="w-11 h-11 flex items-center justify-center text-on-accent-soft hover:bg-muted"
            >
              <Crosshair
                className={`w-[18px] h-[18px] ${locating ? 'animate-pulse' : ''}`}
                strokeWidth={2}
              />
            </button>
          </div>
        </div>

        {/* Right Side Inspector: สภาพอากาศสด + รายละเอียดเหตุการณ์ */}
        <aside className="lg:col-span-4 flex flex-col gap-4">
          {/* การ์ดสภาพอากาศ & คุณภาพอากาศสด (Open-Meteo — IQAir + Airy Blend) */}
          {activeWeather && (() => {
            const badge = getAirQualityBadge(activeWeather.pm25, lang);
            return (
              <div className="surface-card rounded-[18px] border border-subtle overflow-hidden stagger-card">
                <div className={`px-4 py-2.5 border-b border-subtle flex items-center justify-between gap-2 ${badge.badgeClass}`}>
                  <span className="text-[12px] font-bold inline-flex items-center gap-1.5">
                    <CloudSun className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                    <span>{t('mapWeatherLayer')}</span>
                  </span>
                  <span className="text-[12px] font-bold shrink-0">{badge.shortText}</span>
                </div>

                <div className="p-4 flex flex-col gap-3">
                  <div>
                    <h3 className="text-[15px] font-bold text-ink leading-[1.4]">
                      {lang === 'th' ? activeWeather.nameTh : activeWeather.nameEn}
                    </h3>
                    <p className="text-[12.5px] leading-[1.55] text-ink-secondary mt-0.5">
                      {badge.verdict}
                    </p>
                  </div>

                  <div className="rounded-[12px] bg-canvas/75 border border-subtle grid grid-cols-3 divide-x divide-subtle overflow-hidden">
                    <div className="p-2.5 min-w-0">
                      <div className="text-[11px] text-ink-muted leading-[1.4]">PM2.5</div>
                      <div className="font-mono text-[15px] font-bold text-ink tabular-nums mt-0.5 leading-[1.3]">
                        {activeWeather.pm25 ?? '–'}
                      </div>
                      <div className="font-mono text-[10.5px] text-ink-secondary">µg/m³</div>
                    </div>

                    <div className="p-2.5 min-w-0">
                      <div className="text-[11px] text-ink-muted leading-[1.4]">PM10</div>
                      <div className="font-mono text-[15px] font-bold text-ink tabular-nums mt-0.5 leading-[1.3]">
                        {activeWeather.pm10 ?? '–'}
                      </div>
                      <div className="font-mono text-[10.5px] text-ink-secondary">µg/m³</div>
                    </div>

                    <div className="p-2.5 min-w-0">
                      <div className="text-[11px] text-ink-muted truncate leading-[1.4]">
                        {describeWeatherCode(activeWeather.weatherCode, lang)}
                      </div>
                      <div className="font-mono text-[14px] font-bold text-ink tabular-nums mt-0.5 leading-[1.3] inline-flex items-center gap-0.5">
                        <Thermometer className="w-3 h-3 text-ink-secondary shrink-0" />
                        <span>{activeWeather.tempC ?? '–'}°</span>
                      </div>
                      <div className="font-mono text-[10.5px] text-ink-secondary tabular-nums inline-flex items-center gap-0.5">
                        <Droplets className="w-2.5 h-2.5 shrink-0" />
                        <span>{activeWeather.humidityPct ?? '–'}%</span>
                      </div>
                    </div>
                  </div>

                  {activeWeather.wind && (
                    <div className="rounded-[12px] bg-accent-soft/60 border border-accent/25 px-3 py-2 flex items-center justify-between gap-2 text-[12.5px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-on-accent-soft min-w-0">
                        <Wind className="w-4 h-4 shrink-0" strokeWidth={2} />
                        <span className="truncate">
                          {formatWindDirection(activeWeather.wind.directionDeg, lang).arrow}{' '}
                          {formatWindDirection(activeWeather.wind.directionDeg, lang).label}
                        </span>
                      </span>
                      <span className="font-mono text-[12px] font-bold text-ink tabular-nums shrink-0">
                        {activeWeather.wind.speedKmh} {t('kmhUnit')}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* การ์ดรายละเอียดวงเหตุการณ์ที่เลือก (Orbix Bottom-Sheet Inspector Style) */}
          <div className="surface-card rounded-[18px] border border-subtle p-4 flex-1 flex flex-col justify-between gap-4">
            {activeLog ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-ink-secondary">
                    {t('mapZoneTitle')}
                  </span>
                  <span className="font-mono text-[11.5px] text-ink-muted tabular-nums">
                    #{activeLog.shortCode}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-muted text-ink text-[12.5px] font-semibold">
                    <span
                      className={`w-2 h-2 rounded-full ${CATEGORY_MAP[activeLog.category].barClass}`}
                    />
                    {t(CATEGORY_MAP[activeLog.category].labelKey)}
                  </span>

                  {/* Severity 1-5 Pips */}
                  <div className="inline-flex items-center gap-1.5" aria-label={`${t('sevShort')} ${activeLog.severity}/5`}>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((lv) => (
                        <span
                          key={lv}
                          className="w-2.5 h-1.5 rounded-full"
                          style={{
                            backgroundColor:
                              lv <= activeLog.severity
                                ? getSeverityColorVar(activeLog.severity)
                                : 'var(--surface-muted)',
                          }}
                        />
                      ))}
                    </div>
                    <span
                      className="font-mono text-[12px] font-bold tabular-nums"
                      style={{ color: getSeverityColorVar(activeLog.severity) }}
                    >
                      {activeLog.severity}/5
                    </span>
                  </div>
                </div>

                <div>
                  <div className="text-[15px] font-bold text-ink leading-[1.4]">{activeLog.areaLabel}</div>
                  <div className="font-mono text-[12px] text-ink-secondary tabular-nums mt-0.5">
                    {formatRelativeDateTime(activeLog.createdAt, lang)} ·{' '}
                    {formatBlurredCoords(activeLog.blurredLat, activeLog.blurredLng)} · Donut{' '}
                    {activeLog.geomaskMeta
                      ? `${activeLog.geomaskMeta.rMinM}–${activeLog.geomaskMeta.rMaxM}`
                      : `${donutRange.rMinM}–${donutRange.rMaxM}`}{' '}
                    {t('meterUnit')}
                  </div>
                </div>

                {(activeLog.ringelmannLevel !== undefined ||
                  activeLog.durationMinutes !== undefined ||
                  activeLog.receptorType !== undefined) && (
                  <div className="flex flex-wrap gap-1.5">
                    {activeLog.ringelmannLevel !== undefined && (
                      <span className="px-2 py-0.5 rounded-[6px] bg-warn-bg/75 border border-warn-dot/35 font-mono text-[11px] font-semibold text-warn-fg tabular-nums">
                        {formatRingelmannShort(activeLog.ringelmannLevel, lang)}
                      </span>
                    )}
                    {activeLog.durationMinutes !== undefined && (
                      <span className="px-2 py-0.5 rounded-[6px] bg-muted border border-subtle font-mono text-[11px] font-semibold text-ink-secondary tabular-nums">
                        {formatDurationMinutes(activeLog.durationMinutes, lang)}
                      </span>
                    )}
                    {activeLog.receptorType && (
                      <span className="px-2 py-0.5 rounded-[6px] bg-accent-soft border border-accent/25 text-[11px] font-semibold text-on-accent-soft">
                        {t(`receptor_${activeLog.receptorType}`)}
                      </span>
                    )}
                  </div>
                )}

                <p className="text-[13.5px] leading-[1.6] text-ink">{activeLog.notes}</p>

                <button
                  type="button"
                  onClick={() => onInspectIncident(activeLog)}
                  className="min-h-[42px] px-3.5 py-2 rounded-[10px] bg-canvas border border-subtle hover:bg-muted text-[13px] font-semibold text-ink text-left flex items-center justify-between"
                >
                  <span>
                    {t('detailTitle')} #{activeLog.shortCode}
                  </span>
                  <ArrowRight className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>
            ) : (
              <p className="text-[14px] text-ink-secondary leading-[1.6]">{t('mapZoneEmpty')}</p>
            )}

            <button
              type="button"
              onClick={() => onOpenTimelineCategory(selectedCategories)}
              className="w-full min-h-[44px] px-4 py-2 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover text-[14px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98]"
            >
              <span>{t('mapViewInTimeline')}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </aside>
      </div>
      {/* แถบรวมไฟล์หลักฐานจากหลายบ้านโดยไม่ต้องมีเซิร์ฟเวอร์ */}
      <CommunityMergeBar
        realLogs={realLogs}
        communityPoints={communityPoints}
        onToast={onToast}
      />
    </section>
  );
}
