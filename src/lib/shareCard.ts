import type { IncidentRecord, Language } from '../types/incident';
import type { TranslationKey } from '../i18n/th';
import { CATEGORY_MAP } from './categories';
import { buildPatternSummaryText, computeIncidentStats } from './analytics';
import { formatDateShort, formatNumber } from './format';

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      // กรณีคำภาษาไทยยาวไม่มีเว้นวรรค ให้ตัดตามความกว้างจริง
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = '';
        for (const ch of Array.from(word)) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

// วาดรูปสรุปหลักฐานขนาด 1080x1350 (PNG) ตัดตำแหน่งบ้านออก พร้อมส่งเข้า LINE ทันที
export async function generateLineShareCard(
  logs: IncidentRecord[],
  lang: Language,
  t: (k: TranslationKey) => string
): Promise<File> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

  const stats = computeIncidentStats(logs);
  const pattern = buildPatternSummaryText(logs, lang, t);
  const latest = logs[0];

  // พื้นหลังกระดาษเทาอุ่น
  ctx.fillStyle = '#F6F7F5';
  ctx.fillRect(0, 0, width, height);

  // แถบหัวเอกสารสีเขียวเข้ม
  ctx.fillStyle = '#14532D';
  ctx.fillRect(0, 0, width, 180);

  ctx.fillStyle = '#E8F0EB';
  ctx.font = '600 26px "IBM Plex Mono", monospace';
  ctx.fillText('AIRTRACE · CITIZEN EVIDENCE CARD', 64, 72);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 44px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    lang === 'th' ? 'สรุปหลักฐานเหตุการณ์มลพิษทางอากาศ' : 'Air Pollution Evidence Summary',
    64,
    134
  );

  // กล่องสรุปตัวเลขหลัก 3 ช่อง
  const cardY = 224;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E4E8E5';
  ctx.lineWidth = 2;
  ctx.fillRect(64, cardY, width - 128, 172);
  ctx.strokeRect(64, cardY, width - 128, 172);

  const metrics = [
    {
      label: t('statsTotalLabel'),
      value: `${formatNumber(logs.length, lang)} ${t('reportUnitItems')}`,
    },
    {
      label: t('statsAvgSeverity'),
      value: `${formatNumber(stats.avgSeverity, lang, 1)} / 5`,
    },
    {
      label: 'Air4Thai PM2.5',
      value: latest?.airSnapshot.pm25 != null ? `${latest.airSnapshot.pm25} µg/m³` : '-',
    },
  ];

  metrics.forEach((m, i) => {
    const x = 96 + i * 310;
    ctx.fillStyle = '#4A5751';
    ctx.font = '500 24px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(m.label, x, cardY + 58);

    ctx.fillStyle = '#111A16';
    ctx.font = '700 40px "IBM Plex Mono", monospace';
    ctx.fillText(m.value, x, cardY + 124);
  });

  // กล่องสรุปรูปแบบการเกิดซ้ำ
  let cursorY = 436;
  if (pattern) {
    ctx.fillStyle = '#E8F0EB';
    ctx.fillRect(64, cursorY, width - 128, 170);
    ctx.fillStyle = '#14532D';
    ctx.font = '700 26px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(t('patternTitle'), 96, cursorY + 48);

    ctx.fillStyle = '#111A16';
    ctx.font = '400 28px "IBM Plex Sans Thai", sans-serif';
    const lines = wrapText(ctx, pattern, width - 192).slice(0, 3);
    lines.forEach((line, idx) => {
      ctx.fillText(line, 96, cursorY + 94 + idx * 38);
    });
    cursorY += 206;
  }

  // รายการเหตุการณ์ล่าสุด (สูงสุด 4 รายการ)
  ctx.fillStyle = '#111A16';
  ctx.font = '700 28px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    lang === 'th' ? 'รายการหลักฐานล่าสุด (ซ่อนตำแหน่งบ้านแล้ว)' : 'Recent Incidents (Address Obscured)',
    64,
    cursorY + 24
  );
  cursorY += 52;

  logs.slice(0, 4).forEach((item) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E4E8E5';
    ctx.fillRect(64, cursorY, width - 128, 128);
    ctx.strokeRect(64, cursorY, width - 128, 128);

    const cat = t(CATEGORY_MAP[item.category].shortKey);
    ctx.fillStyle = '#14532D';
    ctx.font = '600 24px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(
      `#${item.shortCode} · ${cat} · ${t('sevShort')} ${item.severity}/5`,
      92,
      cursorY + 42
    );

    ctx.fillStyle = '#4A5751';
    ctx.font = '500 22px "IBM Plex Mono", monospace';
    const dateStr = formatDateShort(item.createdAt, lang);
    ctx.fillText(dateStr, width - 92 - ctx.measureText(dateStr).width, cursorY + 42);

    ctx.fillStyle = '#111A16';
    ctx.font = '400 25px "IBM Plex Sans Thai", sans-serif';
    const noteLines = wrapText(ctx, `${item.areaLabel}: ${item.notes}`, width - 184).slice(0, 2);
    noteLines.forEach((l, i) => {
      ctx.fillText(l, 92, cursorY + 82 + i * 32);
    });

    cursorY += 144;
  });

  // แถบท้ายรับรองความเป็นส่วนตัว
  ctx.fillStyle = '#4A5751';
  ctx.font = '500 22px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    lang === 'th'
      ? `สร้างเมื่อ ${formatDateShort(new Date().toISOString(), lang)} · AIRTRACE เก็บข้อมูลในเครื่อง ไม่ระบุบ้านเลขที่`
      : `Generated ${formatDateShort(new Date().toISOString(), lang)} · AIRTRACE Local-first Privacy`,
    64,
    height - 54
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG_FAILED'))), 'image/png');
  });

  return new File([blob], `airtrace-summary-${new Date().toISOString().slice(0, 10)}.png`, {
    type: 'image/png',
  });
}
