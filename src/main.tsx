import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';

// นำเข้าฟอนต์ Sarabun (ไทย+ละติน 400–700) และ IBM Plex Mono (400/600) แบบ Local Bundle
// เพื่อให้เอกสาร A4 PDF และรหัส SHA-256 พิมพ์ได้คมชัด 100% แม้เปิดแอปแบบ Offline บน PWA/Android
import '@fontsource/sarabun/thai-400.css';
import '@fontsource/sarabun/thai-500.css';
import '@fontsource/sarabun/thai-600.css';
import '@fontsource/sarabun/thai-700.css';
import '@fontsource/sarabun/latin-400.css';
import '@fontsource/sarabun/latin-500.css';
import '@fontsource/sarabun/latin-600.css';
import '@fontsource/sarabun/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';

import './index.css';
import App from './App';

// ลงทะเบียน Service Worker เพื่อให้แอปเปิดใช้งานและบันทึกเหตุการณ์ตอนออฟไลน์ได้
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
