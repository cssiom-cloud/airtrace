import fs from 'node:fs/promises';
import path from 'node:path';

const AIR4THAI_URL = 'http://air4thai.pcd.go.th/services/getNewAQI_JSON.php';
const OUTPUT_PATH = path.resolve(process.cwd(), 'public/data/air4thai-latest.json');

// ค่าที่สถานี Air4Thai มักส่งมาตอนเซ็นเซอร์ปิดบำรุงรักษา ต้องแปลงเป็น null เพื่อไม่ให้กราฟเพี้ยน
function parseSensorNum(raw) {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim();
  if (!str || str === '-' || str === 'N/A') return null;
  const num = Number(str);
  if (!Number.isFinite(num) || num < 0 || num >= 999) return null;
  return num;
}

function pm25ToThaiLevel(pm25) {
  if (pm25 === null) return 3;
  if (pm25 <= 15) return 1;
  if (pm25 <= 25) return 2;
  if (pm25 <= 37.5) return 3;
  if (pm25 <= 75) return 4;
  return 5;
}

function normalizeStation(raw) {
  const lat = Number(raw.lat);
  const lng = Number(raw.long);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const last = raw.AQILast || raw.LastUpdate || {};
  const pm25 = parseSensorNum(last.PM25?.value ?? last.PM25);
  const pm10 = parseSensorNum(last.PM10?.value ?? last.PM10);
  const aqi = parseSensorNum(last.AQI?.aqi ?? last.AQI);
  const aqiLevel = parseSensorNum(last.AQI?.Level ?? last.AQI?.level) ?? pm25ToThaiLevel(pm25);
  const windSpeed = parseSensorNum(last.weather?.wind_speed);
  const windDir = parseSensorNum(last.weather?.wind_dir);

  const datePart = last.date || '';
  const timePart = last.time || '';
  const updatedAt =
    datePart && timePart ? `${datePart}T${timePart}:00+07:00` : new Date().toISOString();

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
    ...(windSpeed !== null && windDir !== null
      ? { wind: { speedKmh: Number((windSpeed * 3.6).toFixed(1)), directionDeg: windDir } }
      : {}),
  };
}

async function fetchJsonWithTimeout(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'AIRTRACE-GitHubAction/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromAir4Thai() {
  const payload = await fetchJsonWithTimeout(AIR4THAI_URL, 15000);
  const list = Array.isArray(payload?.stations) ? payload.stations : [];
  const stations = list.map(normalizeStation).filter(Boolean);
  if (stations.length === 0) throw new Error('Air4Thai returned 0 stations');
  return stations;
}

// ถ้า Air4Thai ล่มหรือเข้าไม่ได้ ให้ดึงค่าฝุ่น PM2.5/PM10/AQI และทิศทางลมสดจาก Open-Meteo สำหรับทั้ง 41 สถานีแทน
async function fetchFallbackFromOpenMeteo() {
  const existingRaw = await fs.readFile(OUTPUT_PATH, 'utf8');
  const existing = JSON.parse(existingRaw);
  const baseStations = Array.isArray(existing?.stations) ? existing.stations : [];
  if (baseStations.length === 0) {
    throw new Error('No base stations found in air4thai-latest.json');
  }

  const lats = baseStations.map((s) => Number(s.lat).toFixed(4)).join(',');
  const lngs = baseStations.map((s) => Number(s.lng).toFixed(4)).join(',');

  const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lngs}&current=pm2_5,pm10,us_aqi&timezone=Asia%2FBangkok`;
  const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh&timezone=Asia%2FBangkok`;

  const [airPayload, wxPayload] = await Promise.all([
    fetchJsonWithTimeout(airUrl, 15000),
    fetchJsonWithTimeout(wxUrl, 15000),
  ]);

  const airList = Array.isArray(airPayload) ? airPayload : [airPayload];
  const wxList = Array.isArray(wxPayload) ? wxPayload : [wxPayload];
  const nowIso = new Date().toISOString();

  return baseStations.map((station, idx) => {
    const air = airList[idx]?.current;
    const wx = wxList[idx]?.current;
    const pm25 = typeof air?.pm2_5 === 'number' ? Math.round(air.pm2_5) : station.pm25;
    const pm10 = typeof air?.pm10 === 'number' ? Math.round(air.pm10) : station.pm10;
    const aqi = typeof air?.us_aqi === 'number' ? Math.round(air.us_aqi) : station.aqi;
    const wind =
      typeof wx?.wind_speed_10m === 'number' && typeof wx?.wind_direction_10m === 'number'
        ? {
            speedKmh: Math.round(wx.wind_speed_10m),
            directionDeg: Math.round(wx.wind_direction_10m),
          }
        : station.wind;

    return {
      ...station,
      pm25,
      pm10,
      aqi,
      aqiLevel: pm25ToThaiLevel(pm25),
      updatedAt: nowIso,
      ...(wind ? { wind } : {}),
    };
  });
}

async function main() {
  let stations = [];
  let provider = 'air4thai';

  try {
    stations = await fetchFromAir4Thai();
  } catch (airErr) {
    console.warn(`Air4Thai unreachable (${airErr.message}), falling back to Open-Meteo...`);
    stations = await fetchFallbackFromOpenMeteo();
    provider = 'open-meteo-fallback';
  }

  const out = {
    fetchedAt: new Date().toISOString(),
    source: 'github-json',
    provider,
    count: stations.length,
    stations,
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(out, null, 2), 'utf8');
  console.log(`Saved ${stations.length} stations (${provider}) -> ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error('Air snapshot update failed:', err.message);
  process.exitCode = 1;
});
