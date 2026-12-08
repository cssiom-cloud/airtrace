import Dexie, { type EntityTable } from 'dexie';
import type {
  AirStation,
  AppSettings,
  CaseTrackRecord,
  CommunityPointRecord,
  ConsentRecord,
  HealthGroup,
  IncidentRecord,
  PhotoRecord,
  TextScale,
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

const SETTINGS_KEY = 'airtrace_settings_v2';
const LEGACY_SETTINGS_KEY = 'airtrace_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  lang: 'th',
  font: 'ibm',
  textScale: 'normal',
  healthGroup: 'general',
  blurRadiusM: 400,
  demoMode: false,
  uiSound: false,
  watermarkEnabled: true,
  alertsEnabled: false,
  privacyVeil: false,
  onboardingDone: false,
  consent: null,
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

function parseHealthGroup(raw: unknown): HealthGroup {
  if (raw === 'sensitive' || raw === 'respiratory') return raw;
  return 'general';
}

function parseTextScale(raw: unknown): TextScale {
  if (raw === 'compact' || raw === 'large') return raw;
  return 'normal';
}

function parseConsent(raw: unknown): ConsentRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<ConsentRecord>;
  if (typeof obj.consentVersion !== 'string' || typeof obj.acceptedAt !== 'string') return null;
  return {
    consentVersion: obj.consentVersion,
    acceptedAt: obj.acceptedAt,
  };
}

export function loadSettings(): AppSettings {
  try {
    localStorage.removeItem(LEGACY_SETTINGS_KEY);
    const raw = localStorage.getItem(SETTINGS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<AppSettings>) : {};
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      theme: readInitialTheme(),
      font: isValidThaiFont(parsed.font) ? parsed.font : 'ibm',
      textScale: parseTextScale(parsed.textScale),
      healthGroup: parseHealthGroup(parsed.healthGroup),
      blurRadiusM:
        parsed.blurRadiusM === 300 || parsed.blurRadiusM === 400 || parsed.blurRadiusM === 500
          ? parsed.blurRadiusM
          : 400,
      lang: parsed.lang === 'en' ? 'en' : 'th',
      demoMode: typeof parsed.demoMode === 'boolean' ? parsed.demoMode : false,
      uiSound: typeof parsed.uiSound === 'boolean' ? parsed.uiSound : false,
      watermarkEnabled:
        typeof parsed.watermarkEnabled === 'boolean' ? parsed.watermarkEnabled : true,
      alertsEnabled: typeof parsed.alertsEnabled === 'boolean' ? parsed.alertsEnabled : false,
      privacyVeil: typeof parsed.privacyVeil === 'boolean' ? parsed.privacyVeil : false,
      onboardingDone: typeof parsed.onboardingDone === 'boolean' ? parsed.onboardingDone : false,
      consent: parseConsent(parsed.consent),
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
