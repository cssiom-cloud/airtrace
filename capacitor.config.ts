import type { CapacitorConfig } from '@capacitor/cli';

// ตั้งค่าให้ Capacitor โหลดจาก dist/ เดียวกับที่ใช้ deploy ขึ้น GitHub Pages
const config: CapacitorConfig = {
  appId: 'th.airtrace.app',
  appName: 'AIRTRACE',
  webDir: 'dist',
  plugins: {
    CapacitorHttp: {
      // เปิด Native HTTP บนมือถือเพื่อดึงค่า Air4Thai ตรงได้โดยไม่ติด CORS
      enabled: true,
    },
    StatusBar: {
      overlaysWebView: false,
    },
  },
};

export default config;
