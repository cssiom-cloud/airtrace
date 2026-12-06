import Dexie, { type EntityTable } from 'dexie';
import type {
  AirStation,
  AppSettings,
  CaseTrackRecord,
  IncidentRecord,
  PhotoRecord,
  UserLocationSetting,
} from '../types/incident';
import { readInitialTheme } from '../lib/theme';
import { isValidThaiFont } from '../lib/fonts';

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

  constructor() {
    super('airtrace_local_db');
    this.version(1).stores({
      incidents: 'id, createdAt, category, severity, isDraft, isDemo',
      photos: 'id, incidentId, createdAt',
      cases: 'id, agencyId, submittedAt, status',
      airCache: 'key',
    });
  }
}

export const db = new AirtraceDatabase();

// ขยับเป็น v2 เพื่อให้เริ่มเทสจริงแบบว่างสนิท (demoMode: false) ไม่มีข้อมูลตัวอย่างค้างจากเวอร์ชันก่อน
const SETTINGS_KEY = 'airtrace_settings_v2';
const LEGACY_SETTINGS_KEY = 'airtrace_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  lang: 'th',
  font: 'ibm',
  blurRadiusM: 400,
  demoMode: false,
  uiSound: false,
  preferredStationId: null,
  userLocation: null,
  pinHash: null,
};

function parseUserLocation(raw: unknown): UserLocationSetting | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<UserLocationSetting>;
  if (typeof obj.lat !== 'number' || typeof obj.lng !== 'number') return null;
  return {
    lat: obj.lat,
    lng: obj.lng,
    label: typeof obj.label === 'string' ? obj.label : '',
    source: obj.source === 'manual' ? 'manual' : 'gps',
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };
}

export function loadSettings(): AppSettings {
  try {
    // ลบคีย์ตั้งค่าเวอร์ชันเก่าออก เพื่อไม่ให้ค่า demoMode: true เดิมค้างอยู่
    localStorage.removeItem(LEGACY_SETTINGS_KEY);
    const raw = localStorage.getItem(SETTINGS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<AppSettings>) : {};
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      theme: readInitialTheme(),
      font: isValidThaiFont(parsed.font) ? parsed.font : 'ibm',
      blurRadiusM:
        parsed.blurRadiusM === 300 || parsed.blurRadiusM === 400 || parsed.blurRadiusM === 500
          ? parsed.blurRadiusM
          : 400,
      lang: parsed.lang === 'en' ? 'en' : 'th',
      demoMode: typeof parsed.demoMode === 'boolean' ? parsed.demoMode : false,
      uiSound: typeof parsed.uiSound === 'boolean' ? parsed.uiSound : false,
      pinHash: typeof parsed.pinHash === 'string' ? parsed.pinHash : null,
      preferredStationId:
        typeof parsed.preferredStationId === 'string' ? parsed.preferredStationId : null,
      userLocation: parseUserLocation(parsed.userLocation),
    };
  } catch {
    return { ...DEFAULT_SETTINGS, theme: readInitialTheme() };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ข้ามไปเงียบๆ ถ้าเบราว์เซอร์บล็อก localStorage
  }
}

export function clearSavedSettings(): void {
  try {
    localStorage.removeItem(SETTINGS_KEY);
    localStorage.removeItem(LEGACY_SETTINGS_KEY);
  } catch {
    // ข้ามไปเงียบๆ
  }
}
