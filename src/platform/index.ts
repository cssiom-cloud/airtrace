import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { ThemeMode } from '../types/incident';

// เช็กว่ากำลังรันอยู่ในแอปที่ห่อด้วย Capacitor หรือเปิดผ่านเว็บเบราว์เซอร์ปกติ
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export function getPlatformKind(): 'android' | 'ios' | 'web' {
  const p = Capacitor.getPlatform();
  if (p === 'android' || p === 'ios') return p;
  return 'web';
}

// ปรับสีแถบสถานะบนมือถือให้เปลี่ยนพร้อมวงกลมธีมสว่าง/มืด
export async function syncNativeStatusBar(theme: ThemeMode): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await StatusBar.setStyle({
      style: theme === 'dark' ? Style.Dark : Style.Light,
    });
    if (getPlatformKind() === 'android') {
      await StatusBar.setBackgroundColor({
        color: theme === 'dark' ? '#0F1512' : '#F6F7F5',
      });
    }
  } catch {
    // เผื่ออุปกรณ์หรือ emulator ไม่รองรับ StatusBar plugin ให้ข้ามไปเงียบๆ
  }
}

export interface GeoCoords {
  lat: number;
  lng: number;
  accuracyM?: number;
}

// ดึงพิกัด GPS โดยสลับใช้ Capacitor plugin บนมือถือ และ browser Geolocation บนเว็บ
export async function getCurrentCoords(): Promise<GeoCoords> {
  if (isNativeApp()) {
    const perm = await Geolocation.requestPermissions();
    if (perm.location === 'denied') {
      throw new Error('PERMISSION_DENIED');
    }
    const pos = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 12000,
    });
    return {
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracyM: pos.coords.accuracy,
    };
  }

  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    throw new Error('GEO_UNSUPPORTED');
  }

  return new Promise<GeoCoords>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyM: pos.coords.accuracy,
        }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('PERMISSION_DENIED'));
        } else {
          reject(new Error('GEO_TIMEOUT'));
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  });
}

// ดึง JSON ผ่าน Native HTTP ตอนอยู่ในแอป Capacitor (เลี่ยง CORS) และใช้ fetch ปกติบนเว็บ
export async function platformFetchJson<T>(url: string, timeoutMs = 10000): Promise<T> {
  if (isNativeApp()) {
    const res = await CapacitorHttp.get({
      url,
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
    });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP_${res.status}`);
    }
    return (typeof res.data === 'string' ? JSON.parse(res.data) : res.data) as T;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP_${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export interface SharePayload {
  title: string;
  text: string;
  file?: File;
}

// แชร์ข้อความหรือรูปสรุปเข้า LINE / แอปอื่น รองรับทั้ง Capacitor, Web Share API และ fallback คัดลอก
export async function shareContent(payload: SharePayload): Promise<'shared' | 'copied' | 'downloaded'> {
  if (isNativeApp()) {
    await Share.share({
      title: payload.title,
      text: payload.text,
    });
    return 'shared';
  }

  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      if (payload.file && navigator.canShare && navigator.canShare({ files: [payload.file] })) {
        await navigator.share({
          title: payload.title,
          text: payload.text,
          files: [payload.file],
        });
        return 'shared';
      }
      await navigator.share({
        title: payload.title,
        text: payload.text,
      });
      return 'shared';
    } catch (err) {
      // ถ้าผู้ใช้กดยกเลิกหน้าต่างแชร์ ให้หยุดไม่ต้อง fallback
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  if (payload.file) {
    const url = URL.createObjectURL(payload.file);
    const a = document.createElement('a');
    a.href = url;
    a.download = payload.file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return 'downloaded';
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    await navigator.clipboard.writeText(payload.text);
  }
  return 'copied';
}
