import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type {
  AirStation,
  BlurRadiusM,
  IncidentRecord,
  ThemeMode,
  UserLocationSetting,
} from '../../types/incident';
import { CATEGORY_MAP } from '../../lib/categories';

interface MiniLeafletMapProps {
  station: AirStation;
  userLocation?: UserLocationSetting | null;
  logs: IncidentRecord[];
  blurRadiusM: BlurRadiusM;
  theme: ThemeMode;
  pm25: number | null;
  onClickMap: () => void;
}

// แผนที่ย่อของจริง (Leaflet) บนหน้า Dashboard แทนภาพ SVG เดิม
export function MiniLeafletMap({
  station,
  userLocation,
  logs,
  blurRadiusM,
  theme,
  pm25,
  onClickMap,
}: MiniLeafletMapProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);
  const centerLat = userLocation ? userLocation.lat : station.lat;
  const centerLng = userLocation ? userLocation.lng : station.lng;

  useEffect(() => {
    if (!hostRef.current || mapRef.current) return;

    const map = L.map(hostRef.current, {
      center: [centerLat, centerLng],
      zoom: 12,
      zoomControl: false,
      attributionControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      touchZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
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

  // เลื่อนแผนที่ตามตำแหน่งผู้ใช้หรือสถานีที่เลือก
  useEffect(() => {
    mapRef.current?.setView([centerLat, centerLng], 12, { animate: true });
  }, [centerLat, centerLng]);

  // วาดวงกลมเบลอจริง + หมุดสถานี
  useEffect(() => {
    const group = layersRef.current;
    if (!group) return;
    group.clearLayers();

    const isDark = theme === 'dark';

    for (const item of logs.slice(0, 12)) {
      const meta = CATEGORY_MAP[item.category];
      const color = isDark ? meta.hexDark : meta.hexLight;
      L.circle([item.blurredLat, item.blurredLng], {
        radius: blurRadiusM,
        color,
        weight: 1.5,
        dashArray: '4 3',
        fillColor: color,
        fillOpacity: 0.2,
        interactive: false,
      }).addTo(group);
    }

    const centerMarker = L.circleMarker([centerLat, centerLng], {
      radius: 6,
      color: '#FFFFFF',
      weight: 2,
      fillColor: '#14532D',
      fillOpacity: 1,
      interactive: false,
    });
    centerMarker.addTo(group);

    if (userLocation) {
      L.circle([userLocation.lat, userLocation.lng], {
        radius: blurRadiusM,
        color: '#14532D',
        weight: 1.5,
        dashArray: '4 4',
        fillColor: '#14532D',
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(group);
    }
  }, [logs, centerLat, centerLng, userLocation, blurRadiusM, theme]);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClickMap}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClickMap();
        }
      }}
      className="relative isolate z-0 w-full h-[216px] bg-muted overflow-hidden cursor-pointer group"
    >
      <div ref={hostRef} className="w-full h-full pointer-events-none" />
      <div className="pointer-events-none absolute top-3 right-3 z-[400] px-2.5 py-1 rounded-full bg-ink/90 text-canvas font-mono text-[12px] font-semibold tabular-nums inline-flex items-center gap-1.5 shadow-sm">
        <span className="w-2 h-2 rounded-full bg-warn-dot" />
        <span>PM2.5 · {pm25 !== null ? pm25 : '–'}</span>
      </div>
      <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/5 dark:ring-white/10 group-hover:bg-ink/5 transition-colors duration-150" />
    </div>
  );
}
