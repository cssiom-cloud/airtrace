import type { HealthGroup, Language } from '../types/incident';
import { evaluatePersonalRisk, HEALTH_PROFILES } from './healthProfile';
import { sendLocalAlertNotification } from '../platform';

const LAST_ALERT_KEY = 'airtrace_last_alert_v1';
const COOLDOWN_MS = 60 * 60 * 1000; // แจ้งเตือนซ้ำไม่เกินชั่วโมงละครั้งต่อระดับความเสี่ยง

interface LastAlertState {
  status: 'warn' | 'danger';
  stationId: string;
  ts: number;
}

export async function maybeTriggerPm25Alert(params: {
  pm25: number | null;
  stationId: string;
  stationName: string;
  healthGroup: HealthGroup;
  lang: Language;
  enabled: boolean;
  onInAppFallback?: (msg: string) => void;
}): Promise<void> {
  const { pm25, stationId, stationName, healthGroup, lang, enabled, onInAppFallback } = params;
  if (!enabled || pm25 === null) return;

  const risk = evaluatePersonalRisk(pm25, healthGroup, lang);
  if (risk.status === 'safe') return;

  try {
    const raw = localStorage.getItem(LAST_ALERT_KEY);
    if (raw) {
      const prev = JSON.parse(raw) as Partial<LastAlertState>;
      const withinCooldown = typeof prev.ts === 'number' && Date.now() - prev.ts < COOLDOWN_MS;
      const sameOrHigherPrev =
        prev.stationId === stationId &&
        (prev.status === risk.status || prev.status === 'danger');
      if (withinCooldown && sameOrHigherPrev) return;
    }
  } catch {
    // ข้ามถ้าอ่าน localStorage ไม่ได้
  }

  const profile = HEALTH_PROFILES[healthGroup];
  const title =
    lang === 'th'
      ? `AIRTRACE: PM2.5 ${pm25} µg/m³ เกินเกณฑ์${profile.labelTh}`
      : `AIRTRACE: PM2.5 ${pm25} µg/m³ above ${profile.labelEn} limit`;
  const body =
    lang === 'th'
      ? `${stationName} · ${risk.advice}`
      : `${stationName} · ${risk.advice}`;

  try {
    localStorage.setItem(
      LAST_ALERT_KEY,
      JSON.stringify({ status: risk.status, stationId, ts: Date.now() } satisfies LastAlertState)
    );
  } catch {
    // ignore
  }

  const sentNativeOrWeb = await sendLocalAlertNotification(title, body);
  if (!sentNativeOrWeb && onInAppFallback) {
    onInAppFallback(title);
  }
}

export function clearAlertCooldown(): void {
  try {
    localStorage.removeItem(LAST_ALERT_KEY);
  } catch {
    // ignore
  }
}
