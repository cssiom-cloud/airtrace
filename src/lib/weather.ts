import type { AirStation, Language, LiveWeatherPoint } from '../types/incident';
import { platformFetchJson } from '../platform';

interface OpenMeteoAirSingle {
  current?: {
    time?: string;
    pm2_5?: number;
    pm10?: number;
    us_aqi?: number;
  };
}

interface OpenMeteoWeatherSingle {
  current?: {
    time?: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    weather_code?: number;
  };
}

export function describeWeatherCode(code: number | null, lang: Language): string {
  if (code === null) return lang === 'th' ? 'ไม่ทราบสภาพอากาศ' : 'Unknown weather';
  if (code === 0) return lang === 'th' ? 'ท้องฟ้าโปร่ง' : 'Clear sky';
  if (code <= 2) return lang === 'th' ? 'มีเมฆบางส่วน' : 'Partly cloudy';
  if (code === 3) return lang === 'th' ? 'มีเมฆมาก' : 'Overcast';
  if (code === 45 || code === 48) return lang === 'th' ? 'มีหมอก / ฟ้าหลัว' : 'Fog / Haze';
  if (code >= 51 && code <= 57) return lang === 'th' ? 'ฝนปรอยๆ' : 'Light drizzle';
  if (code >= 61 && code <= 67) return lang === 'th' ? 'ฝนตก' : 'Rain';
  if (code >= 80 && code <= 82) return lang === 'th' ? 'ฝนตกเป็นช่วงๆ' : 'Rain showers';
  if (code >= 95) return lang === 'th' ? 'ฝนฟ้าคะนอง' : 'Thunderstorm';
  return lang === 'th' ? 'มีเมฆเป็นบางส่วน' : 'Cloudy';
}

export function getAirQualityBadge(pm25: number | null, lang: Language): {
  level: 1 | 2 | 3 | 4 | 5;
  shortText: string;
  verdict: string;
  colorHex: string;
  badgeClass: string;
} {
  const val = pm25 ?? 25;
  if (val <= 15) {
    return {
      level: 1,
      shortText: lang === 'th' ? 'อากาศดีมาก' : 'Very Good',
      verdict: lang === 'th' ? 'อากาศดีมาก ออกกลางแจ้งได้สบาย' : 'Very good air — safe outdoors',
      colorHex: '#15803D',
      badgeClass: 'bg-good-bg text-good-fg',
    };
  }
  if (val <= 25) {
    return {
      level: 2,
      shortText: lang === 'th' ? 'อากาศดี' : 'Good',
      verdict: lang === 'th' ? 'อากาศดี ใช้ชีวิตกลางแจ้งได้ปกติ' : 'Good air quality',
      colorHex: '#16A34A',
      badgeClass: 'bg-good-bg text-good-fg',
    };
  }
  if (val <= 37.5) {
    return {
      level: 3,
      shortText: lang === 'th' ? 'ปานกลาง' : 'Moderate',
      verdict:
        lang === 'th'
          ? 'อากาศปานกลาง คนแพ้ง่ายหรือเด็กควรลดกิจกรรมหนัก'
          : 'Moderate — sensitive groups take care',
      colorHex: '#D97706',
      badgeClass: 'bg-warn-bg text-warn-fg',
    };
  }
  if (val <= 75) {
    return {
      level: 4,
      shortText: lang === 'th' ? 'เริ่มมีผลกระทบ' : 'Unhealthy (Sensitive)',
      verdict:
        lang === 'th'
          ? 'เริ่มมีผลต่อสุขภาพ ควรใส่หน้ากาก N95 และปิดหน้าต่าง'
          : 'Unhealthy for sensitive groups — wear N95',
      colorHex: '#EA580C',
      badgeClass: 'bg-warn-bg text-warn-fg',
    };
  }
  return {
    level: 5,
    shortText: lang === 'th' ? 'มีผลต่อสุขภาพมาก' : 'Unhealthy',
    verdict:
      lang === 'th'
        ? 'อากาศแย่ ควรเลี่ยงการออกกลางแจ้งและเปิดเครื่องฟอกอากาศ'
        : 'Poor air — avoid outdoor exertion',
    colorHex: '#DC2626',
    badgeClass: 'bg-danger-bg text-danger-fg',
  };
}

// ดึงค่าฝุ่น PM2.5/PM10/AQI + สภาพอากาศและทิศทางลมจริง ณ พิกัดใดก็ได้ (ฟรี ไม่ติด CORS)
export async function fetchWeatherAndAirAtPoint(
  lat: number,
  lng: number,
  meta?: { id?: string; nameTh?: string; nameEn?: string; isCustomSpot?: boolean }
): Promise<LiveWeatherPoint> {
  const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(
    4
  )}&longitude=${lng.toFixed(4)}&current=pm2_5,pm10,us_aqi&timezone=auto`;

  const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(
    4
  )}&longitude=${lng.toFixed(
    4
  )}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code&wind_speed_unit=kmh&timezone=auto`;

  const [airRes, wxRes] = await Promise.allSettled([
    platformFetchJson<OpenMeteoAirSingle>(airUrl, 7000),
    platformFetchJson<OpenMeteoWeatherSingle>(wxUrl, 7000),
  ]);

  const air = airRes.status === 'fulfilled' ? airRes.value.current : undefined;
  const wx = wxRes.status === 'fulfilled' ? wxRes.value.current : undefined;

  return {
    id: meta?.id || `spot-${lat.toFixed(3)}-${lng.toFixed(3)}`,
    nameTh: meta?.nameTh || `จุดที่แตะ (${lat.toFixed(2)}, ${lng.toFixed(2)})`,
    nameEn: meta?.nameEn || `Tapped Spot (${lat.toFixed(2)}, ${lng.toFixed(2)})`,
    lat,
    lng,
    pm25: typeof air?.pm2_5 === 'number' ? Math.round(air.pm2_5) : null,
    pm10: typeof air?.pm10 === 'number' ? Math.round(air.pm10) : null,
    usAqi: typeof air?.us_aqi === 'number' ? Math.round(air.us_aqi) : null,
    tempC: typeof wx?.temperature_2m === 'number' ? Math.round(wx.temperature_2m) : null,
    humidityPct:
      typeof wx?.relative_humidity_2m === 'number' ? Math.round(wx.relative_humidity_2m) : null,
    weatherCode: typeof wx?.weather_code === 'number' ? wx.weather_code : null,
    wind:
      typeof wx?.wind_speed_10m === 'number' && typeof wx?.wind_direction_10m === 'number'
        ? {
            speedKmh: Math.round(wx.wind_speed_10m),
            directionDeg: Math.round(wx.wind_direction_10m),
          }
        : null,
    fetchedAt: new Date().toISOString(),
    isCustomSpot: meta?.isCustomSpot,
  };
}

// ดึงค่าฝุ่นและสภาพอากาศพร้อมทิศทางลมกระจายทั่วทุกภูมิภาคในคำขอชุดเดียวสำหรับปักบนแผนที่
export async function fetchRegionalWeatherGrid(
  stations: AirStation[]
): Promise<LiveWeatherPoint[]> {
  // เลือกกระจายให้ครบทุกภาคสูงสุด 16 สถานี (ไม่กระจุกแค่กรุงเทพฯ)
  const stride = Math.max(1, Math.floor(stations.length / 16));
  const sample: AirStation[] = [];
  for (let i = 0; i < stations.length && sample.length < 16; i += stride) {
    sample.push(stations[i]);
  }
  if (sample.length === 0) return [];

  const lats = sample.map((s) => s.lat.toFixed(4)).join(',');
  const lngs = sample.map((s) => s.lng.toFixed(4)).join(',');

  const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lngs}&current=pm2_5,pm10,us_aqi&timezone=auto`;
  const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code&wind_speed_unit=kmh&timezone=auto`;

  const [airRes, wxRes] = await Promise.allSettled([
    platformFetchJson<OpenMeteoAirSingle | OpenMeteoAirSingle[]>(airUrl, 8000),
    platformFetchJson<OpenMeteoWeatherSingle | OpenMeteoWeatherSingle[]>(wxUrl, 8000),
  ]);

  const airList =
    airRes.status === 'fulfilled'
      ? Array.isArray(airRes.value)
        ? airRes.value
        : [airRes.value]
      : [];

  const wxList =
    wxRes.status === 'fulfilled'
      ? Array.isArray(wxRes.value)
        ? wxRes.value
        : [wxRes.value]
      : [];

  return sample.map((s, idx) => {
    const air = airList[idx]?.current;
    const wx = wxList[idx]?.current;
    return {
      id: `wx-${s.stationId}`,
      nameTh: s.nameTh,
      nameEn: s.nameEn,
      lat: s.lat,
      lng: s.lng,
      pm25: typeof air?.pm2_5 === 'number' ? Math.round(air.pm2_5) : s.pm25,
      pm10: typeof air?.pm10 === 'number' ? Math.round(air.pm10) : s.pm10,
      usAqi: typeof air?.us_aqi === 'number' ? Math.round(air.us_aqi) : s.aqi,
      tempC: typeof wx?.temperature_2m === 'number' ? Math.round(wx.temperature_2m) : null,
      humidityPct:
        typeof wx?.relative_humidity_2m === 'number' ? Math.round(wx.relative_humidity_2m) : null,
      weatherCode: typeof wx?.weather_code === 'number' ? wx.weather_code : null,
      wind:
        typeof wx?.wind_speed_10m === 'number' && typeof wx?.wind_direction_10m === 'number'
          ? {
              speedKmh: Math.round(wx.wind_speed_10m),
              directionDeg: Math.round(wx.wind_direction_10m),
            }
          : s.wind || null,
      fetchedAt: new Date().toISOString(),
    };
  });
}

export interface DailyPm25Point {
  dateIso: string; // YYYY-MM-DD
  avgPm25: number;
  maxPm25: number;
}

export interface ForecastPm25Slot {
  isoTime: string;
  hourLabel: string;
  pm25: number;
}

export interface Pm25TrendResult {
  dailyPast7: DailyPm25Point[];
  next24h: ForecastPm25Slot[];
}

// ดึงค่า PM2.5 รายชั่วโมงย้อนหลัง 7 วัน + พยากรณ์ล่วงหน้า 24 ชม. จาก Open-Meteo (ฟรี ไม่ติด CORS)
export async function fetchPm25Trend7dAnd24h(
  lat: number,
  lng: number
): Promise<Pm25TrendResult> {
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(
    4
  )}&longitude=${lng.toFixed(4)}&hourly=pm2_5&past_days=7&forecast_days=2&timezone=Asia%2FBangkok`;

  const data = await platformFetchJson<{
    hourly?: { time?: string[]; pm2_5?: (number | null)[] };
  }>(url, 8000);

  const times = data.hourly?.time || [];
  const values = data.hourly?.pm2_5 || [];
  const nowMs = Date.now();
  const todayKey = new Date().toISOString().slice(0, 10);

  const byDay = new Map<string, number[]>();
  const futureSlots: ForecastPm25Slot[] = [];

  for (let i = 0; i < times.length; i++) {
    const tStr = times[i];
    const v = values[i];
    if (!tStr || typeof v !== 'number' || !Number.isFinite(v)) continue;

    const dateKey = tStr.slice(0, 10);
    const ts = new Date(`${tStr}:00+07:00`).getTime();

    if (dateKey <= todayKey) {
      const list = byDay.get(dateKey) || [];
      list.push(v);
      byDay.set(dateKey, list);
    }

    if (ts >= nowMs && ts <= nowMs + 24 * 3600 * 1000) {
      // เก็บทุก 3 ชม. ให้กราฟอ่านสบายตา
      const hourNum = Number(tStr.slice(11, 13));
      if (hourNum % 3 === 0 || futureSlots.length === 0) {
        futureSlots.push({
          isoTime: tStr,
          hourLabel: `${tStr.slice(11, 16)}`,
          pm25: Math.round(v),
        });
      }
    }
  }

  const dailyPast7: DailyPm25Point[] = Array.from(byDay.entries())
    .slice(-7)
    .map(([dateIso, arr]) => ({
      dateIso,
      avgPm25: Math.round(arr.reduce((s, n) => s + n, 0) / arr.length),
      maxPm25: Math.round(Math.max(...arr)),
    }));

  return {
    dailyPast7,
    next24h: futureSlots.slice(0, 8),
  };
}
