import type { BlurRadiusM, GeomaskMeta } from '../types/incident';

const EARTH_RADIUS_M = 6371000;

export interface DonutMaskOptions {
  rMinM: number;
  rMaxM: number;
  /** ถ้าระบุ seed จะคำนวณแบบคงที่ต่อรายการ (ไม่กระโดดตอนรีเรนเดอร์); ถ้าไม่ระบุจะใช้ค่าสุ่มจริง (crypto) */
  seed?: string;
}

export interface DonutMaskResult {
  lat: number;
  lng: number;
  displacementM: number;
  bearingDeg: number;
  meta: GeomaskMeta;
}

export type UpwindSectorId = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export interface UpwindSectorInfo {
  id: UpwindSectorId;
  index: number;
  centerDeg: number;
  rangeLabel: string;
  labelTh: string;
  labelEn: string;
  shortTh: string;
  shortEn: string;
}

export const UPWIND_SECTORS: readonly UpwindSectorInfo[] = [
  { id: 'N', index: 0, centerDeg: 0, rangeLabel: '337.5°–22.5°', labelTh: 'เหนือ', labelEn: 'North', shortTh: 'น.', shortEn: 'N' },
  { id: 'NE', index: 1, centerDeg: 45, rangeLabel: '22.5°–67.5°', labelTh: 'ตะวันออกเฉียงเหนือ', labelEn: 'Northeast', shortTh: 'ตอ.น.', shortEn: 'NE' },
  { id: 'E', index: 2, centerDeg: 90, rangeLabel: '67.5°–112.5°', labelTh: 'ตะวันออก', labelEn: 'East', shortTh: 'ตอ.', shortEn: 'E' },
  { id: 'SE', index: 3, centerDeg: 135, rangeLabel: '112.5°–157.5°', labelTh: 'ตะวันออกเฉียงใต้', labelEn: 'Southeast', shortTh: 'ตอ.ต.', shortEn: 'SE' },
  { id: 'S', index: 4, centerDeg: 180, rangeLabel: '157.5°–202.5°', labelTh: 'ใต้', labelEn: 'South', shortTh: 'ต.', shortEn: 'S' },
  { id: 'SW', index: 5, centerDeg: 225, rangeLabel: '202.5°–247.5°', labelTh: 'ตะวันตกเฉียงใต้', labelEn: 'Southwest', shortTh: 'ตต.ต.', shortEn: 'SW' },
  { id: 'W', index: 6, centerDeg: 270, rangeLabel: '247.5°–292.5°', labelTh: 'ตะวันตก', labelEn: 'West', shortTh: 'ตต.', shortEn: 'W' },
  { id: 'NW', index: 7, centerDeg: 315, rangeLabel: '292.5°–337.5°', labelTh: 'ตะวันตกเฉียงเหนือ', labelEn: 'Northwest', shortTh: 'ตต.น.', shortEn: 'NW' },
] as const;

export const COMMUNITY_DONUT_MASK = {
  rMinM: 200,
  rMaxM: 500,
} as const;

/** คืนช่วงวงแหวน Donut [rMinM, rMaxM] ตามรัศมีที่ผู้ใช้เลือกบนแผนที่ */
export function getDonutRangeForRadius(radiusM: BlurRadiusM): { rMinM: number; rMaxM: number } {
  if (radiusM === 300) return { rMinM: 90, rMaxM: 300 };
  if (radiusM === 500) return { rMinM: 150, rMaxM: 500 };
  return { rMinM: 120, rMaxM: 400 };
}

export function haversineDistanceM(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  return haversineDistanceM(lat1, lng1, lat2, lng2) / 1000;
}

// ใช้ hash จาก seed (FNV-1a) เมื่อต้องการให้ตำแหน่งเบลอคงที่ต่อรายการเดิมไม่กระโดดตอนรีเฟรช
function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

function secureRandomUnit(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] / 4294967296;
  }
  return Math.random();
}

/**
 * Donut Method Geomasking (Hampton et al., 2010)
 * สุ่มเลื่อนจุดศูนย์กลางออกในพื้นที่วงแหวน [rMinM, rMaxM] แบบสม่ำเสมอตามพื้นที่ (area-uniform)
 * r = sqrt(rMin^2 + u * (rMax^2 - rMin^2)), theta in [0, 2*pi)
 * เพื่อรับประกันว่าตำแหน่งบ้านจริงไม่เคยตรงกับจุดศูนย์กลางของวงเบลอและระยะคลาดเคลื่อนอยู่ในช่วงที่กำหนดเสมอ
 */
export function donutGeomask(
  rawLat: number,
  rawLng: number,
  options: DonutMaskOptions
): DonutMaskResult {
  const rMinM = Math.max(10, options.rMinM);
  const rMaxM = Math.max(rMinM + 10, options.rMaxM);

  const uAngle = options.seed ? hashSeed(`${options.seed}:donut-angle`) : secureRandomUnit();
  const uDist = options.seed ? hashSeed(`${options.seed}:donut-dist`) : secureRandomUnit();

  // กันขอบปัดทศนิยม 5 ตำแหน่ง (~1.1 ม.) เพื่อให้ระยะ Haversine หลังปัดเศษยังอยู่ใน [rMinM, rMaxM] เสมอ
  const guardM = rMaxM - rMinM > 12 ? 2 : 0;
  const effMin = rMinM + guardM;
  const effMax = rMaxM - guardM;

  const theta = uAngle * Math.PI * 2;
  const r = Math.sqrt(effMin * effMin + uDist * (effMax * effMax - effMin * effMin));

  // คำนวณจุดปลายทางบนทรงกลมโลก (Spherical Geodesic Destination Point) ให้สอดคล้องกับ Haversine
  const phi1 = (rawLat * Math.PI) / 180;
  const lam1 = (rawLng * Math.PI) / 180;
  const delta = r / EARTH_RADIUS_M;

  const sinPhi1 = Math.sin(phi1);
  const cosPhi1 = Math.cos(phi1);
  const sinDelta = Math.sin(delta);
  const cosDelta = Math.cos(delta);

  const sinPhi2 = sinPhi1 * cosDelta + cosPhi1 * sinDelta * Math.cos(theta);
  const phi2 = Math.asin(Math.max(-1, Math.min(1, sinPhi2)));
  const lam2 =
    lam1 + Math.atan2(Math.sin(theta) * sinDelta * cosPhi1, cosDelta - sinPhi1 * sinPhi2);

  const maskedLat = Number(((phi2 * 180) / Math.PI).toFixed(5));
  const maskedLng = Number(((lam2 * 180) / Math.PI).toFixed(5));
  const actualDistM = haversineDistanceM(rawLat, rawLng, maskedLat, maskedLng);

  return {
    lat: maskedLat,
    lng: maskedLng,
    displacementM: Number(actualDistM.toFixed(1)),
    bearingDeg: Number((((theta * 180) / Math.PI + 360) % 360).toFixed(1)),
    meta: {
      method: 'donut-hampton-2010',
      rMinM,
      rMaxM,
    },
  };
}

/**
 * Wrapper ที่รองรับจุดเรียกเดิมทั้งหมด โดยอัปเกรดไส้ในเป็น Donut Geomasking (Hampton et al., 2010)
 * เช่น รัศมี 400 ม. -> สุ่มเลื่อนจุดศูนย์กลางในวงแหวน [120 ม., 400 ม.]
 */
export function blurCoordinates(
  rawLat: number,
  rawLng: number,
  radiusM: BlurRadiusM,
  seed?: string
): { lat: number; lng: number; meta: GeomaskMeta } {
  const { rMinM, rMaxM } = getDonutRangeForRadius(radiusM);
  const res = donutGeomask(rawLat, rawLng, { rMinM, rMaxM, seed });
  return { lat: res.lat, lng: res.lng, meta: res.meta };
}

/** จัดกลุ่มองศาทิศลมต้นทาง (0-360°) เป็น 8 ทิศหลัก (ช่วงละ ±22.5°) */
export function classifyUpwindSector(directionDeg: number): UpwindSectorInfo {
  const normalized = ((directionDeg % 360) + 360) % 360;
  const idx = Math.floor(((normalized + 22.5) % 360) / 45);
  return UPWIND_SECTORS[idx];
}

/**
 * สร้างจุดพิกัดรูปกรวยชี้ไปทาง "ต้นลม" (Upwind Cone) บนแผนที่
 * เพื่อช่วยให้เห็นทิศที่กลุ่มควันหรือกลิ่นน่าจะพัดเข้ามา
 */
export function buildUpwindCone(
  originLat: number,
  originLng: number,
  windFromDeg: number,
  lengthM = 1200,
  halfSpreadDeg = 22.5
): [number, number][] {
  const points: [number, number][] = [[originLat, originLng]];
  const steps = 6;
  const startDeg = windFromDeg - halfSpreadDeg;
  const endDeg = windFromDeg + halfSpreadDeg;
  const cosLat = Math.max(0.2, Math.cos((originLat * Math.PI) / 180));

  for (let i = 0; i <= steps; i++) {
    const bearingDeg = startDeg + ((endDeg - startDeg) * i) / steps;
    const rad = (bearingDeg * Math.PI) / 180;
    const dLat = (lengthM * Math.cos(rad)) / 111320;
    const dLng = (lengthM * Math.sin(rad)) / (111320 * cosLat);
    points.push([originLat + dLat, originLng + dLng]);
  }

  return points;
}

export function formatBlurredCoords(lat: number, lng: number): string {
  // ปัดเหลือทศนิยม 3 ตำแหน่ง (~110 ม.) ตอนแสดงเป็นตัวอักษรเพื่อความปลอดภัยเพิ่มอีกชั้น
  return `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
}
