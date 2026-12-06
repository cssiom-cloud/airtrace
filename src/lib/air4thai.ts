import type { AirSnapshot, AirStation, WindData } from '../types/incident';
import { db } from '../db/database';
import { FALLBACK_STATIONS } from '../db/demoData';
import { haversineDistanceKm } from './geo';
import { isNativeApp, platformFetchJson } from '../platform';

const DIRECT_AIR4THAI_URL = 'http://air4thai.pcd.go.th/services/getNewAQI_JSON.php';

interface RawAir4ThaiStation {
  stationID?: string;
  nameTH?: string;
  nameEN?: string;
  areaTH?: string;
  areaEN?: string;
  lat?: string | number;
  long?: string | number;
  AQILast?: Record<string, unknown>;
  LastUpdate?: Record<string, unknown>;
}

interface RawAir4ThaiResponse {
  stations?: RawAir4ThaiStation[];
}

interface CachedJsonPayload {
  fetchedAt?: string;
  stations?: AirStation[];
}

function parseSensorNum(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim();
  if (!str || str === '-' || str === 'N/A') return null;
  const n = Number(str);
  if (!Number.isFinite(n) || n < 0 || n >= 999) return null;
  return n;
}

function normalizeRawStation(raw: RawAir4ThaiStation): AirStation | null {
  const lat = Number(raw.lat);
  const lng = Number(raw.long);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const last = (raw.AQILast || raw.LastUpdate || {}) as Record<string, unknown>;
  const pm25Obj = last.PM25 as { value?: unknown } | undefined;
  const pm10Obj = last.PM10 as { value?: unknown } | undefined;
  const aqiObj = last.AQI as { aqi?: unknown; Level?: unknown; level?: unknown } | undefined;
  const weatherObj = last.weather as { wind_speed?: unknown; wind_dir?: unknown } | undefined;

  const pm25 = parseSensorNum(pm25Obj?.value ?? last.PM25);
  const pm10 = parseSensorNum(pm10Obj?.value ?? last.PM10);
  const aqi = parseSensorNum(aqiObj?.aqi ?? last.AQI);
  const aqiLevel = parseSensorNum(aqiObj?.Level ?? aqiObj?.level);

  const datePart = typeof last.date === 'string' ? last.date : '';
  const timePart = typeof last.time === 'string' ? last.time : '';
  const updatedAt =
    datePart && timePart ? `${datePart}T${timePart}:00+07:00` : new Date().toISOString();

  const wSpeed = parseSensorNum(weatherObj?.wind_speed);
  const wDir = parseSensorNum(weatherObj?.wind_dir);

  return {
    stationId: String(raw.stationID || ''),
    nameTh: String(raw.nameTH || raw.stationID || ''),
    nameEn: String(raw.nameEN || raw.nameTH || raw.stationID || ''),
    areaTh: String(raw.areaTH || ''),
    areaEn: String(raw.areaEN || raw.areaTH || ''),
    lat,
    lng,
    pm25,
    pm10,
    aqi,
    aqiLevel,
    updatedAt,
    wind:
      wSpeed !== null && wDir !== null
        ? { speedKmh: Number((wSpeed * 3.6).toFixed(1)), directionDeg: wDir }
        : undefined,
  };
}

export interface AirFetchResult {
  stations: AirStation[];
  fetchedAt: string;
  source: 'live' | 'github-json' | 'cache' | 'fallback';
  hadNetworkError: boolean;
}

/**
 * ลำดับการดึงค่า Air4Thai:
 * 1) ในแอป Capacitor: ยิงตรงผ่าน Native HTTP (ไม่ติด CORS)
 * 2) โหมด dev ในเครื่อง: ผ่าน Vite proxy (/api/air4thai)
 * 3) บน GitHub Pages: อ่านไฟล์ JSON ที่ GitHub Actions อัปเดตทุก 30 นาที
 * 4) ออฟไลน์ / API ล่ม: ตกกลับไปอ่านแคชใน IndexedDB -> ข้อมูลเริ่มต้น
 */
export async function fetchAir4ThaiStations(): Promise<AirFetchResult> {
  let hadNetworkError = false;

  // 1) Native App หรือโหมด Dev
  if (isNativeApp() || import.meta.env.DEV) {
    const endpoint = isNativeApp() ? DIRECT_AIR4THAI_URL : '/api/air4thai';
    try {
      const raw = await platformFetchJson<RawAir4ThaiResponse>(endpoint, 9000);
      const stations = (raw.stations || [])
        .map(normalizeRawStation)
        .filter((s): s is AirStation => Boolean(s));
      if (stations.length > 0) {
        const fetchedAt = new Date().toISOString();
        await db.airCache.put({ key: 'latest', stations, fetchedAt, source: 'live' });
        return { stations, fetchedAt, source: 'live', hadNetworkError: false };
      }
    } catch {
      hadNetworkError = true;
    }
  }

  // 2) ไฟล์ JSON ที่ GitHub Actions อัปเดตไว้บน GitHub Pages
  try {
    const res = await fetch('./data/air4thai-latest.json', { cache: 'no-cache' });
    if (res.ok) {
      const payload = (await res.json()) as CachedJsonPayload;
      if (Array.isArray(payload.stations) && payload.stations.length > 0) {
        const fetchedAt = payload.fetchedAt || new Date().toISOString();
        await db.airCache.put({
          key: 'latest',
          stations: payload.stations,
          fetchedAt,
          source: 'github-json',
        });
        return {
          stations: payload.stations,
          fetchedAt,
          source: 'github-json',
          hadNetworkError: false,
        };
      }
    }
  } catch {
    hadNetworkError = true;
  }

  // 3) แคชล่าสุดที่เก็บไว้ในเครื่อง (IndexedDB)
  try {
    const cached = await db.airCache.get('latest');
    if (cached && cached.stations.length > 0) {
      return {
        stations: cached.stations,
        fetchedAt: cached.fetchedAt,
        source: 'cache',
        hadNetworkError,
      };
    }
  } catch {
    // ข้ามไปใช้ค่าเริ่มต้น
  }

  // 4) Fallback เริ่มต้นเมื่อเปิดครั้งแรกแบบไม่มีเน็ต
  return {
    stations: FALLBACK_STATIONS,
    fetchedAt: new Date().toISOString(),
    source: 'fallback',
    hadNetworkError,
  };
}

// ดึงความเร็วและทิศทางลมจริงจาก Open-Meteo (เปิด CORS ฟรี ไม่ต้องใช้คีย์)
export async function fetchLiveWind(lat: number, lng: number): Promise<WindData | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(
      4
    )}&longitude=${lng.toFixed(4)}&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh`;
    const data = await platformFetchJson<{
      current?: { wind_speed_10m?: number; wind_direction_10m?: number };
    }>(url, 6000);
    const speed = data.current?.wind_speed_10m;
    const dir = data.current?.wind_direction_10m;
    if (typeof speed === 'number' && typeof dir === 'number') {
      return { speedKmh: Math.round(speed), directionDeg: Math.round(dir) };
    }
  } catch {
    // ถ้าดึงลมไม่ได้ให้ใช้ค่าเดิมที่มี
  }
  return null;
}

export function findNearestStation(
  stations: AirStation[],
  lat: number,
  lng: number
): AirStation {
  if (stations.length === 0) return FALLBACK_STATIONS[0];
  let best = stations[0];
  let bestDist = Infinity;
  for (const s of stations) {
    const dist = haversineDistanceKm(lat, lng, s.lat, s.lng);
    if (dist < bestDist) {
      bestDist = dist;
      best = s;
    }
  }
  return best;
}

export function toAirSnapshot(
  station: AirStation,
  source: AirSnapshot['source'],
  windOverride?: WindData | null
): AirSnapshot {
  return {
    stationId: station.stationId,
    stationNameTh: station.nameTh,
    stationNameEn: station.nameEn,
    pm25: station.pm25,
    pm10: station.pm10,
    aqi: station.aqi,
    aqiLevel: station.aqiLevel,
    wind: windOverride || station.wind || { speedKmh: 10, directionDeg: 70 },
    fetchedAt: station.updatedAt || new Date().toISOString(),
    source,
  };
}
