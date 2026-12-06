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

function normalizeStation(raw) {
  const lat = Number(raw.lat);
  const lng = Number(raw.long);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const last = raw.AQILast || raw.LastUpdate || {};
  const pm25 = parseSensorNum(last.PM25?.value ?? last.PM25);
  const pm10 = parseSensorNum(last.PM10?.value ?? last.PM10);
  const aqi = parseSensorNum(last.AQI?.aqi ?? last.AQI);
  const aqiLevel = parseSensorNum(last.AQI?.Level ?? last.AQI?.level);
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

async function main() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const res = await fetch(AIR4THAI_URL, {
      signal: controller.signal,
      headers: { 'User-Agent': 'AIRTRACE-GitHubAction/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const payload = await res.json();
    const list = Array.isArray(payload?.stations) ? payload.stations : [];
    const stations = list.map(normalizeStation).filter(Boolean);

    if (stations.length === 0) {
      throw new Error('No valid stations returned from Air4Thai');
    }

    const out = {
      fetchedAt: new Date().toISOString(),
      source: 'github-json',
      count: stations.length,
      stations,
    };

    await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
    await fs.writeFile(OUTPUT_PATH, JSON.stringify(out), 'utf8');
    console.log(`Saved ${stations.length} Air4Thai stations -> ${OUTPUT_PATH}`);
  } finally {
    clearTimeout(timeout);
  }
}

main().catch((err) => {
  console.error('Air4Thai fetch failed:', err.message);
  process.exitCode = 1;
});
