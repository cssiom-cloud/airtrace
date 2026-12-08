import { db } from '../db/database';
import type { CommunityPointRecord, GeomaskMeta, IncidentRecord } from '../types/incident';
import { COMMUNITY_DONUT_MASK, donutGeomask } from './geo';
import { shareContent } from '../platform';

export interface CommunityPackFile {
  app: 'AIRTRACE_COMMUNITY_PACK';
  version: 1 | 2;
  exportedAt: string;
  batchId: string;
  batchLabel: string;
  geomasking?: GeomaskMeta;
  points: Omit<CommunityPointRecord, 'batchId' | 'batchLabel'>[];
}

/**
 * สร้างโครงสร้างไฟล์ส่งออกชุมชน (Pure function สำหรับทดสอบและใช้งานจริง)
 * ใช้ Donut Geomasking [200 ม., 500 ม.] อ้างอิง Hampton et al. (2010)
 * ตัดรูปภาพ โน้ตส่วนตัว และพิกัดจริงออก 100%
 */
export function buildCommunityPackPayload(
  realLogs: IncidentRecord[],
  batchLabel: string
): CommunityPackFile {
  const cleanLogs = realLogs.filter((l) => !l.isDemo);
  const batchId = `pack-${Date.now().toString(36)}`;
  const geomasking: GeomaskMeta = {
    method: 'donut-hampton-2010',
    rMinM: COMMUNITY_DONUT_MASK.rMinM,
    rMaxM: COMMUNITY_DONUT_MASK.rMaxM,
  };

  const points = cleanLogs.map((log) => {
    // สุ่มเลื่อนจุดศูนย์กลางออกอีกชั้นด้วย Donut Method [200m, 500m] แบบ random อิสระต่อการส่งออก
    const safeCoords = donutGeomask(log.blurredLat, log.blurredLng, {
      rMinM: COMMUNITY_DONUT_MASK.rMinM,
      rMaxM: COMMUNITY_DONUT_MASK.rMaxM,
    });
    return {
      id: `cp-${log.shortCode}-${new Date(log.createdAt).getTime().toString(36)}`,
      category: log.category,
      severity: log.severity,
      blurredLat: safeCoords.lat,
      blurredLng: safeCoords.lng,
      blurRadiusM: 500 as const,
      geomaskMeta: safeCoords.meta,
      areaLabel: log.areaLabel,
      createdAt: log.createdAt,
    };
  });

  return {
    app: 'AIRTRACE_COMMUNITY_PACK',
    version: 2,
    exportedAt: new Date().toISOString(),
    batchId,
    batchLabel: batchLabel.trim() || 'ชุดข้อมูลชุมชน',
    geomasking,
    points,
  };
}

/**
 * ส่งออกชุดข้อมูลชุมชนแบบไม่ระบุตัวตน (ส่งทางกลุ่ม LINE ให้เพื่อนบ้านหรือผู้นำชุมชนนำไปรวมได้โดยไม่ต้องมีเซิร์ฟเวอร์)
 * ตัดรูปภาพ โน้ตส่วนตัว และพิกัดละเอียดออกทั้งหมด เหลือเฉพาะพิกัด Donut Geomasking 200–500 ม., หมวด, ระดับ และเวลา
 */
export async function exportCommunityPack(
  realLogs: IncidentRecord[],
  batchLabel: string
): Promise<'shared' | 'copied' | 'downloaded'> {
  const payload = buildCommunityPackPayload(realLogs, batchLabel);

  const jsonBlob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const fileName = `airtrace-community-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([jsonBlob], fileName, { type: 'application/json' });

  return shareContent({
    title: `AIRTRACE Community Pack (${payload.points.length})`,
    text: `ชุดข้อมูลมลพิษชุมชนแบบไม่ระบุตัวตน (${payload.points.length} จุด · Donut Geomasking 200–500 ม. ไม่มีรูปและไม่มีที่อยู่) นำเข้าในแอป AIRTRACE เพื่อรวมแผนที่และรายงานชุมชน`,
    file,
  });
}

export async function importCommunityPacks(files: FileList | File[]): Promise<{
  importedCount: number;
  batchCount: number;
}> {
  const list = Array.from(files);
  const records: CommunityPointRecord[] = [];
  let batchCount = 0;

  for (const file of list) {
    const raw = await file.text();
    const parsed = JSON.parse(raw) as Partial<CommunityPackFile>;
    if (parsed.app !== 'AIRTRACE_COMMUNITY_PACK' || !Array.isArray(parsed.points)) {
      continue;
    }
    batchCount++;
    const batchId = parsed.batchId || `pack-${Date.now()}-${batchCount}`;
    const batchLabel = parsed.batchLabel || file.name.replace(/\.json$/i, '');

    for (const p of parsed.points) {
      if (typeof p.blurredLat !== 'number' || typeof p.blurredLng !== 'number') continue;
      records.push({
        id: p.id || `${batchId}-${records.length}`,
        batchId,
        batchLabel,
        category: p.category,
        severity: p.severity,
        blurredLat: p.blurredLat,
        blurredLng: p.blurredLng,
        blurRadiusM: 500,
        geomaskMeta: p.geomaskMeta || parsed.geomasking,
        areaLabel: p.areaLabel || batchLabel,
        createdAt: p.createdAt || new Date().toISOString(),
      });
    }
  }

  if (records.length > 0) {
    await db.communityPoints.bulkPut(records);
  }

  return { importedCount: records.length, batchCount };
}

export async function clearCommunityPacks(): Promise<void> {
  await db.communityPoints.clear();
}
