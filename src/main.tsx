import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// ลงทะเบียน Service Worker หลังวาดหน้าแรกทันที เพื่อให้หน้ายินยอมครั้งแรกแสดงได้ไวที่สุด
queueMicrotask(() => {
  registerSW({ immediate: true });
});
