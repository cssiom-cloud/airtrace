import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App';

// ลงทะเบียน Service Worker เพื่อให้แอปเปิดใช้งานและบันทึกเหตุการณ์ตอนออฟไลน์ได้
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
