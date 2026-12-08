import type { Language } from '../types/incident';

export function formatNumber(value: number, lang: Language, decimals = 0): string {
  const locale = lang === 'th' ? 'th-TH' : 'en-US';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatDateShort(iso: string, lang: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const locale = lang === 'th' ? 'th-TH' : 'en-GB';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/** วันที่ฉบับเต็มตามขนบงานสารบรรณไทย เช่น "8 ธันวาคม 2569" */
export function formatDateFull(iso: string, lang: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  if (lang === 'th') {
    const monthsTh = [
      'มกราคม',
      'กุมภาพันธ์',
      'มีนาคม',
      'เมษายน',
      'พฤษภาคม',
      'มิถุนายน',
      'กรกฎาคม',
      'สิงหาคม',
      'กันยายน',
      'ตุลาคม',
      'พฤศจิกายน',
      'ธันวาคม',
    ];
    return `${date.getDate()} ${monthsTh[date.getMonth()]} ${date.getFullYear() + 543}`;
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatTimeShort(iso: string, lang: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return lang === 'th' ? `${hh}:${mm} น.` : `${hh}:${mm}`;
}

export function formatRelativeDateTime(iso: string, lang: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((todayStart - targetStart) / 86400000);
  const timeStr = formatTimeShort(iso, lang);

  if (diffDays === 0) return lang === 'th' ? `วันนี้ ${timeStr}` : `Today ${timeStr}`;
  if (diffDays === 1) return lang === 'th' ? `เมื่อวาน ${timeStr}` : `Yesterday ${timeStr}`;
  return `${formatDateShort(iso, lang)} · ${timeStr}`;
}

export function formatDateGroupLabel(iso: string, lang: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((todayStart - targetStart) / 86400000);
  const full = formatDateShort(iso, lang);

  if (diffDays === 0) return lang === 'th' ? `วันนี้ · ${full}` : `Today · ${full}`;
  if (diffDays === 1) return lang === 'th' ? `เมื่อวาน · ${full}` : `Yesterday · ${full}`;
  return full;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// แปลงองศาทิศทางลม (0-360) เป็นชื่อทิศภาษาไทย/อังกฤษที่อ่านเข้าใจง่าย
export function formatWindDirection(deg: number, lang: Language): { label: string; arrow: string } {
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.round(normalized / 45) % 8;
  const thLabels = [
    'เหนือ',
    'ตะวันออกเฉียงเหนือ',
    'ตะวันออก',
    'ตะวันออกเฉียงใต้',
    'ใต้',
    'ตะวันตกเฉียงใต้',
    'ตะวันตก',
    'ตะวันตกเฉียงเหนือ',
  ];
  const enLabels = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  // ลูกศรแสดงทิศที่ลมพัดไป (ตรงข้ามกับทิศที่พัดมา)
  const arrows = ['↓', '↙', '←', '↖', '↑', '↗', '→', '↘'];
  return {
    label: lang === 'th' ? thLabels[idx] : enLabels[idx],
    arrow: arrows[idx],
  };
}

export function daysSince(iso: string): number {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return 0;
  return Math.max(0, Math.floor((Date.now() - then) / 86400000));
}
