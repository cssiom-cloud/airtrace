import fs from 'node:fs/promises';
import path from 'node:path';

// ฟีดเปิดฟรีจาก NASA FIRMS (ไม่ต้องใช้ API key) ครอบคลุมเอเชียตะวันออกเฉียงใต้ 24 ชม. ล่าสุด
const FEEDS = [
  {
    name: 'NOAA-20 VIIRS',
    url: 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-20-viirs-c2/csv/J1_VIIRS_C2_SouthEast_Asia_24h.csv',
  },
  {
    name: 'Suomi-NPP VIIRS',
    url: 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_SouthEast_Asia_24h.csv',
  },
  {
    name: 'MODIS C6.1',
    url: 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_SouthEast_Asia_24h.csv',
  },
];

// กรอบพิกัดประเทศไทยและชายแดนใกล้เคียงที่พัดควันข้ามแดนเข้ามา
const TH_BBOX = { minLat: 5.5, maxLat: 20.8, minLng: 97.0, maxLng: 106.0 };
const OUTPUT_PATH = path.resolve(process.cwd(), 'public/data/hotspots-th.json');

async function fetchCsv(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'AIRTRACE-GitHubAction/2.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function parseHotspotCsv(csvText, fallbackSat) {
  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map((h) => h.trim());
  const idx = (name) => headers.indexOf(name);
  const iLat = idx('latitude');
  const iLng = idx('longitude');
  const iDate = idx('acq_date');
  const iTime = idx('acq_time');
  const iSat = idx('satellite');
  const iConf = idx('confidence');
  const iFrp = idx('frp');
  const iDn = idx('daynight');

  if (iLat === -1 || iLng === -1) return [];

  const points = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',');
    if (cols.length < 5) continue;
    const lat = Number(cols[iLat]);
    const lng = Number(cols[iLng]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (
      lat < TH_BBOX.minLat ||
      lat > TH_BBOX.maxLat ||
      lng < TH_BBOX.minLng ||
      lng > TH_BBOX.maxLng
    ) {
      continue;
    }

    const frp = Number(cols[iFrp]) || 0;
    const rawConf = (cols[iConf] || '').trim().toLowerCase();
    // กรองจุดความมั่นใจต่ำออกเพื่อลดสัญญาณหลอก
    if (rawConf === 'l' || rawConf === 'low') continue;
    const numConf = Number(rawConf);
    if (Number.isFinite(numConf) && numConf > 0 && numConf < 35) continue;

    const acqDate = (cols[iDate] || '').trim();
    const acqTime = (cols[iTime] || '').trim().padStart(4, '0');
    const satellite = (cols[iSat] || fallbackSat).trim();
    const daynight = (cols[iDn] || 'D').trim() === 'N' ? 'N' : 'D';

    points.push({
      id: `hs-${lat.toFixed(3)}-${lng.toFixed(3)}`,
      lat: Number(lat.toFixed(4)),
      lng: Number(lng.toFixed(4)),
      frp: Number(frp.toFixed(1)),
      confidence: rawConf || 'nominal',
      acqDate,
      acqTime: `${acqTime.slice(0, 2)}:${acqTime.slice(2, 4)}`,
      satellite,
      daynight,
    });
  }
  return points;
}

async function main() {
  const dedup = new Map();
  let fetchedFeeds = 0;

  for (const feed of FEEDS) {
    try {
      const csv = await fetchCsv(feed.url);
      const rows = parseHotspotCsv(csv, feed.name);
      fetchedFeeds++;
      for (const p of rows) {
        // รวมจุดที่ห่างกันไม่เกิน ~1 กม. โดยเก็บจุดที่มีค่าความร้อน (FRP) สูงกว่า
        const gridKey = `${Math.round(p.lat * 100)}_${Math.round(p.lng * 100)}`;
        const prev = dedup.get(gridKey);
        if (!prev || p.frp > prev.frp) {
          dedup.set(gridKey, p);
        }
      }
    } catch (err) {
      console.warn(`NASA FIRMS feed skipped (${feed.name}): ${err.message}`);
    }
  }

  if (fetchedFeeds === 0) {
    throw new Error('All NASA FIRMS feeds unreachable');
  }

  // เรียงตามความแรงไฟ (FRP) และจำกัด 250 จุดเพื่อให้ไฟล์เบาโหลดไวบนมือถือ
  const hotspots = Array.from(dedup.values())
    .sort((a, b) => b.frp - a.frp)
    .slice(0, 250);

  const out = {
    fetchedAt: new Date().toISOString(),
    source: 'nasa-firms-24h',
    count: hotspots.length,
    hotspots,
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(out), 'utf8');
  console.log(`Saved ${hotspots.length} Thailand hotspots -> ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error('Hotspot update failed:', err.message);
  process.exitCode = 1;
});
