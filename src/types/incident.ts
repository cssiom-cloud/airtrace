export type PollutionCategory = 'burn' | 'factory' | 'dust' | 'odor' | 'pm25';

export type SeverityLevel = 1 | 2 | 3 | 4 | 5;

export type ThemeMode = 'light' | 'dark';

export type Language = 'th' | 'en';

export type BlurRadiusM = 300 | 400 | 500;

export type ReceptorType = 'residential' | 'school' | 'hospital' | 'vulnerable_home';

export type RingelmannLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface GeomaskMeta {
  method: 'donut-hampton-2010';
  rMinM: number;
  rMaxM: number;
}

export const SMOKE_CATEGORIES: readonly PollutionCategory[] = ['factory', 'burn'];

export const RECEPTOR_TYPES: readonly ReceptorType[] = [
  'residential',
  'school',
  'hospital',
  'vulnerable_home',
];

export const FIDOL_DURATION_PRESETS = [
  { minutes: 10, labelTh: '< 15 นาที', labelEn: '< 15 min' },
  { minutes: 30, labelTh: '15–60 นาที', labelEn: '15–60 min' },
  { minutes: 120, labelTh: '1–3 ชม.', labelEn: '1–3 hr' },
  { minutes: 240, labelTh: '> 3 ชม.', labelEn: '> 3 hr' },
] as const;

export type ThaiFontId = 'ibm' | 'anuphan' | 'noto' | 'ibm-looped' | 'sarabun';

export type HealthGroup = 'general' | 'sensitive' | 'respiratory';

export type TextScale = 'compact' | 'normal' | 'large';

export type NavTab =
  | 'home'
  | 'timeline'
  | 'map'
  | 'symptoms'
  | 'agencies'
  | 'report'
  | 'glossary'
  | 'legal'
  | 'download';

export const CURRENT_CONSENT_VERSION = '2026.1';

export interface ConsentRecord {
  consentVersion: string;
  acceptedAt: string;
}

export type CaseStatus = 'submitted' | 'inspecting' | 'resolved' | 'stalled';

export interface WindData {
  speedKmh: number;
  directionDeg: number; // องศาทิศที่ลมพัดมา (0 = เหนือ, 90 = ตะวันออก, 180 = ใต้, 270 = ตะวันตก)
}

export interface LiveWeatherPoint {
  id: string;
  nameTh: string;
  nameEn: string;
  lat: number;
  lng: number;
  pm25: number | null;
  pm10: number | null;
  usAqi: number | null;
  tempC: number | null;
  humidityPct: number | null;
  weatherCode: number | null;
  wind: WindData | null;
  fetchedAt: string;
  isCustomSpot?: boolean;
}

export interface FireHotspot {
  id: string;
  lat: number;
  lng: number;
  frp: number; // Fire Radiative Power (MW)
  confidence: string;
  acqDate: string;
  acqTime: string;
  satellite: string;
  daynight: 'D' | 'N';
}

export interface CommunityPointRecord {
  id: string;
  batchId: string;
  batchLabel: string;
  category: PollutionCategory;
  severity: SeverityLevel;
  blurredLat: number;
  blurredLng: number;
  blurRadiusM: BlurRadiusM;
  geomaskMeta?: GeomaskMeta;
  areaLabel: string;
  createdAt: string;
}

export interface AirStation {
  stationId: string;
  nameTh: string;
  nameEn: string;
  areaTh: string;
  areaEn: string;
  lat: number;
  lng: number;
  pm25: number | null;
  pm10: number | null;
  aqi: number | null;
  aqiLevel: number | null; // 1=ดีมาก .. 5=มีผลกระทบต่อสุขภาพ
  updatedAt: string;
  wind?: WindData;
}

export interface AirSnapshot {
  stationId: string;
  stationNameTh: string;
  stationNameEn: string;
  pm25: number | null;
  pm10: number | null;
  aqi: number | null;
  aqiLevel: number | null;
  wind?: WindData;
  fetchedAt: string;
  source: 'live' | 'github-json' | 'cache' | 'fallback';
}

export interface IncidentRecord {
  id: string;
  shortCode: string; // เช่น A9F2 เอาไว้ใช้อ้างอิงสั้นๆ ในรายงาน
  createdAt: string; // ISO timestamp
  updatedAt: string;
  category: PollutionCategory;
  severity: SeverityLevel;
  symptoms: string[];
  notes: string;
  areaLabel: string;
  // เก็บเฉพาะพิกัดที่เบลอแล้ว (Donut Geomasking) ไม่เก็บบ้านเลขที่หรือพิกัดจริงลงฐานข้อมูล
  blurredLat: number;
  blurredLng: number;
  blurRadiusM: BlurRadiusM;
  geomaskMeta?: GeomaskMeta;
  locationSource: 'gps' | 'manual' | 'default';
  // ฟิลด์มาตรฐานวิทยาศาสตร์แบบ optional (backward-compatible กับข้อมูลเดิมใน Dexie)
  durationMinutes?: number; // FIDOL Duration (<15m=10, 15-60m=30, 1-3h=120, >3h=240)
  receptorType?: ReceptorType; // FIDOL Location / Receptor Sensitivity
  ringelmannLevel?: RingelmannLevel; // US EPA Visible Emissions Scale 0-5 (สำหรับหมวดควัน)
  photoIds: string[];
  airSnapshot: AirSnapshot;
  isDraft: boolean; // true เมื่อมาจากโหมดบันทึกด่วน 1 แตะ
  isDemo: boolean;
}

export interface PhotoRecord {
  id: string;
  incidentId: string;
  blob: Blob;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  sha256: string; // รหัสยืนยันว่ารูปไม่ถูกแก้หลังบันทึก
  exifStripped: boolean;
  watermarked?: boolean;
  createdAt: string;
}

export interface CaseTrackRecord {
  id: string;
  agencyId: string;
  agencyName: string;
  referenceNo: string; // เลขรับเรื่องจากหน่วยงาน
  submittedAt: string; // ISO date
  status: CaseStatus;
  incidentIds: string[];
  note: string;
  updatedAt: string;
}

export interface UserLocationSetting {
  lat: number;
  lng: number;
  label: string;
  source: 'gps' | 'manual';
  updatedAt: string;
}

export interface AppSettings {
  theme: ThemeMode;
  lang: Language;
  font: ThaiFontId;
  textScale: TextScale;
  healthGroup: HealthGroup;
  blurRadiusM: BlurRadiusM;
  demoMode: boolean;
  uiSound: boolean;
  watermarkEnabled: boolean;
  alertsEnabled: boolean;
  privacyVeil: boolean;
  onboardingDone: boolean;
  consent: ConsentRecord | null;
  preferredStationId: string | null;
  userLocation: UserLocationSetting | null;
  pinHash: string | null; // แฮชรหัส PIN 4 หลัก (null = ไม่ได้ล็อกแอป)
}

export const POLLUTION_CATEGORIES: PollutionCategory[] = [
  'burn',
  'factory',
  'dust',
  'odor',
  'pm25',
];

export const DEFAULT_SYMPTOM_IDS = [
  'eye_burn',
  'nose_throat',
  'cough_breath',
  'dizzy_nausea',
  'skin_rash',
] as const;

export type SymptomId = (typeof DEFAULT_SYMPTOM_IDS)[number];
