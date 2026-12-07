import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// ใช้ relative base ('./') เพื่อให้รันได้ทั้งบน GitHub Pages subpath และใน Capacitor WebView
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icons/icon.svg',
        'icons/maskable.svg',
        'data/air4thai-latest.json',
        'data/hotspots-th.json',
      ],
      manifest: {
        name: 'AIRTRACE — บันทึกหลักฐานมลพิษทางอากาศ',
        short_name: 'AIRTRACE',
        description: 'เครื่องมือเก็บหลักฐานมลพิษทางอากาศในเครื่อง ลบตำแหน่งจริงจากรูปและเบลอพิกัดอัตโนมัติ',
        theme_color: '#F6F7F5',
        background_color: '#F6F7F5',
        display: 'standalone',
        orientation: 'portrait-primary',
        lang: 'th',
        start_url: './',
        scope: './',
        icons: [
          {
            src: './icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: './icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: './icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: './icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,webp,svg,json,woff2}'],
        runtimeCaching: [
          {
            // แคชฟอนต์ Google Fonts เพื่อให้อ่านฟอนต์ไทยชัดแม้เปิดตอนไม่มีเน็ต
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'airtrace-fonts',
              expiration: { maxEntries: 16, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            // แคชแผ่นที่ OpenStreetMap แบบ StaleWhileRevalidate ให้ยังดูพื้นที่เดิมได้ตอนออฟไลน์
            urlPattern: /^https:\/\/[a-c]\.tile\.openstreetmap\.org\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'airtrace-map-tiles',
              expiration: { maxEntries: 250, maxAgeSeconds: 60 * 60 * 24 * 14 },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-leaflet': ['leaflet'],
          'vendor-dexie': ['dexie', 'dexie-react-hooks'],
          'vendor-icons': ['lucide-react'],
        },
      },
    },
  },
  preview: {
    allowedHosts: true,
  },
  server: {
    allowedHosts: true,
    proxy: {
      // ตอนรัน dev ในเครื่องให้ดึง Air4Thai ผ่าน proxy นี้แทน เพื่อเลี่ยง CORS
      '/api/air4thai': {
        target: 'http://air4thai.pcd.go.th',
        changeOrigin: true,
        rewrite: () => '/services/getNewAQI_JSON.php',
      },
    },
  },
});
