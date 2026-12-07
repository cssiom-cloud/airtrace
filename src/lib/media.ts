import type { PhotoRecord } from '../types/incident';

export interface WatermarkOptions {
  enabled: boolean;
  shortCode: string;
  dateTimeLabel: string;
  areaLabel: string;
  blurRadiusM: number;
  pm25: number | null;
}

export async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Fallback hash กรณีเปิดผ่าน HTTP ที่ไม่ใช่ localhost (crypto.subtle จะปิดใช้งาน)
  const bytes = new Uint8Array(buffer);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < bytes.length; i++) {
    h1 = Math.imul(h1 ^ bytes[i], 2654435761);
    h2 = Math.imul(h2 ^ bytes[i], 1597334677);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashFileSha256(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  return sha256Hex(buf);
}

export async function hashPinCode(pin: string): Promise<string> {
  const encoded = new TextEncoder().encode(`airtrace-pin-v1:${pin}`);
  return sha256Hex(encoded.buffer as ArrayBuffer);
}

function loadImageElement(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

/**
 * วาดรูปลง Canvas ใหม่เพื่อลบข้อมูล EXIF (GPS/รุ่นมือถือ) ออกทั้งหมด
 * พร้อมตัวเลือกประทับลายน้ำวัน-เวลา/พื้นที่เบลอ/ค่า PM2.5 ก่อนคำนวณรหัส SHA-256
 */
export async function stripExifAndCompress(
  file: File,
  incidentId: string,
  maxDimension = 1440,
  quality = 0.82,
  watermark?: WatermarkOptions
): Promise<PhotoRecord> {
  const img = await loadImageElement(file);
  const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round((img.naturalWidth || 800) * scale));
  const height = Math.max(1, Math.round((img.naturalHeight || 600) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('CANVAS_UNAVAILABLE');
  }
  ctx.drawImage(img, 0, 0, width, height);

  // ประทับแถบลายน้ำด้านล่างภาพแบบโปร่งมืด อ่านชัดแม้รูปพื้นหลังสว่าง (ไม่ใส่บ้านเลขที่จริง)
  const applyWm = Boolean(watermark?.enabled);
  if (applyWm && watermark) {
    const barH = Math.max(44, Math.round(height * 0.085));
    const padX = Math.max(14, Math.round(width * 0.022));
    const fontSize = Math.max(12, Math.min(22, Math.round(barH * 0.34)));

    ctx.fillStyle = 'rgba(14, 20, 17, 0.78)';
    ctx.fillRect(0, height - barH, width, barH);

    ctx.fillStyle = '#90D7AE';
    ctx.font = `700 ${fontSize}px "IBM Plex Sans Condensed", "IBM Plex Sans Thai", sans-serif`;
    const topLine = `AIRTRACE #${watermark.shortCode}  ·  ${watermark.dateTimeLabel}${
      watermark.pm25 !== null ? `  ·  PM2.5 ${watermark.pm25} µg/m³` : ''
    }`;
    ctx.fillText(topLine, padX, height - barH + Math.round(barH * 0.44), width - padX * 2);

    ctx.fillStyle = '#EEF2EF';
    ctx.font = `500 ${Math.max(11, fontSize - 2)}px "IBM Plex Sans Thai", sans-serif`;
    const bottomLine = `${watermark.areaLabel || 'พื้นที่เบลอ'} (~${watermark.blurRadiusM} ม.) · ลบตำแหน่ง EXIF แล้ว`;
    ctx.fillText(bottomLine, padX, height - Math.round(barH * 0.18), width - padX * 2);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('IMAGE_ENCODE_FAILED'));
      },
      'image/jpeg',
      quality
    );
  });

  const arrayBuffer = await blob.arrayBuffer();
  const sha256 = await sha256Hex(arrayBuffer);

  return {
    id: `photo-${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`}`,
    incidentId,
    blob,
    mimeType: blob.type || 'image/jpeg',
    width,
    height,
    sizeBytes: blob.size,
    sha256,
    exifStripped: true,
    watermarked: applyWm,
    createdAt: new Date().toISOString(),
  };
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}
