import type { HealthGroup, Language } from '../types/incident';

export interface HealthProfileMeta {
  id: HealthGroup;
  labelTh: string;
  labelEn: string;
  descTh: string;
  descEn: string;
  warnPm25: number; // เกณฑ์ PM2.5 เริ่มเตือนสำหรับกลุ่มนี้ (µg/m³)
  dangerPm25: number;
}

export const HEALTH_PROFILES: Record<HealthGroup, HealthProfileMeta> = {
  general: {
    id: 'general',
    labelTh: 'บุคคลทั่วไป',
    labelEn: 'General Adult',
    descTh: 'เตือนเมื่อ PM2.5 เกิน 37.5 µg/m³ ตามเกณฑ์มาตรฐานไทย',
    descEn: 'Alerts above 37.5 µg/m³ (Thai PCD standard)',
    warnPm25: 37.5,
    dangerPm25: 75,
  },
  sensitive: {
    id: 'sensitive',
    labelTh: 'เด็กเล็ก / ผู้สูงอายุ / หญิงตั้งครรภ์',
    labelEn: 'Children / Seniors / Pregnant',
    descTh: 'เตือนเร็วขึ้นเมื่อ PM2.5 เกิน 25 µg/m³ เพื่อป้องกันก่อนเกิดอาการ',
    descEn: 'Earlier alert above 25 µg/m³ for extra protection',
    warnPm25: 25,
    dangerPm25: 50,
  },
  respiratory: {
    id: 'respiratory',
    labelTh: 'หอบหืด / ภูมิแพ้ / โรคหัวใจ',
    labelEn: 'Asthma / Allergy / Heart Condition',
    descTh: 'เตือนเข้มงวดเมื่อ PM2.5 เกิน 15 µg/m³ แนะนำพกยาพ่นและหน้ากาก N95',
    descEn: 'Strict alert above 15 µg/m³ — keep inhaler & N95 ready',
    warnPm25: 15,
    dangerPm25: 37.5,
  },
};

export function evaluatePersonalRisk(
  pm25: number | null,
  group: HealthGroup,
  lang: Language
): {
  status: 'safe' | 'warn' | 'danger';
  headline: string;
  advice: string;
  threshold: number;
} {
  const profile = HEALTH_PROFILES[group];
  if (pm25 === null) {
    return {
      status: 'safe',
      headline: lang === 'th' ? 'รอข้อมูลค่าฝุ่น' : 'Waiting for PM2.5',
      advice:
        lang === 'th'
          ? 'กดอัปเดตหรือระบุตำแหน่งเพื่อประเมินความเสี่ยงเฉพาะกลุ่มของคุณ'
          : 'Refresh or set your location to assess personal risk.',
      threshold: profile.warnPm25,
    };
  }

  if (pm25 >= profile.dangerPm25) {
    return {
      status: 'danger',
      headline:
        lang === 'th'
          ? `ความเสี่ยงสูงสำหรับ "${profile.labelTh}"`
          : `High risk for ${profile.labelEn}`,
      advice:
        group === 'respiratory'
          ? lang === 'th'
            ? 'งดออกกลางแจ้ง ปิดหน้าต่าง เปิดเครื่องฟอกอากาศ และเตรียมยาพ่นประจำตัวให้พร้อม'
            : 'Stay indoors with filtered air and keep rescue inhaler nearby.'
          : lang === 'th'
            ? 'ควรงดกิจกรรมกลางแจ้ง ปิดประตูหน้าต่าง และสวมหน้ากาก N95 ทุกครั้งที่จำเป็นต้องออกไป'
            : 'Avoid outdoor activity, close windows, and wear a fitted N95 outdoors.',
      threshold: profile.warnPm25,
    };
  }

  if (pm25 >= profile.warnPm25) {
    return {
      status: 'warn',
      headline:
        lang === 'th'
          ? `เริ่มเกินเกณฑ์ปลอดภัยของ "${profile.labelTh}"`
          : `Above safe level for ${profile.labelEn}`,
      advice:
        lang === 'th'
          ? `ค่า PM2.5 (${pm25} µg/m³) สูงกว่าเกณฑ์กลุ่มของคุณ (${profile.warnPm25} µg/m³) ควรลดเวลาอยู่กลางแจ้งและใส่หน้ากาก N95`
          : `PM2.5 (${pm25} µg/m³) exceeds your group threshold (${profile.warnPm25} µg/m³). Limit outdoor time and wear N95.`,
      threshold: profile.warnPm25,
    };
  }

  return {
    status: 'safe',
    headline:
      lang === 'th'
        ? `อยู่ในเกณฑ์ปลอดภัยสำหรับ "${profile.labelTh}"`
        : `Within safe range for ${profile.labelEn}`,
    advice:
      lang === 'th'
        ? `ค่า PM2.5 ตอนนี้ (${pm25} µg/m³) ต่ำกว่าเกณฑ์เฝ้าระวัง (${profile.warnPm25} µg/m³) ทำกิจกรรมกลางแจ้งได้ปกติ`
        : `Current PM2.5 (${pm25} µg/m³) is below your alert threshold (${profile.warnPm25} µg/m³).`,
    threshold: profile.warnPm25,
  };
}
