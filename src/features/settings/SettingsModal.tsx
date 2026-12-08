import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Upload,
  Lock,
  Trash2,
  X,
  Type,
  Crosshair,
  MapPin,
  HeartPulse,
  Bell,
  Stamp,
  RotateCcw,
  BookOpen,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import type {
  AppSettings,
  BlurRadiusM,
  HealthGroup,
  TextScale,
  ThaiFontId,
  ThemeMode,
} from '../../types/incident';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ThemeToggleButton } from '../../components/ui/ThemeToggleButton';
import { AnimatedCheck } from '../../components/ui/AnimatedCheck';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { THAI_FONT_OPTIONS, applyThaiFontDom } from '../../lib/fonts';
import { HEALTH_PROFILES } from '../../lib/healthProfile';
import { clearAllLocalData, exportLocalBackup, importLocalBackup } from '../../lib/backup';
import { hashPinCode } from '../../lib/media';
import { clearAlertCooldown } from '../../lib/alerts';
import { requestAlertNotificationPermission } from '../../platform';
import { playSuccessSound, playTapSound, playToggleSound, setSoundEnabled } from '../../lib/sound';
import { formatDateShort, formatTimeShort } from '../../lib/format';
import { useI18n } from '../../i18n';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onChangeTheme: (next: ThemeMode) => void;
  locatingUser: boolean;
  onDetectLocation: () => void;
  onPickLocationOnMap: () => void;
  onReplayOnboarding: () => void;
  onReviewConsent: () => void;
  onOpenGlossary: () => void;
  onOpenLegal: () => void;
  onResetComplete: () => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const BLUR_OPTIONS: BlurRadiusM[] = [300, 400, 500];
const TEXT_SCALES: TextScale[] = ['compact', 'normal', 'large'];

// หน้าตั้งค่าแบบลอย (Floating Panel) เปลี่ยนธีมและฟอนต์แล้วเห็นหน้าเว็บจริงด้านหลังเปลี่ยนทันที
export function SettingsModal({
  open,
  onClose,
  settings,
  onUpdateSettings,
  onChangeTheme,
  locatingUser,
  onDetectLocation,
  onPickLocationOnMap,
  onReplayOnboarding,
  onReviewConsent,
  onOpenGlossary,
  onOpenLegal,
  onResetComplete,
  onToast,
}: SettingsModalProps) {
  const { t, lang } = useI18n();
  const importRef = useRef<HTMLInputElement>(null);

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [pinStep, setPinStep] = useState<'idle' | 'first' | 'confirm'>('idle');
  const [pinFirst, setPinFirst] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) {
    return (
      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={() => void clearAllLocalData().then(() => setConfirmClearOpen(false))}
        title={t('settingsClearTitle')}
        description={t('settingsClearConfirm1')}
        confirmLabel={t('settingsClearBtn')}
        requireTypedWord={t('settingsClearWord')}
        typedPrompt={t('settingsClearConfirm2')}
      />
    );
  }

  const blurIdx = BLUR_OPTIONS.indexOf(settings.blurRadiusM);
  const textScaleIdx = TEXT_SCALES.indexOf(settings.textScale);

  const healthGroupOptions: { value: HealthGroup; label: string; sublabel: string }[] = (
    ['general', 'sensitive', 'respiratory'] as HealthGroup[]
  ).map((gid) => ({
    value: gid,
    label: lang === 'th' ? HEALTH_PROFILES[gid].labelTh : HEALTH_PROFILES[gid].labelEn,
    sublabel: lang === 'th' ? HEALTH_PROFILES[gid].descTh : HEALTH_PROFILES[gid].descEn,
  }));

  const handleToggleAlerts = async () => {
    const next = !settings.alertsEnabled;
    playToggleSound(next);
    if (next) {
      const granted = await requestAlertNotificationPermission();
      clearAlertCooldown();
      onUpdateSettings({ alertsEnabled: true });
      onToast(
        granted
          ? lang === 'th'
            ? 'เปิดการแจ้งเตือนเมื่อค่าฝุ่นเกินเกณฑ์กลุ่มคุณแล้ว'
            : 'PM2.5 threshold notifications enabled'
          : lang === 'th'
            ? 'เปิดเตือนภายในแอปแล้ว (หากต้องการแจ้งเตือนระดับระบบ ให้อนุญาตในตั้งค่าอุปกรณ์)'
            : 'In-app alerts enabled (grant notification permission for system alerts)',
        'info'
      );
    } else {
      onUpdateSettings({ alertsEnabled: false });
    }
  };

  const handleSelectFont = (font: ThaiFontId) => {
    playTapSound();
    applyThaiFontDom(font);
    onUpdateSettings({ font });
  };

  const handleToggleSound = () => {
    const next = !settings.uiSound;
    setSoundEnabled(next);
    onUpdateSettings({ uiSound: next });
    if (next) playToggleSound(true);
  };

  const handleExport = async () => {
    playTapSound();
    await exportLocalBackup();
    onToast(lang === 'th' ? 'ดาวน์โหลดไฟล์สำรองข้อมูลเรียบร้อยแล้ว' : 'Backup file downloaded');
  };

  const handleImport = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      const res = await importLocalBackup(file);
      playSuccessSound();
      onToast(
        lang === 'th'
          ? `กู้คืนข้อมูลแล้ว ${res.incidents} รายการ และรูปภาพ ${res.photos} รูป`
          : `Restored ${res.incidents} records and ${res.photos} photos`
      );
    } catch {
      onToast(
        lang === 'th' ? 'ไฟล์สำรองไม่ถูกต้องหรือไม่ใช่ไฟล์จาก AIRTRACE' : 'Invalid AIRTRACE backup file',
        'error'
      );
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  };

  const handleClearAll = async () => {
    await clearAllLocalData();
    onResetComplete();
    setConfirmClearOpen(false);
    onToast(
      lang === 'th'
        ? 'ล้างข้อมูลและรีเซ็ตค่าทั้งหมดเรียบร้อยแล้ว พร้อมเทสใหม่'
        : 'All local data and settings cleared for fresh testing',
      'info'
    );
    onClose();
  };

  const handlePinSubmit = async () => {
    if (!/^\d{4}$/.test(pinInput)) return;
    if (pinStep === 'first') {
      setPinFirst(pinInput);
      setPinInput('');
      setPinError('');
      setPinStep('confirm');
      return;
    }
    if (pinStep === 'confirm') {
      if (pinInput !== pinFirst) {
        setPinError(t('pinSetupMismatch'));
        setPinInput('');
        setPinFirst('');
        setPinStep('first');
        return;
      }
      const hashed = await hashPinCode(pinInput);
      onUpdateSettings({ pinHash: hashed });
      playSuccessSound();
      setPinStep('idle');
      setPinInput('');
      setPinFirst('');
      setPinError('');
      onToast(lang === 'th' ? 'ตั้งรหัสล็อกแอป 4 หลักแล้ว' : '4-digit app lock enabled');
    }
  };

  return (
    <>
      {/* ฉากหลังโปร่งเบาๆ เพื่อให้กดด้านนอกปิดได้ และยังมองเห็นธีม/ฟอนต์ด้านหลังเปลี่ยนสดๆ */}
      <div
        className="no-print fixed inset-0 z-40 bg-ink/15"
        aria-hidden="true"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="false"
        aria-label={t('settingsTitle')}
        className="no-print popover-enter floating-panel fixed top-[66px] right-4 lg:right-6 z-50 w-[calc(100vw-32px)] max-w-[404px] max-h-[calc(100dvh-156px)] rounded-[20px] border border-subtle flex flex-col overflow-hidden"
      >
        <header className="px-4 py-3.5 border-b border-subtle flex items-center justify-between gap-2 shrink-0">
          <h2 className="text-[15px] font-bold text-ink">{t('settingsTitle')}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-9 h-9 rounded-full bg-muted/80 hover:bg-muted text-ink flex items-center justify-center active:scale-95"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          {/* 0. Location Setup (GPS หรือเลือกจุดบนแผนที่เอง) */}
          <div className="flex flex-col gap-2 pb-3 border-b border-subtle">
            <div>
              <div className="text-[14px] font-semibold text-ink">
                {lang === 'th' ? 'ตำแหน่งพื้นที่ใช้งาน' : 'Your Area Location'}
              </div>
              <div className="text-[12px] text-ink-secondary">
                {settings.userLocation
                  ? settings.userLocation.label
                  : lang === 'th'
                    ? 'ยังไม่ได้ระบุตำแหน่ง (เก็บเฉพาะพิกัดเบลอเพื่อความปลอดภัย)'
                    : 'Not set yet (stored blurred only for privacy)'}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={locatingUser}
                onClick={() => {
                  playTapSound();
                  onDetectLocation();
                }}
                className="flex-1 min-h-[40px] px-3 py-1.5 rounded-[8px] bg-accent text-on-accent hover:bg-accent-hover disabled:opacity-60 text-[12px] font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Crosshair className={`w-3.5 h-3.5 ${locatingUser ? 'animate-spin' : ''}`} strokeWidth={2} />
                <span>{locatingUser ? t('logGpsLoading') : lang === 'th' ? 'ดึง GPS ปัจจุบัน' : 'Use GPS'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onPickLocationOnMap();
                }}
                className="flex-1 min-h-[40px] px-3 py-1.5 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[12px] font-semibold text-ink inline-flex items-center justify-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5 text-on-accent-soft" strokeWidth={2} />
                <span>{lang === 'th' ? 'เลือกบนแผนที่' : 'Pick on map'}</span>
              </button>
              {settings.userLocation && (
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onUpdateSettings({ userLocation: null });
                  }}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-[8px] bg-muted text-ink-secondary hover:text-ink text-[12px] font-semibold"
                >
                  {lang === 'th' ? 'ล้าง' : 'Clear'}
                </button>
              )}
            </div>
          </div>

          {/* 1. Theme with Circular Reveal */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[14px] font-semibold text-ink">{t('settingsThemeTitle')}</div>
              <div className="text-[12px] text-ink-secondary">{t('settingsThemeDesc')}</div>
            </div>
            <ThemeToggleButton
              theme={settings.theme}
              onChangeTheme={onChangeTheme}
              showLabel
            />
          </div>

          {/* 2. Thai Font Picker (5 ฟอนต์ไทย กดเปลี่ยนเห็นผลทันที) */}
          <div className="flex flex-col gap-2 pt-3 border-t border-subtle">
            <div className="flex items-center gap-1.5">
              <Type className="w-4 h-4 text-on-accent-soft" strokeWidth={2} />
              <div>
                <div className="text-[14px] font-semibold text-ink">{t('settingsFontTitle')}</div>
                <div className="text-[12px] text-ink-secondary">{t('settingsFontDesc')}</div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              {THAI_FONT_OPTIONS.map((font) => {
                const active = settings.font === font.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleSelectFont(font.id)}
                    style={{ fontFamily: font.cssFamily }}
                    className={`w-full px-3 py-2 rounded-[10px] border text-left flex items-center justify-between gap-2 transition-colors duration-100 active:scale-[0.99] ${
                      active
                        ? 'bg-accent-soft border-accent/45 text-on-accent-soft'
                        : 'bg-canvas/70 border-subtle text-ink hover:bg-muted'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold leading-[1.4]">
                        {lang === 'th' ? font.nameTh : font.nameEn}
                      </div>
                      <div className="text-[11px] text-ink-secondary leading-[1.45] truncate">
                        {lang === 'th' ? font.descTh : font.descEn}
                      </div>
                    </div>
                    <AnimatedCheck checked={active} size="sm" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2.5. Normal Text Size (3 levels — compact / normal / large) */}
          <div className="flex flex-col gap-2 pt-3 border-t border-subtle">
            <div>
              <div className="text-[14px] font-semibold text-ink">
                {lang === 'th' ? 'ขนาดตัวอักษรปกติ' : 'Text Size'}
              </div>
              <div className="text-[12px] text-ink-secondary">
                {lang === 'th'
                  ? 'ปรับให้อ่านง่ายขึ้นสำหรับผู้สูงอายุ (ตัวเลขสถิติยังแคบกระชับเท่าเดิม)'
                  : 'Adjust body readability (condensed metric numbers stay unchanged)'}
              </div>
            </div>
            <div className="relative grid grid-cols-3 p-1 rounded-[10px] bg-muted border border-subtle">
              <span
                aria-hidden="true"
                className="sliding-pill absolute top-1 bottom-1 left-1 w-[calc(33.333%-2.67px)] rounded-[6px] bg-card shadow-xs pointer-events-none"
                style={{ transform: `translateX(${Math.max(0, textScaleIdx) * 100}%)` }}
              />
              {TEXT_SCALES.map((scale) => {
                const active = settings.textScale === scale;
                const label =
                  scale === 'compact'
                    ? lang === 'th'
                      ? 'กะทัดรัด'
                      : 'Compact'
                    : scale === 'normal'
                      ? lang === 'th'
                        ? 'ปกติ'
                        : 'Normal'
                      : lang === 'th'
                        ? 'ใหญ่'
                        : 'Large';
                return (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onUpdateSettings({ textScale: scale });
                    }}
                    className={`relative z-10 min-h-[36px] text-[13px] font-semibold ${
                      active ? 'text-ink' : 'text-ink-secondary'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2.6. Health Sensitivity Group */}
          <div className="flex flex-col gap-2 pt-3 border-t border-subtle">
            <div className="flex items-center gap-1.5">
              <HeartPulse className="w-4 h-4 text-on-accent-soft" strokeWidth={2} />
              <div>
                <div className="text-[14px] font-semibold text-ink">
                  {lang === 'th' ? 'กลุ่มความเสี่ยงสุขภาพ' : 'Health Sensitivity Group'}
                </div>
                <div className="text-[12px] text-ink-secondary">
                  {lang === 'th'
                    ? 'ใช้คำนวณเกณฑ์ปลอดภัย PM2.5 บนกราฟและการแจ้งเตือน'
                    : 'Sets your personal PM2.5 threshold on charts and alerts'}
                </div>
              </div>
            </div>
            <CustomSelect
              ariaLabel={lang === 'th' ? 'กลุ่มความเสี่ยงสุขภาพ' : 'Health Sensitivity Group'}
              value={settings.healthGroup}
              options={healthGroupOptions}
              onChange={(val) => {
                clearAlertCooldown();
                onUpdateSettings({ healthGroup: val });
              }}
            />
          </div>

          {/* 2.7. Default Photo Watermark & PM2.5 Alert Toggles */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-subtle">
            <div className="flex items-start gap-2 min-w-0">
              <Stamp className="w-4 h-4 text-on-accent-soft shrink-0 mt-0.5" strokeWidth={2} />
              <div>
                <div className="text-[14px] font-semibold text-ink">
                  {lang === 'th' ? 'ประทับลายน้ำหลักฐานบนรูปเริ่มต้น' : 'Default Evidence Watermark'}
                </div>
                <div className="text-[12px] text-ink-secondary">
                  {lang === 'th'
                    ? 'พิมพ์วันเวลา พื้นที่เบลอ และค่าฝุ่นลงมุมภาพก่อนคำนวณรหัสตรวจภาพ'
                    : 'Stamp timestamp, blurred area & PM2.5 onto photos before hashing'}
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.watermarkEnabled}
              onClick={() => {
                playToggleSound(!settings.watermarkEnabled);
                onUpdateSettings({ watermarkEnabled: !settings.watermarkEnabled });
              }}
              className={`min-h-[38px] px-3 py-1.5 rounded-[8px] border text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                settings.watermarkEnabled
                  ? 'bg-accent text-on-accent border-accent'
                  : 'bg-card text-ink border-subtle hover:bg-muted'
              }`}
            >
              <AnimatedCheck checked={settings.watermarkEnabled} size="sm" />
              <span>{settings.watermarkEnabled ? t('settingsOn') : t('settingsOff')}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-subtle">
            <div className="flex items-start gap-2 min-w-0">
              <Bell className="w-4 h-4 text-on-accent-soft shrink-0 mt-0.5" strokeWidth={2} />
              <div>
                <div className="text-[14px] font-semibold text-ink">
                  {lang === 'th' ? 'แจ้งเตือนเมื่อ PM2.5 เกินเกณฑ์' : 'PM2.5 Exceedance Alerts'}
                </div>
                <div className="text-[12px] text-ink-secondary">
                  {lang === 'th'
                    ? `เตือนเมื่อเกิน ${HEALTH_PROFILES[settings.healthGroup].warnPm25} µg/m³`
                    : `Alerts above ${HEALTH_PROFILES[settings.healthGroup].warnPm25} µg/m³`}
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.alertsEnabled}
              onClick={() => void handleToggleAlerts()}
              className={`min-h-[38px] px-3 py-1.5 rounded-[8px] border text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                settings.alertsEnabled
                  ? 'bg-accent text-on-accent border-accent'
                  : 'bg-card text-ink border-subtle hover:bg-muted'
              }`}
            >
              <AnimatedCheck checked={settings.alertsEnabled} size="sm" />
              <span>{settings.alertsEnabled ? t('settingsOn') : t('settingsOff')}</span>
            </button>
          </div>

          {/* 3. Blur Radius */}
          <div className="flex flex-col gap-2 pt-3 border-t border-subtle">
            <div>
              <div className="text-[14px] font-semibold text-ink">{t('settingsBlurTitle')}</div>
              <div className="text-[12px] text-ink-secondary">{t('settingsBlurDesc')}</div>
            </div>
            <div className="relative grid grid-cols-3 p-1 rounded-[10px] bg-muted border border-subtle">
              <span
                aria-hidden="true"
                className="sliding-pill absolute top-1 bottom-1 left-1 w-[calc(33.333%-2.67px)] rounded-[6px] bg-card shadow-xs pointer-events-none"
                style={{ transform: `translateX(${Math.max(0, blurIdx) * 100}%)` }}
              />
              {BLUR_OPTIONS.map((radius) => {
                const active = settings.blurRadiusM === radius;
                return (
                  <button
                    key={radius}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onUpdateSettings({ blurRadiusM: radius });
                    }}
                    className={`relative z-10 min-h-[36px] font-mono text-[13px] font-semibold tabular-nums ${
                      active ? 'text-ink' : 'text-ink-secondary'
                    }`}
                  >
                    {radius} {t('meterUnit')}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Demo Mode */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-subtle">
            <div>
              <div className="text-[14px] font-semibold text-ink">{t('settingsDemoTitle')}</div>
              <div className="text-[12px] text-ink-secondary">{t('settingsDemoDesc')}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.demoMode}
              onClick={() => {
                playToggleSound(!settings.demoMode);
                onUpdateSettings({ demoMode: !settings.demoMode });
              }}
              className={`min-h-[38px] px-3 py-1.5 rounded-[8px] border text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                settings.demoMode
                  ? 'bg-accent text-on-accent border-accent'
                  : 'bg-card text-ink border-subtle hover:bg-muted'
              }`}
            >
              <AnimatedCheck checked={settings.demoMode} size="sm" />
              <span>{settings.demoMode ? t('settingsOn') : t('settingsOff')}</span>
            </button>
          </div>

          {/* 5. Procedural UI Sound */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-subtle">
            <div>
              <div className="text-[14px] font-semibold text-ink">{t('settingsSoundTitle')}</div>
              <div className="text-[12px] text-ink-secondary">{t('settingsSoundDesc')}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.uiSound}
              onClick={handleToggleSound}
              className={`min-h-[38px] px-3 py-1.5 rounded-[8px] border text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                settings.uiSound
                  ? 'bg-accent text-on-accent border-accent'
                  : 'bg-card text-ink border-subtle hover:bg-muted'
              }`}
            >
              <AnimatedCheck checked={settings.uiSound} size="sm" />
              <span>{settings.uiSound ? t('settingsOn') : t('settingsOff')}</span>
            </button>
          </div>

          {/* 6. PIN Lock */}
          <div className="flex flex-col gap-2 pt-3 border-t border-subtle">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[14px] font-semibold text-ink">{t('settingsPinTitle')}</div>
                <div className="text-[12px] text-ink-secondary">{t('settingsPinDesc')}</div>
              </div>
              {settings.pinHash ? (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ pinHash: null });
                    onToast(lang === 'th' ? 'ยกเลิกรหัสล็อกแอปแล้ว' : 'App lock removed', 'info');
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-[8px] bg-muted text-ink text-[13px] font-semibold shrink-0"
                >
                  {t('settingsPinRemove')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setPinStep('first');
                    setPinInput('');
                    setPinError('');
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[13px] font-semibold text-ink shrink-0"
                >
                  <Lock className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>{t('settingsPinSet')}</span>
                </button>
              )}
            </div>

            {pinStep !== 'idle' && (
              <div className="rounded-[10px] bg-canvas border border-subtle p-3 flex flex-col gap-2">
                <span className="text-[13px] font-semibold text-ink">
                  {pinStep === 'first' ? t('pinSetupTitle') : t('pinSetupConfirm')}
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="••••"
                    className="w-28 min-h-[40px] px-3 py-1 rounded-[8px] bg-card border border-subtle font-mono text-[18px] tracking-widest text-center text-ink"
                  />
                  <button
                    type="button"
                    disabled={pinInput.length !== 4}
                    onClick={() => void handlePinSubmit()}
                    className="min-h-[40px] px-3.5 py-1 rounded-[8px] bg-accent text-on-accent disabled:opacity-45 text-[13px] font-semibold"
                  >
                    {t('confirm')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPinStep('idle')}
                    className="min-h-[40px] px-3 py-1 rounded-[8px] bg-muted text-ink text-[13px] font-semibold"
                  >
                    {t('cancel')}
                  </button>
                </div>
                {pinError && <span className="text-[12px] text-danger-fg">{pinError}</span>}
              </div>
            )}
          </div>

          {/* 7. Backup & Restore */}
          <div className="flex flex-col gap-2 pt-3 border-t border-subtle">
            <div>
              <div className="text-[14px] font-semibold text-ink">{t('settingsBackupTitle')}</div>
              <div className="text-[12px] text-ink-secondary">{t('settingsBackupDesc')}</div>
            </div>
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImport(e.target.files)}
              className="hidden"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleExport()}
                className="min-h-[40px] px-3 py-1.5 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[13px] font-semibold text-ink inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4 text-on-accent-soft" strokeWidth={2} />
                <span>{t('settingsExportBtn')}</span>
              </button>
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="min-h-[40px] px-3 py-1.5 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[13px] font-semibold text-ink inline-flex items-center justify-center gap-1.5"
              >
                <Upload className="w-4 h-4 text-ink-secondary" strokeWidth={2} />
                <span>{t('settingsImportBtn')}</span>
              </button>
            </div>
          </div>

          {/* 7.5. Replay Onboarding */}
          <div className="pt-3 border-t border-subtle flex items-center justify-between gap-3">
            <div>
              <div className="text-[14px] font-semibold text-ink">
                {lang === 'th' ? 'คู่มือตั้งค่าเริ่มต้น' : 'Setup Walkthrough'}
              </div>
              <div className="text-[12px] text-ink-secondary">
                {lang === 'th'
                  ? 'เปิดขั้นตอนตั้งพื้นที่และกลุ่มสุขภาพอีกครั้ง'
                  : 'Reopen the 3-step area & health group setup'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onReplayOnboarding();
              }}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[13px] font-semibold text-ink shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
              <span>{lang === 'th' ? 'เปิดอีกครั้ง' : 'Open'}</span>
            </button>
          </div>

          {/* 7.6. Legal Consent Review + Glossary & Thai Legal Reference */}
          <div className="pt-3 border-t border-subtle flex flex-col gap-2">
            <div>
              <div className="text-[14px] font-semibold text-ink">
                {lang === 'th' ? 'เงื่อนไขความยินยอม & เอกสารอ้างอิง' : 'Legal Consent & References'}
              </div>
              <div className="text-[12px] text-ink-secondary">
                {settings.consent
                  ? lang === 'th'
                    ? `ยอมรับเงื่อนไข v${settings.consent.consentVersion} เมื่อ ${formatDateShort(settings.consent.acceptedAt, lang)} ${formatTimeShort(settings.consent.acceptedAt, lang)}`
                    : `Accepted v${settings.consent.consentVersion} on ${formatDateShort(settings.consent.acceptedAt, lang)} ${formatTimeShort(settings.consent.acceptedAt, lang)}`
                  : lang === 'th'
                    ? 'ยังไม่ได้บันทึกความยินยอม'
                    : 'Not yet accepted'}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onReviewConsent();
                }}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[12.5px] font-semibold text-ink inline-flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-on-accent-soft" strokeWidth={2} />
                  <span>{lang === 'th' ? 'ทบทวนข้อตกลงและเงื่อนไขการใช้งาน' : 'Review Legal Consent'}</span>
                </span>
                <span className="font-mono text-[11px] text-ink-muted">
                  {settings.consent ? `v${settings.consent.consentVersion}` : '–'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onOpenGlossary();
                  }}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[12px] font-semibold text-ink inline-flex items-center justify-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5 text-on-accent-soft shrink-0" strokeWidth={2} />
                  <span>{t('navGlossary')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onOpenLegal();
                  }}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[12px] font-semibold text-ink inline-flex items-center justify-center gap-1.5"
                >
                  <Scale className="w-3.5 h-3.5 text-on-accent-soft shrink-0" strokeWidth={2} />
                  <span>{t('navLegal')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* 8. Clear All */}
          <div className="pt-3 border-t border-subtle flex items-center justify-between gap-3">
            <div>
              <div className="text-[14px] font-semibold text-danger-fg">
                {t('settingsClearTitle')}
              </div>
              <div className="text-[12px] text-ink-secondary">{t('settingsClearDesc')}</div>
            </div>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[8px] bg-danger-solid text-on-danger hover:opacity-90 text-[13px] font-semibold shrink-0"
            >
              <Trash2 className="w-4 h-4" strokeWidth={2} />
              <span>{t('settingsClearBtn')}</span>
            </button>
          </div>
        </div>
      </aside>

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={() => void handleClearAll()}
        title={t('settingsClearTitle')}
        description={t('settingsClearConfirm1')}
        confirmLabel={t('settingsClearBtn')}
        requireTypedWord={t('settingsClearWord')}
        typedPrompt={t('settingsClearConfirm2')}
      />
    </>
  );
}
