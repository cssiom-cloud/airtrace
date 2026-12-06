import type { BlurRadiusM } from '../types/incident';

const EARTH_RADIUS_M = 6371000;

export function haversineDistanceKm(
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
  return (2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))) / 1000;
}

// ใช้ hash จาก seed เพื่อให้การเลื่อนพิกัดเบลอของแต่ละรายการคงที่ ไม่กระโดดเปลี่ยนตำแหน่งตอนรีเฟรช
function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/**
 * เบลอพิกัดจริงให้อยู่ภายในรัศมี 300/400/500 ม. โดยสุ่มเลื่อนจุดกึ่งกลางออกไป 35%-65% ของรัศมี
 * เพื่อไม่ให้จุดกึ่งกลางวงกลมตรงกับบ้านเลขที่ของผู้บันทึก
 */
export function blurCoordinates(
  rawLat: number,
  rawLng: number,
  radiusM: BlurRadiusM,
  seed: string
): { lat: number; lng: number } {
  const r1 = hashSeed(`${seed}:angle`);
  const r2 = hashSeed(`${seed}:dist`);

  const angleRad = r1 * Math.PI * 2;
  const offsetM = radiusM * (0.35 + r2 * 0.3);

  const dLat = (offsetM * Math.cos(angleRad)) / 111320;
  const dLng =
    (offsetM * Math.sin(angleRad)) / (111320 * Math.max(0.2, Math.cos((rawLat * Math.PI) / 180)));

  return {
    lat: Number((rawLat + dLat).toFixed(4)),
    lng: Number((rawLng + dLng).toFixed(4)),
  };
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
  halfSpreadDeg = 22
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
