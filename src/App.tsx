import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { CURRENT_CONSENT_VERSION, type AppSettings } from './types/incident';
import { loadSettings, saveSettings } from './lib/settingsStorage';
import { applyThemeDom } from './lib/theme';
import { applyThaiFontDom } from './lib/fonts';
import { setSoundEnabled } from './lib/sound';
import { I18nProvider } from './i18n';
import { LegalConsentGate } from './features/onboarding/LegalConsentGate';

// โหลดแอปหลักแบบ Lazy เพื่อให้หน้ายืนยันเงื่อนไขครั้งแรก (Pre-Entry Legal Consent)
// แสดงขึ้นทันทีในเฟรมแรกโดยไม่ต้องรอโหลด Dexie, Leaflet หรือข้อมูลเครือข่าย
const loadMainApp = () => import('./MainApp');
const MainApp = lazy(loadMainApp);

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [initialToast, setInitialToast] = useState<string | null>(null);

  const needsConsent =
    !settings.consent || settings.consent.consentVersion !== CURRENT_CONSENT_VERSION;

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  useEffect(() => {
    applyThemeDom(settings.theme);
    applyThaiFontDom(settings.font);
    document.documentElement.setAttribute('data-text-scale', settings.textScale);
    setSoundEnabled(settings.uiSound);
  }, [settings.theme, settings.font, settings.textScale, settings.uiSound]);

  // พรีโหลด MainApp เงียบๆ ทันทีหลังวาดเฟรมแรก ระหว่างที่ผู้ใช้อ่านเงื่อนไข 4 ข้อ เพื่อให้พอกดยอมรับแล้วเปิดหน้าตั้งค่าได้ทันที
  useEffect(() => {
    if (!needsConsent) return;
    const rafId = window.requestAnimationFrame(() => {
      void loadMainApp();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [needsConsent]);

  return (
    <I18nProvider lang={settings.lang}>
      {needsConsent ? (
        <LegalConsentGate
          open
          reviewMode={false}
          existingConsent={settings.consent}
          onAccept={(consent) => {
            updateSettings({ consent });
            setInitialToast(
              settings.lang === 'th'
                ? 'บันทึกการยอมรับเงื่อนไขไว้ในเครื่องเรียบร้อยแล้ว'
                : 'Legal consent recorded locally on this device'
            );
          }}
          onChangeLang={(lang) => updateSettings({ lang })}
        />
      ) : (
        <Suspense fallback={<div className="min-h-dvh bg-canvas" />}>
          <MainApp
            settings={settings}
            onUpdateSettings={updateSettings}
            onReplaceSettings={setSettings}
            initialToast={initialToast}
            onClearInitialToast={() => setInitialToast(null)}
          />
        </Suspense>
      )}
    </I18nProvider>
  );
}
