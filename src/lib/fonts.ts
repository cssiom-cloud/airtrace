import type { ThaiFontId } from '../types/incident';

export interface ThaiFontOption {
  id: ThaiFontId;
  nameTh: string;
  nameEn: string;
  descTh: string;
  descEn: string;
  cssFamily: string;
}

export const THAI_FONT_OPTIONS: ThaiFontOption[] = [
  {
    id: 'ibm',
    nameTh: 'IBM Plex Sans Thai',
    nameEn: 'IBM Plex Sans Thai',
    descTh: 'ไม่มีหัว คมชัด อ่านตารางและตัวเลขง่าย (ค่าเริ่มต้น)',
    descEn: 'Clean loopless sans, default system pairing',
    cssFamily: '"IBM Plex Sans Thai", system-ui, sans-serif',
  },
  {
    id: 'anuphan',
    nameTh: 'Anuphan (อนุพันธ์)',
    nameEn: 'Anuphan',
    descTh: 'ทันสมัย โปร่งตา สวยงามในหัวข้อใหญ่',
    descEn: 'Modern Thai sans with crisp geometric rhythm',
    cssFamily: '"Anuphan", "IBM Plex Sans Thai", sans-serif',
  },
  {
    id: 'noto',
    nameTh: 'Noto Sans Thai',
    nameEn: 'Noto Sans Thai',
    descTh: 'มาตรฐานสมดุล อ่านชัดเจนทุกขนาดจอ',
    descEn: 'Balanced standard Thai glyphs at every size',
    cssFamily: '"Noto Sans Thai", "IBM Plex Sans Thai", sans-serif',
  },
  {
    id: 'ibm-looped',
    nameTh: 'IBM Plex มีหัว (Looped)',
    nameEn: 'IBM Plex Thai Looped',
    descTh: 'ตัวอักษรมีหัว อ่านข้อความยาวและตัวเล็กสบายตา',
    descEn: 'Traditional looped Thai for long reading comfort',
    cssFamily: '"IBM Plex Sans Thai Looped", "IBM Plex Sans Thai", sans-serif',
  },
  {
    id: 'sarabun',
    nameTh: 'Sarabun (สารบรรณ)',
    nameEn: 'Sarabun',
    descTh: 'ฟอนต์มาตรฐานเอกสารราชการ พร้อมใช้งานออฟไลน์สำหรับพิมพ์ PDF',
    descEn: 'Formal Thai correspondence typeface bundled offline for PDF printing',
    cssFamily: '"Sarabun", sans-serif',
  },
];

export function isValidThaiFont(val: unknown): val is ThaiFontId {
  return THAI_FONT_OPTIONS.some((f) => f.id === val);
}

export function applyThaiFontDom(fontId: ThaiFontId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-thai-font', fontId);
}
