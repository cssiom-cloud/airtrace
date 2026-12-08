import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';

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

import {
  type AirStation,
  type AppSettings,
  type FireHotspot,
  type IncidentRecord,
  type NavTab,
  type PollutionCategory,
  type ThemeMode,
  type WindData,
} from './types/incident';
import { DEFAULT_SETTINGS, db, saveSettings } from './db/database';
import { createDemoIncidents, FALLBACK_STATIONS } from './db/demoData';
import {
  fetchAir4ThaiStations,
  fetchLiveWind,
  findNearestStation,
  toAirSnapshot,
} from './lib/air4thai';
import { fetchThailandHotspots } from './lib/hotspots';
import { maybeTriggerPm25Alert } from './lib/alerts';
import { blurCoordinates, formatBlurredCoords } from './lib/geo';
import { getCurrentCoords } from './platform';
import { applyThemeDom } from './lib/theme';
import { applyThaiFontDom } from './lib/fonts';
import { setSoundEnabled } from './lib/sound';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { AppShell } from './components/layout/AppShell';
import { ToastStack, type ToastItem } from './components/ui/Toast';
import { DashboardView } from './features/dashboard/DashboardView';
import { OnboardingModal } from './features/onboarding/OnboardingModal';
import { LegalConsentGate } from './features/onboarding/LegalConsentGate';

// แยกโค้ดหน้าจอรองและโมดัลหนักๆ (เช่น Leaflet แผนที่ 150KB, PDF Report, Modal ถ่ายรูป)
// เพื่อให้หน้าแรกและหน้าตั้งค่าเริ่มต้นเปิดได้ทันทีโดยไม่ต้องรอโหลดทั้งแอป
const TimelineView = lazy(() =>
  import('./features/timeline/TimelineView').then((m) => ({ default: m.TimelineView }))
);
const PrivacyMapView = lazy(() =>
  import('./features/map/PrivacyMapView').then((m) => ({ default: m.PrivacyMapView }))
);
const SymptomsGuideView = lazy(() =>
  import('./features/symptoms/SymptomsGuideView').then((m) => ({ default: m.SymptomsGuideView }))
);
const ReportView = lazy(() =>
  import('./features/report/ReportView').then((m) => ({ default: m.ReportView }))
);
const AgenciesView = lazy(() =>
  import('./features/agencies/AgenciesView').then((m) => ({ default: m.AgenciesView }))
);
const GlossaryView = lazy(() =>
  import('./features/glossary/GlossaryView').then((m) => ({ default: m.GlossaryView }))
);
const LegalReferenceView = lazy(() =>
  import('./features/legal/LegalReferenceView').then((m) => ({ default: m.LegalReferenceView }))
);
const DownloadView = lazy(() =>
  import('./features/download/DownloadView').then((m) => ({ default: m.DownloadView }))
);
const LogIncidentModal = lazy(() =>
  import('./features/logger/LogIncidentModal').then((m) => ({ default: m.LogIncidentModal }))
);
const QuickCaptureModal = lazy(() =>
  import('./features/logger/QuickCaptureModal').then((m) => ({ default: m.QuickCaptureModal }))
);
const IncidentDetailModal = lazy(() =>
  import('./features/timeline/IncidentDetailModal').then((m) => ({
    default: m.IncidentDetailModal,
  }))
);
const SettingsModal = lazy(() =>
  import('./features/settings/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const PinLockScreen = lazy(() =>
  import('./features/settings/PinLockScreen').then((m) => ({ default: m.PinLockScreen }))
);

const VALID_TABS: NavTab[] = [
  'home',
  'timeline',
  'map',
  'symptoms',
  'agencies',
  'report',
  'glossary',
  'legal',
  'download',
];

function readTabFromHash(): NavTab {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0] as NavTab;
  return VALID_TABS.includes(raw) ? raw : 'home';
}

function TabLoadingFallback({ lang }: { lang: 'th' | 'en' }) {
  return (
    <div className="surface-card rounded-[16px] border border-subtle p-6 text-center text-[13px] text-ink-secondary">
      {lang === 'th' ? 'กำลังเปิดหน้านี้...' : 'Loading view...'}
    </div>
  );
}

interface MainAppProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onReplaceSettings: (next: AppSettings) => void;
  initialToast?: string | null;
  onClearInitialToast?: () => void;
}

export default function MainApp({
  settings,
  onUpdateSettings,
  onReplaceSettings,
  initialToast,
  onClearInitialToast,
}: MainAppProps) {
  const [activeTab, setActiveTab] = useState<NavTab>(() => readTabFromHash());
  const [unlocked, setUnlocked] = useState<boolean>(() => !settings.pinHash);

  const [stations, setStations] = useState<AirStation[]>(FALLBACK_STATIONS);
  const [hotspots, setHotspots] = useState<FireHotspot[]>([]);
  const [airSource, setAirSource] = useState<'live' | 'github-json' | 'cache' | 'fallback'>(
    'fallback'
  );
  const [airLoading, setAirLoading] = useState<boolean>(true);
  const [airError, setAirError] = useState<boolean>(false);
  const [liveWind, setLiveWind] = useState<WindData | null>(null);

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [consentReviewOpen, setConsentReviewOpen] = useState(false);
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [editingIncident, setEditingIncident] = useState<IncidentRecord | null>(null);
  const [preselectedSymptom, setPreselectedSymptom] = useState<string | null>(null);
  const [inspectingIncident, setInspectingIncident] = useState<IncidentRecord | null>(null);
  const [timelineInitCats, setTimelineInitCats] = useState<PollutionCategory[]>([]);

  const [mapPickTarget, setMapPickTarget] = useState<'none' | 'log' | 'homeLocation'>('none');
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const isOnline = useOnlineStatus();

  const demoIncidents = useMemo(() => createDemoIncidents(settings.lang), [settings.lang]);
  const realIncidents =
    useLiveQuery(() => db.incidents.orderBy('createdAt').reverse().toArray(), []) || [];
  const communityPoints = useLiveQuery(() => db.communityPoints.toArray(), []) || [];

  const displayLogs = useMemo(() => {
    const cleanReal = realIncidents.filter((i) => !i.isDemo);
    return settings.demoMode ? [...cleanReal, ...demoIncidents] : cleanReal;
  }, [realIncidents, demoIncidents, settings.demoMode]);

  const realOnlyLogs = useMemo(
    () => realIncidents.filter((i) => !i.isDemo),
    [realIncidents]
  );

  const draftCount = useMemo(
    () => realOnlyLogs.filter((l) => l.isDraft).length,
    [realOnlyLogs]
  );

  const addToast = useCallback((message: string, tone: ToastItem['tone'] = 'success') => {
    const id = `t-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }, []);

  useEffect(() => {
    if (!initialToast) return;
    addToast(initialToast, 'success');
    onClearInitialToast?.();
  }, [initialToast, addToast, onClearInitialToast]);

  useEffect(() => {
    applyThemeDom(settings.theme);
    applyThaiFontDom(settings.font);
    document.documentElement.setAttribute('data-text-scale', settings.textScale);
    setSoundEnabled(settings.uiSound);
  }, [settings.theme, settings.font, settings.textScale, settings.uiSound]);

  useEffect(() => {
    const onHashChange = () => setActiveTab(readTabFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTab = useCallback((tab: NavTab) => {
    setActiveTab(tab);
    if (window.location.hash !== `#/${tab}`) {
      window.location.hash = `#/${tab}`;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openGlossary = useCallback(
    (term?: string) => {
      setGlossaryQuery(term || '');
      navigateTab('glossary');
    },
    [navigateTab]
  );

  const loadAirData = useCallback(async () => {
    setAirLoading(true);
    try {
      const res = await fetchAir4ThaiStations();
      setStations(res.stations);
      setAirSource(res.source);
      setAirError(res.hadNetworkError && res.source !== 'live' && res.source !== 'github-json');
    } catch {
      setAirError(true);
    } finally {
      setAirLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAirData();
    fetchThailandHotspots()
      .then((res) => setHotspots(res.hotspots))
      .catch(() => {});
  }, [loadAirData]);

  const selectedStation = useMemo(() => {
    if (settings.preferredStationId) {
      const match = stations.find((s) => s.stationId === settings.preferredStationId);
      if (match) return match;
    }
    return stations[0] || FALLBACK_STATIONS[0];
  }, [stations, settings.preferredStationId]);

  const effectiveCenter = useMemo(
    () =>
      settings.userLocation
        ? { lat: settings.userLocation.lat, lng: settings.userLocation.lng }
        : { lat: selectedStation.lat, lng: selectedStation.lng },
    [settings.userLocation, selectedStation.lat, selectedStation.lng]
  );

  useEffect(() => {
    let active = true;
    if (!isOnline) return;
    fetchLiveWind(effectiveCenter.lat, effectiveCenter.lng).then((w) => {
      if (active && w) setLiveWind(w);
    });
    return () => {
      active = false;
    };
  }, [effectiveCenter.lat, effectiveCenter.lng, isOnline]);

  const currentAirSnapshot = useMemo(
    () => toAirSnapshot(selectedStation, airSource, liveWind),
    [selectedStation, airSource, liveWind]
  );

  useEffect(() => {
    if (!settings.alertsEnabled || currentAirSnapshot.pm25 === null) return;
    void maybeTriggerPm25Alert({
      pm25: currentAirSnapshot.pm25,
      stationId: selectedStation.stationId,
      stationName:
        settings.lang === 'th' ? selectedStation.nameTh : selectedStation.nameEn,
      healthGroup: settings.healthGroup,
      lang: settings.lang,
      enabled: settings.alertsEnabled,
      onInAppFallback: (msg) => addToast(msg, 'info'),
    });
  }, [
    settings.alertsEnabled,
    settings.healthGroup,
    settings.lang,
    currentAirSnapshot.pm25,
    selectedStation.stationId,
    selectedStation.nameTh,
    selectedStation.nameEn,
    addToast,
  ]);

  const handleDetectUserLocation = useCallback(async () => {
    setLocatingUser(true);
    try {
      const raw = await getCurrentCoords();
      const nearest = findNearestStation(stations, raw.lat, raw.lng);
      const blurred = blurCoordinates(raw.lat, raw.lng, settings.blurRadiusM, 'home-area');
      const stationLabel =
        settings.lang === 'th'
          ? nearest.areaTh || nearest.nameTh
          : nearest.areaEn || nearest.nameEn;

      onUpdateSettings({
        preferredStationId: nearest.stationId,
        userLocation: {
          lat: blurred.lat,
          lng: blurred.lng,
          label: stationLabel,
          source: 'gps',
          updatedAt: new Date().toISOString(),
        },
      });
      addToast(
        settings.lang === 'th'
          ? `ระบุตำแหน่งเรียบร้อย · ใช้สถานีใกล้ตัว (${nearest.nameTh})`
          : `Location set · Nearest station: ${nearest.nameEn}`
      );
    } catch {
      addToast(
        settings.lang === 'th'
          ? 'เข้าถึง GPS ไม่ได้ — เลือกพื้นที่บนแผนที่หรือเลือกสถานีเองได้'
          : 'GPS unavailable — pick your area on the map or choose a station',
        'error'
      );
    } finally {
      setLocatingUser(false);
    }
  }, [stations, settings.blurRadiusM, settings.lang, onUpdateSettings, addToast]);

  const handlePickedHomeLocation = useCallback(
    (coords: { lat: number; lng: number }) => {
      const nearest = findNearestStation(stations, coords.lat, coords.lng);
      const blurred = blurCoordinates(coords.lat, coords.lng, settings.blurRadiusM, 'manual-home');
      onUpdateSettings({
        preferredStationId: nearest.stationId,
        userLocation: {
          lat: blurred.lat,
          lng: blurred.lng,
          label: `${formatBlurredCoords(blurred.lat, blurred.lng)} (${
            settings.lang === 'th' ? nearest.areaTh : nearest.areaEn
          })`,
          source: 'manual',
          updatedAt: new Date().toISOString(),
        },
      });
      setMapPickTarget('none');
      navigateTab('home');
      addToast(
        settings.lang === 'th'
          ? `ตั้งค่าพื้นที่เรียบร้อย · เชื่อมสถานี ${nearest.nameTh}`
          : `Area updated · Linked to ${nearest.nameEn}`
      );
    },
    [stations, settings.blurRadiusM, settings.lang, onUpdateSettings, navigateTab, addToast]
  );

  const handleResetComplete = useCallback(() => {
    const clean: AppSettings = {
      ...DEFAULT_SETTINGS,
      theme: settings.theme,
      lang: settings.lang,
      onboardingDone: false,
      consent: null,
    };
    saveSettings(clean);
    onReplaceSettings(clean);
    setUnlocked(true);
    setLiveWind(null);
    setPickedCoords(null);
  }, [settings.theme, settings.lang, onReplaceSettings]);

  const handleChangeTheme = useCallback(
    (next: ThemeMode) => {
      onUpdateSettings({ theme: next });
    },
    [onUpdateSettings]
  );

  const openNewLog = useCallback((symptomKey?: string) => {
    setEditingIncident(null);
    setPickedCoords(null);
    setPreselectedSymptom(symptomKey || null);
    setLogModalOpen(true);
  }, []);

  if (settings.pinHash && !unlocked) {
    return (
      <Suspense fallback={<div className="min-h-dvh bg-canvas" />}>
        <PinLockScreen expectedHash={settings.pinHash} onUnlocked={() => setUnlocked(true)} />
      </Suspense>
    );
  }

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setMapPickTarget('none');
          navigateTab(tab);
        }}
        onOpenLog={() => openNewLog()}
        onOpenQuickCapture={() => setQuickModalOpen(true)}
        onOpenSettings={() => setSettingsOpen((prev) => !prev)}
        settingsOpen={settingsOpen}
        theme={settings.theme}
        onChangeTheme={handleChangeTheme}
        lang={settings.lang}
        onChangeLang={(lang) => onUpdateSettings({ lang })}
        demoMode={settings.demoMode}
        onDismissDemo={() => onUpdateSettings({ demoMode: false })}
        totalLogs={displayLogs.length}
        draftCount={draftCount}
        isOnline={isOnline}
        hasPinLock={Boolean(settings.pinHash)}
        onLockNow={() => setUnlocked(false)}
        privacyVeil={settings.privacyVeil}
        onTogglePrivacyVeil={() => onUpdateSettings({ privacyVeil: !settings.privacyVeil })}
      >
        {activeTab === 'home' && (
          <DashboardView
            logs={displayLogs}
            stations={stations}
            selectedStation={selectedStation}
            airSnapshot={currentAirSnapshot}
            airLoading={airLoading}
            airError={airError}
            blurRadiusM={settings.blurRadiusM}
            theme={settings.theme}
            userLocation={settings.userLocation}
            healthGroup={settings.healthGroup}
            onChangeHealthGroup={(healthGroup) => onUpdateSettings({ healthGroup })}
            hotspots={hotspots}
            privacyVeil={settings.privacyVeil}
            locatingUser={locatingUser}
            onDetectLocation={() => void handleDetectUserLocation()}
            onPickLocationOnMap={() => {
              setMapPickTarget('homeLocation');
              navigateTab('map');
            }}
            onOpenSettings={() => setSettingsOpen(true)}
            onRefreshAir={() => void loadAirData()}
            onSelectStationId={(id) => onUpdateSettings({ preferredStationId: id })}
            onNavigate={navigateTab}
            onOpenLog={() => openNewLog()}
            onOpenQuickCapture={() => setQuickModalOpen(true)}
            onInspectIncident={(rec) => setInspectingIncident(rec)}
            onEditIncident={(rec) => {
              setEditingIncident(rec);
              setLogModalOpen(true);
            }}
          />
        )}

        {activeTab !== 'home' && (
          <Suspense fallback={<TabLoadingFallback lang={settings.lang} />}>
            {activeTab === 'timeline' && (
              <TimelineView
                logs={displayLogs}
                initialCategories={timelineInitCats}
                privacyVeil={settings.privacyVeil}
                onOpenLog={() => openNewLog()}
                onInspect={(rec) => setInspectingIncident(rec)}
                onEdit={(rec) => {
                  setEditingIncident(rec);
                  setLogModalOpen(true);
                }}
                onGoToReport={() => navigateTab('report')}
                onOpenGlossary={openGlossary}
              />
            )}

            {activeTab === 'map' && (
              <PrivacyMapView
                logs={displayLogs}
                realLogs={realOnlyLogs}
                communityPoints={communityPoints}
                hotspots={hotspots}
                stations={stations}
                station={selectedStation}
                userLocation={settings.userLocation}
                blurRadiusM={settings.blurRadiusM}
                theme={settings.theme}
                pickMode={mapPickTarget !== 'none'}
                pickModeLabel={
                  mapPickTarget === 'homeLocation'
                    ? settings.lang === 'th'
                      ? 'แตะพื้นที่ของคุณบนแผนที่เพื่อใช้เป็นตำแหน่งหลัก (จะเบลอพิกัดอัตโนมัติ)'
                      : 'Tap your general area on the map to set as your location (auto-blurred)'
                    : undefined
                }
                onPickedPoint={(coords) => {
                  if (mapPickTarget === 'homeLocation') {
                    handlePickedHomeLocation(coords);
                  } else {
                    setPickedCoords(coords);
                    setMapPickTarget('none');
                    setLogModalOpen(true);
                  }
                }}
                onCancelPick={() => {
                  const wasLog = mapPickTarget === 'log';
                  setMapPickTarget('none');
                  if (wasLog) setLogModalOpen(true);
                }}
                onInspectIncident={(rec) => setInspectingIncident(rec)}
                onOpenTimelineCategory={(cats) => {
                  setTimelineInitCats(cats);
                  navigateTab('timeline');
                }}
                onToast={addToast}
              />
            )}

            {activeTab === 'symptoms' && (
              <SymptomsGuideView onOpenLogWithSymptom={(sym) => openNewLog(sym)} />
            )}

            {activeTab === 'report' && (
              <ReportView
                realLogs={realOnlyLogs}
                communityPoints={communityPoints}
                airSnapshot={currentAirSnapshot}
                blurRadiusM={settings.blurRadiusM}
                onOpenLog={() => openNewLog()}
                onOpenGlossary={openGlossary}
                onOpenLegal={() => navigateTab('legal')}
                onToast={(msg) => addToast(msg)}
              />
            )}

            {activeTab === 'agencies' && (
              <AgenciesView logs={displayLogs} onToast={(msg) => addToast(msg)} />
            )}

            {activeTab === 'glossary' && <GlossaryView initialQuery={glossaryQuery} />}

            {activeTab === 'legal' && <LegalReferenceView />}

            {activeTab === 'download' && <DownloadView onToast={(msg) => addToast(msg)} />}
          </Suspense>
        )}
      </AppShell>

      {consentReviewOpen && (
        <LegalConsentGate
          open={consentReviewOpen}
          reviewMode
          existingConsent={settings.consent}
          onAccept={(consent) => {
            onUpdateSettings({ consent });
            setConsentReviewOpen(false);
          }}
          onCloseReview={() => setConsentReviewOpen(false)}
          onChangeLang={(lang) => onUpdateSettings({ lang })}
        />
      )}

      <OnboardingModal
        open={!settings.onboardingDone && mapPickTarget === 'none'}
        userLocation={settings.userLocation}
        selectedStation={selectedStation}
        locatingUser={locatingUser}
        healthGroup={settings.healthGroup}
        alertsEnabled={settings.alertsEnabled}
        onDetectLocation={() => void handleDetectUserLocation()}
        onPickLocationOnMap={() => {
          setMapPickTarget('homeLocation');
          navigateTab('map');
        }}
        onChangeHealthGroup={(healthGroup) => onUpdateSettings({ healthGroup })}
        onChangeAlertsEnabled={(alertsEnabled) => onUpdateSettings({ alertsEnabled })}
        onComplete={() => onUpdateSettings({ onboardingDone: true })}
        onToast={addToast}
      />

      {logModalOpen && (
        <Suspense fallback={null}>
          <LogIncidentModal
            open={logModalOpen}
            onClose={() => {
              setLogModalOpen(false);
              setEditingIncident(null);
              setPreselectedSymptom(null);
            }}
            editingIncident={editingIncident}
            preselectedSymptom={preselectedSymptom}
            blurRadiusM={settings.blurRadiusM}
            defaultWatermark={settings.watermarkEnabled}
            currentAirSnapshot={currentAirSnapshot}
            defaultCenter={effectiveCenter}
            pickedCoords={pickedCoords}
            onRequestMapPick={() => {
              setLogModalOpen(false);
              setMapPickTarget('log');
              navigateTab('map');
            }}
            onSaved={(_rec, isEdit) => {
              addToast(
                settings.lang === 'th'
                  ? isEdit
                    ? 'บันทึกการแก้ไขแล้ว'
                    : 'บันทึกหลักฐานไว้ในเครื่องเรียบร้อยแล้ว'
                  : isEdit
                    ? 'Changes saved'
                    : 'Incident saved locally'
              );
            }}
          />
        </Suspense>
      )}

      {quickModalOpen && (
        <Suspense fallback={null}>
          <QuickCaptureModal
            open={quickModalOpen}
            onClose={() => setQuickModalOpen(false)}
            blurRadiusM={settings.blurRadiusM}
            currentAirSnapshot={currentAirSnapshot}
            defaultCenter={effectiveCenter}
            onSaved={() => {
              addToast(
                settings.lang === 'th'
                  ? 'เก็บฉบับร่างไว้ในเครื่องแล้ว ค่อยกลับมาเติมข้อมูลเพิ่มได้'
                  : 'Draft saved locally — complete details anytime'
              );
            }}
          />
        </Suspense>
      )}

      {inspectingIncident && (
        <Suspense fallback={null}>
          <IncidentDetailModal
            incident={inspectingIncident}
            onClose={() => setInspectingIncident(null)}
            onEdit={(rec) => {
              setEditingIncident(rec);
              setLogModalOpen(true);
            }}
            onDeleted={() => {
              addToast(
                settings.lang === 'th' ? 'ลบรายการเรียบร้อยแล้ว' : 'Record deleted',
                'info'
              );
            }}
            onToast={(msg) => addToast(msg)}
          />
        </Suspense>
      )}

      {settingsOpen && (
        <Suspense fallback={null}>
          <SettingsModal
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            settings={settings}
            onUpdateSettings={onUpdateSettings}
            onChangeTheme={handleChangeTheme}
            locatingUser={locatingUser}
            onDetectLocation={() => void handleDetectUserLocation()}
            onPickLocationOnMap={() => {
              setSettingsOpen(false);
              setMapPickTarget('homeLocation');
              navigateTab('map');
            }}
            onReplayOnboarding={() => {
              setSettingsOpen(false);
              onUpdateSettings({ onboardingDone: false });
            }}
            onReviewConsent={() => {
              setSettingsOpen(false);
              setConsentReviewOpen(true);
            }}
            onOpenGlossary={() => {
              setSettingsOpen(false);
              openGlossary();
            }}
            onOpenLegal={() => {
              setSettingsOpen(false);
              navigateTab('legal');
            }}
            onResetComplete={handleResetComplete}
            onToast={addToast}
          />
        </Suspense>
      )}

      <ToastStack items={toasts} />
    </>
  );
}
