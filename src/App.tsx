import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type {
  AirStation,
  AppSettings,
  IncidentRecord,
  NavTab,
  PollutionCategory,
  ThemeMode,
  WindData,
} from './types/incident';
import { db, loadSettings, saveSettings } from './db/database';
import { createDemoIncidents, FALLBACK_STATIONS } from './db/demoData';
import { fetchAir4ThaiStations, fetchLiveWind, toAirSnapshot } from './lib/air4thai';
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
import { DownloadView } from './features/download/DownloadView';
import { LogIncidentModal } from './features/logger/LogIncidentModal';
import { QuickCaptureModal } from './features/logger/QuickCaptureModal';
import { SettingsModal } from './features/settings/SettingsModal';
import { PinLockScreen } from './features/settings/PinLockScreen';

const VALID_TABS: NavTab[] = [
  'home',
  'timeline',
  'map',
  'symptoms',
  'agencies',
  'report',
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
  const [airSource, setAirSource] = useState<'live' | 'github-json' | 'cache' | 'fallback'>(
    'fallback'
  );
  const [airLoading, setAirLoading] = useState<boolean>(true);
  const [airError, setAirError] = useState<boolean>(false);
  const [liveWind, setLiveWind] = useState<WindData | null>(null);

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingIncident, setEditingIncident] = useState<IncidentRecord | null>(null);
  const [preselectedSymptom, setPreselectedSymptom] = useState<string | null>(null);
  const [inspectingIncident, setInspectingIncident] = useState<IncidentRecord | null>(null);
  const [timelineInitCats, setTimelineInitCats] = useState<PollutionCategory[]>([]);

  const [mapPickMode, setMapPickMode] = useState(false);
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const isOnline = useOnlineStatus();

  const demoIncidents = useMemo(() => createDemoIncidents(settings.lang), [settings.lang]);
  const realIncidents =
    useLiveQuery(() => db.incidents.orderBy('createdAt').reverse().toArray(), []) || [];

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
    }, 3200);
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
    setSoundEnabled(settings.uiSound);
  }, [settings.theme, settings.font, settings.uiSound]);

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
  }, [loadAirData]);

  const selectedStation = useMemo(() => {
    if (settings.preferredStationId) {
      const match = stations.find((s) => s.stationId === settings.preferredStationId);
      if (match) return match;
    }
    return stations[0] || FALLBACK_STATIONS[0];
  }, [stations, settings.preferredStationId]);

  useEffect(() => {
    let active = true;
    if (!isOnline) return;
    fetchLiveWind(selectedStation.lat, selectedStation.lng).then((w) => {
      if (active && w) setLiveWind(w);
    });
    return () => {
      active = false;
    };
  }, [selectedStation.lat, selectedStation.lng, isOnline]);

  const currentAirSnapshot = useMemo(
    () => toAirSnapshot(selectedStation, airSource, liveWind),
    [selectedStation, airSource, liveWind]
  );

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
          setMapPickMode(false);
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
            onEnableDemo={() => updateSettings({ demoMode: true })}
          />
        )}

        {activeTab === 'timeline' && (
          <TimelineView
            logs={displayLogs}
            initialCategories={timelineInitCats}
            onOpenLog={() => openNewLog()}
            onInspect={(rec) => setInspectingIncident(rec)}
            onEdit={(rec) => {
              setEditingIncident(rec);
              setLogModalOpen(true);
            }}
            onGoToReport={() => navigateTab('report')}
          />
        )}

        {activeTab === 'map' && (
          <PrivacyMapView
            logs={displayLogs}
            stations={stations}
            station={selectedStation}
            blurRadiusM={settings.blurRadiusM}
            theme={settings.theme}
            pickMode={mapPickMode}
            onPickedPoint={(coords) => {
              setPickedCoords(coords);
              setMapPickMode(false);
              setLogModalOpen(true);
            }}
            onCancelPick={() => {
              setMapPickMode(false);
              setLogModalOpen(true);
            }}
            onInspectIncident={(rec) => setInspectingIncident(rec)}
            onOpenTimelineCategory={(cats) => {
              setTimelineInitCats(cats);
              navigateTab('timeline');
            }}
          />
        )}

        {activeTab === 'symptoms' && (
          <SymptomsGuideView onOpenLogWithSymptom={(sym) => openNewLog(sym)} />
        )}

        {activeTab === 'report' && (
          <ReportView
            realLogs={realOnlyLogs}
            airSnapshot={currentAirSnapshot}
            blurRadiusM={settings.blurRadiusM}
            onOpenLog={() => openNewLog()}
            onToast={(msg) => addToast(msg)}
          />
        )}

        {activeTab === 'agencies' && (
          <AgenciesView logs={displayLogs} onToast={(msg) => addToast(msg)} />
        )}

        {activeTab === 'download' && <DownloadView onToast={(msg) => addToast(msg)} />}
      </AppShell>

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
        currentAirSnapshot={currentAirSnapshot}
        defaultCenter={{ lat: selectedStation.lat, lng: selectedStation.lng }}
        pickedCoords={pickedCoords}
        onRequestMapPick={() => {
          setLogModalOpen(false);
          setMapPickMode(true);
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
        defaultCenter={{ lat: selectedStation.lat, lng: selectedStation.lng }}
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
        onToast={addToast}
      />

      <ToastStack items={toasts} />
    </I18nProvider>
  );
}
