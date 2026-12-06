import Dexie, { type EntityTable } from 'dexie';
import type {
  AirStation,
  AppSettings,
  CaseTrackRecord,
  IncidentRecord,
  PhotoRecord,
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

const SETTINGS_KEY = 'airtrace_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  lang: 'th',
  font: 'ibm',
  blurRadiusM: 400,
  demoMode: true,
  uiSound: false,
  preferredStationId: null,
  pinHash: null,
};

export function loadSettings(): AppSettings {
  try {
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
      demoMode: typeof parsed.demoMode === 'boolean' ? parsed.demoMode : true,
      uiSound: typeof parsed.uiSound === 'boolean' ? parsed.uiSound : false,
      pinHash: typeof parsed.pinHash === 'string' ? parsed.pinHash : null,
      preferredStationId:
        typeof parsed.preferredStationId === 'string' ? parsed.preferredStationId : null,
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
