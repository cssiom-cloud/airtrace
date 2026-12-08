import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CURRENT_CONSENT_VERSION,
  type AirStation,
  type AppSettings,
  type FireHotspot,
  type IncidentRecord,
  type NavTab,
  type PollutionCategory,
  type ThemeMode,
  type WindData,
} from './types/incident';
import { DEFAULT_SETTINGS, db, loadSettings, saveSettings } from './db/database';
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
import { I18nProvider } from './i18n';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { AppShell } from './components/layout/AppShell';
import { ToastStack, type ToastItem } from './components/ui/Toast';
import { DashboardView } from './features/dashboard/DashboardView';
import { TimelineView } from './features/timeline/TimelineView';
import { IncidentDetailModal } from './features/timeline/IncidentDetailModal';
import { PrivacyMapView } from './features/map/PrivacyMapView';
import { SymptomsGuideView } from './features/symptoms/SymptomsGuideView';
import { ReportView } from './features/report/ReportView';
import { AgenciesView } from './features/agencies/AgenciesView';
import { GlossaryView } from './features/glossary/GlossaryView';
import { LegalReferenceView } from './features/legal/LegalReferenceView';
import { DownloadView } from './features/download/DownloadView';
import { LogIncidentModal } from './features/logger/LogIncidentModal';
import { QuickCaptureModal } from './features/logger/QuickCaptureModal';
import { SettingsModal } from './features/settings/SettingsModal';
import { PinLockScreen } from './features/settings/PinLockScreen';
import { OnboardingModal } from './features/onboarding/OnboardingModal';
import { LegalConsentGate } from './features/onboarding/LegalConsentGate';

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

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeTab, setActiveTab] = useState<NavTab>(() => readTabFromHash());
  const [unlocked, setUnlocked] = useState<boolean>(() => !loadSettings().pinHash);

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
  const communityPoints =
    useLiveQuery(() => db.communityPoints.toArray(), []) || [];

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

  const needsConsent =
    !settings.consent || settings.consent.consentVersion !== CURRENT_CONSENT_VERSION;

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

  // แจ้งเตือนเมื่อค่า PM2.5 เกินเกณฑ์ของกลุ่มสุขภาพที่ผู้ใช้ตั้งไว้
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

      updateSettings({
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
  }, [stations, settings.blurRadiusM, settings.lang, updateSettings, addToast]);

  const handlePickedHomeLocation = useCallback(
    (coords: { lat: number; lng: number }) => {
      const nearest = findNearestStation(stations, coords.lat, coords.lng);
      const blurred = blurCoordinates(coords.lat, coords.lng, settings.blurRadiusM, 'manual-home');
      updateSettings({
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
    [stations, settings.blurRadiusM, settings.lang, updateSettings, navigateTab, addToast]
  );

  const handleResetComplete = useCallback(() => {
    const clean = {
      ...DEFAULT_SETTINGS,
      theme: settings.theme,
      lang: settings.lang,
      onboardingDone: false,
      consent: null,
    };
    setSettings(clean);
    saveSettings(clean);
    setUnlocked(true);
    setLiveWind(null);
    setPickedCoords(null);
  }, [settings.theme, settings.lang]);

  const handleChangeTheme = useCallback(
    (next: ThemeMode) => {
      updateSettings({ theme: next });
    },
    [updateSettings]
  );

  const openNewLog = useCallback((symptomKey?: string) => {
    setEditingIncident(null);
    setPickedCoords(null);
    setPreselectedSymptom(symptomKey || null);
    setLogModalOpen(true);
  }, []);

  if (settings.pinHash && !unlocked) {
    return (
      <I18nProvider lang={settings.lang}>
        <PinLockScreen expectedHash={settings.pinHash} onUnlocked={() => setUnlocked(true)} />
      </I18nProvider>
    );
  }

  return (
    <I18nProvider lang={settings.lang}>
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
        onChangeLang={(lang) => updateSettings({ lang })}
        demoMode={settings.demoMode}
        onDismissDemo={() => updateSettings({ demoMode: false })}
        totalLogs={displayLogs.length}
        draftCount={draftCount}
        isOnline={isOnline}
        hasPinLock={Boolean(settings.pinHash)}
        onLockNow={() => setUnlocked(false)}
        privacyVeil={settings.privacyVeil}
        onTogglePrivacyVeil={() => updateSettings({ privacyVeil: !settings.privacyVeil })}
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
            onChangeHealthGroup={(healthGroup) => updateSettings({ healthGroup })}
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
            onSelectStationId={(id) => updateSettings({ preferredStationId: id })}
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
      </AppShell>

      <LegalConsentGate
        open={needsConsent || consentReviewOpen}
        reviewMode={!needsConsent && consentReviewOpen}
        existingConsent={settings.consent}
        onAccept={(consent) => {
          updateSettings({ consent });
          setConsentReviewOpen(false);
          addToast(
            settings.lang === 'th'
              ? 'บันทึกการยอมรับเงื่อนไขไว้ในเครื่องเรียบร้อยแล้ว'
              : 'Legal consent recorded locally on this device'
          );
        }}
        onCloseReview={() => setConsentReviewOpen(false)}
        onChangeLang={(lang) => updateSettings({ lang })}
      />

      <OnboardingModal
        open={!needsConsent && !settings.onboardingDone && mapPickTarget === 'none'}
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
        onChangeHealthGroup={(healthGroup) => updateSettings({ healthGroup })}
        onChangeAlertsEnabled={(alertsEnabled) => updateSettings({ alertsEnabled })}
        onComplete={() => updateSettings({ onboardingDone: true })}
        onToast={addToast}
      />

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

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={updateSettings}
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
          updateSettings({ onboardingDone: false });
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

      <ToastStack items={toasts} />
    </I18nProvider>
  );
}
