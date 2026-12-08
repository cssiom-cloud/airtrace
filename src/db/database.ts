import Dexie, { type EntityTable } from 'dexie';
import type {
  AirStation,
  CaseTrackRecord,
  CommunityPointRecord,
  IncidentRecord,
  PhotoRecord,
} from '../types/incident';
export {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  clearSavedSettings,
} from '../lib/settingsStorage';

export interface AirCacheRecord {
  key: 'latest';
  stations: AirStation[];
  fetchedAt: string;
  source: 'live' | 'github-json' | 'fallback';
}

class AirtraceDatabase extends Dexie {
  incidents!: EntityTable<IncidentRecord, 'id'>;
  photos!: EntityTable<PhotoRecord, 'id'>;
  cases!: EntityTable<CaseTrackRecord, 'id'>;
  airCache!: EntityTable<AirCacheRecord, 'key'>;
  communityPoints!: EntityTable<CommunityPointRecord, 'id'>;

  constructor() {
    super('airtrace_local_db');
    this.version(1).stores({
      incidents: 'id, createdAt, category, severity, isDraft, isDemo',
      photos: 'id, incidentId, createdAt',
      cases: 'id, agencyId, submittedAt, status',
      airCache: 'key',
    });
    // v2: เพิ่มตารางรวมไฟล์หลักฐานจากเพื่อนบ้านในกลุ่ม LINE (ไม่มีเซิร์ฟเวอร์กลาง)
    this.version(2).stores({
      incidents: 'id, createdAt, category, severity, isDraft, isDemo',
      photos: 'id, incidentId, createdAt',
      cases: 'id, agencyId, submittedAt, status',
      airCache: 'key',
      communityPoints: 'id, batchId, createdAt, category',
    });
    // v3: รองรับฟิลด์มาตรฐานวิทยาศาสตร์แบบ optional (FIDOL, Ringelmann 0-5, Donut GeomaskMeta)
    // คงโครงสร้างคีย์และ Index เดิมทั้งหมดเพื่อให้ backward-compatible 100% กับข้อมูลเดิมในเครื่อง
    this.version(3).stores({
      incidents: 'id, createdAt, category, severity, isDraft, isDemo',
      photos: 'id, incidentId, createdAt',
      cases: 'id, agencyId, submittedAt, status',
      airCache: 'key',
      communityPoints: 'id, batchId, createdAt, category',
    });
  }
}

export const db = new AirtraceDatabase();
