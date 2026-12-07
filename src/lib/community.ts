import { db } from '../db/database';
import type { CommunityPointRecord, IncidentRecord } from '../types/incident';
import { blurCoordinates } from './geo';
import { shareContent } from '../platform';

interface CommunityPackFile {
  app: 'AIRTRACE_COMMUNITY_PACK';
  version: 1;
  exportedAt: string;
  batchId: string;
  batchLabel: string;
  points: Omit<CommunityPointRecord, 'batchId' | 'batchLabel'>[];
}

/**
 * ส่งออกชุดข้อมูลชุมชนแบบไม่ระบุตัวตน (ส่งทางกลุ่ม LINE ให้เพื่อนบ้านหรือผู้นำชุมชนนำไปรวมได้โดยไม่ต้องมีเซิร์ฟเวอร์)
 * ตัดรูปภาพ โน้ตส่วนตัว และพิกัดละเอียดออกทั้งหมด เหลือเฉพาะพิกัดเบลอระดับ 500 ม., หมวด, ระดับ และเวลา
 */
export async function exportCommunityPack(
  realLogs: IncidentRecord[],
  batchLabel: string
): Promise<'shared' | 'copied' | 'downloaded'> {
  const cleanLogs = realLogs.filter((l) => !l.isDemo);
  const batchId = `pack-${Date.now().toString(36)}`;

  const points = cleanLogs.map((log) => {
    const safeCoords = blurCoordinates(log.blurredLat, log.blurredLng, 500, `comm:${log.id}`);
    return {
      id: `cp-${log.shortCode}-${new Date(log.createdAt).getTime().toString(36)}`,
      category: log.category,
      severity: log.severity,
      blurredLat: safeCoords.lat,
      blurredLng: safeCoords.lng,
      blurRadiusM: 500 as const,
      areaLabel: log.areaLabel,
      createdAt: log.createdAt,
    };
  });

  const payload: CommunityPackFile = {
    app: 'AIRTRACE_COMMUNITY_PACK',
    version: 1,
    exportedAt: new Date().toISOString(),
    batchId,
    batchLabel: batchLabel.trim() || 'ชุดข้อมูลชุมชน',
    points,
  };

  const jsonBlob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const fileName = `airtrace-community-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([jsonBlob], fileName, { type: 'application/json' });

  return shareContent({
    title: `AIRTRACE Community Pack (${points.length})`,
    text: `ชุดข้อมูลมลพิษชุมชนแบบไม่ระบุตัวตน (${points.length} จุด · เบลอ 500 ม. ไม่มีรูปและไม่มีที่อยู่) นำเข้าในแอป AIRTRACE เพื่อรวมแผนที่และรายงานชุมชน`,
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
