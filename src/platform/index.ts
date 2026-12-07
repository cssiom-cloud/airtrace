import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Geolocation } from '@capacitor/geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';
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

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      const idx = raw.indexOf(',');
      resolve(idx >= 0 ? raw.slice(idx + 1) : raw);
    };
    reader.onerror = () => reject(new Error('FILE_BASE64_FAILED'));
    reader.readAsDataURL(file);
  });
}

export interface SharePayload {
  title: string;
  text: string;
  file?: File;
}

// แชร์ข้อความหรือไฟล์รูป/JSON ตรงเข้า LINE และแอปอื่น (รองรับ Capacitor Filesystem บน Android)
export async function shareContent(payload: SharePayload): Promise<'shared' | 'copied' | 'downloaded'> {
  if (isNativeApp()) {
    if (payload.file) {
      try {
        const base64 = await fileToBase64(payload.file);
        const safeName = payload.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const written = await Filesystem.writeFile({
          path: `airtrace-${Date.now()}-${safeName}`,
          data: base64,
          directory: Directory.Cache,
        });
        await Share.share({
          title: payload.title,
          text: payload.text,
          files: [written.uri],
        });
        return 'shared';
      } catch {
        // หากเขียนไฟล์แคชไม่สำเร็จ ให้แชร์เป็นข้อความแทน
      }
    }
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

// ขอสิทธิ์การแจ้งเตือนค่าฝุ่นเกินเกณฑ์ (รองรับทั้ง Android LocalNotifications และ Web Notification)
export async function requestAlertNotificationPermission(): Promise<boolean> {
  if (isNativeApp()) {
    try {
      const perm = await LocalNotifications.requestPermissions();
      return perm.display === 'granted';
    } catch {
      return false;
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }

  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;

  try {
    const res = await Notification.requestPermission();
    return res === 'granted';
  } catch {
    return false;
  }
}

// ส่งแจ้งเตือนบนอุปกรณ์เมื่อค่าฝุ่นเกินเกณฑ์กลุ่มสุขภาพ
export async function sendLocalAlertNotification(title: string, body: string): Promise<boolean> {
  if (isNativeApp()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return false;
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor((Date.now() % 100000) + 1),
            title,
            body,
            schedule: { at: new Date(Date.now() + 300) },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: './icons/icon-192.png',
      });
      return true;
    } catch {
      return false;
    }
  }

  return false;
}
