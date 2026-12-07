import { useEffect, useRef, useState } from 'react';
import { Download, Upload, Lock, Trash2, X, Type, Crosshair, MapPin } from 'lucide-react';
import type { AppSettings, BlurRadiusM, ThaiFontId, ThemeMode } from '../../types/incident';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ThemeToggleButton } from '../../components/ui/ThemeToggleButton';
import { AnimatedCheck } from '../../components/ui/AnimatedCheck';
import { THAI_FONT_OPTIONS, applyThaiFontDom } from '../../lib/fonts';
import { clearAllLocalData, exportLocalBackup, importLocalBackup } from '../../lib/backup';
import { hashPinCode } from '../../lib/media';
import { playSuccessSound, playTapSound, playToggleSound, setSoundEnabled } from '../../lib/sound';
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
  onResetComplete: () => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const BLUR_OPTIONS: BlurRadiusM[] = [300, 400, 500];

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
          <h2 className="text-[13.5px] font-bold text-ink">{t('settingsTitle')}</h2>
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
              <div className="text-[12.5px] font-semibold text-ink">
                {lang === 'th' ? 'ตำแหน่งพื้นที่ใช้งาน' : 'Your Area Location'}
              </div>
              <div className="text-[11px] text-ink-secondary">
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
                className="flex-1 min-h-[40px] px-3 py-1.5 rounded-[8px] bg-accent text-on-accent hover:bg-accent-hover disabled:opacity-60 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5"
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
                className="flex-1 min-h-[40px] px-3 py-1.5 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[11px] font-semibold text-ink inline-flex items-center justify-center gap-1.5"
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
                  className="min-h-[40px] px-2.5 py-1.5 rounded-[8px] bg-muted text-ink-secondary hover:text-ink text-[11px] font-semibold"
                >
                  {lang === 'th' ? 'ล้าง' : 'Clear'}
                </button>
              )}
            </div>
          </div>

          {/* 1. Theme with Circular Reveal */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[12.5px] font-semibold text-ink">{t('settingsThemeTitle')}</div>
              <div className="text-[11px] text-ink-secondary">{t('settingsThemeDesc')}</div>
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
                <div className="text-[12.5px] font-semibold text-ink">{t('settingsFontTitle')}</div>
                <div className="text-[11px] text-ink-secondary">{t('settingsFontDesc')}</div>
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
                      <div className="text-[12px] font-semibold leading-[1.4]">
                        {lang === 'th' ? font.nameTh : font.nameEn}
                      </div>
                      <div className="text-[10.5px] text-ink-secondary leading-[1.45] truncate">
                        {lang === 'th' ? font.descTh : font.descEn}
                      </div>
                    </div>
                    <AnimatedCheck checked={active} size="sm" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Blur Radius */}
          <div className="flex flex-col gap-2 pt-3 border-t border-subtle">
            <div>
              <div className="text-[12.5px] font-semibold text-ink">{t('settingsBlurTitle')}</div>
              <div className="text-[11px] text-ink-secondary">{t('settingsBlurDesc')}</div>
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
                    className={`relative z-10 min-h-[36px] font-mono text-[12px] font-semibold tabular-nums ${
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
              <div className="text-[12.5px] font-semibold text-ink">{t('settingsDemoTitle')}</div>
              <div className="text-[11px] text-ink-secondary">{t('settingsDemoDesc')}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.demoMode}
              onClick={() => {
                playToggleSound(!settings.demoMode);
                onUpdateSettings({ demoMode: !settings.demoMode });
              }}
              className={`min-h-[38px] px-3 py-1.5 rounded-[8px] border text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 ${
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
              <div className="text-[12.5px] font-semibold text-ink">{t('settingsSoundTitle')}</div>
              <div className="text-[11px] text-ink-secondary">{t('settingsSoundDesc')}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.uiSound}
              onClick={handleToggleSound}
              className={`min-h-[38px] px-3 py-1.5 rounded-[8px] border text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 ${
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
                <div className="text-[12.5px] font-semibold text-ink">{t('settingsPinTitle')}</div>
                <div className="text-[11px] text-ink-secondary">{t('settingsPinDesc')}</div>
              </div>
              {settings.pinHash ? (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ pinHash: null });
                    onToast(lang === 'th' ? 'ยกเลิกรหัสล็อกแอปแล้ว' : 'App lock removed', 'info');
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-[8px] bg-muted text-ink text-[12px] font-semibold shrink-0"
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
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[12px] font-semibold text-ink shrink-0"
                >
                  <Lock className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>{t('settingsPinSet')}</span>
                </button>
              )}
            </div>

            {pinStep !== 'idle' && (
              <div className="rounded-[10px] bg-canvas border border-subtle p-3 flex flex-col gap-2">
                <span className="text-[12px] font-semibold text-ink">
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
                    className="w-28 min-h-[40px] px-3 py-1 rounded-[8px] bg-card border border-subtle font-mono text-[15px] tracking-widest text-center text-ink"
                  />
                  <button
                    type="button"
                    disabled={pinInput.length !== 4}
                    onClick={() => void handlePinSubmit()}
                    className="min-h-[40px] px-3.5 py-1 rounded-[8px] bg-accent text-on-accent disabled:opacity-45 text-[12px] font-semibold"
                  >
                    {t('confirm')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPinStep('idle')}
                    className="min-h-[40px] px-3 py-1 rounded-[8px] bg-muted text-ink text-[12px] font-semibold"
                  >
                    {t('cancel')}
                  </button>
                </div>
                {pinError && <span className="text-[11px] text-danger-fg">{pinError}</span>}
              </div>
            )}
          </div>

          {/* 7. Backup & Restore */}
          <div className="flex flex-col gap-2 pt-3 border-t border-subtle">
            <div>
              <div className="text-[12.5px] font-semibold text-ink">{t('settingsBackupTitle')}</div>
              <div className="text-[11px] text-ink-secondary">{t('settingsBackupDesc')}</div>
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
                className="min-h-[40px] px-3 py-1.5 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[12px] font-semibold text-ink inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4 text-on-accent-soft" strokeWidth={2} />
                <span>{t('settingsExportBtn')}</span>
              </button>
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="min-h-[40px] px-3 py-1.5 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[12px] font-semibold text-ink inline-flex items-center justify-center gap-1.5"
              >
                <Upload className="w-4 h-4 text-ink-secondary" strokeWidth={2} />
                <span>{t('settingsImportBtn')}</span>
              </button>
            </div>
          </div>

          {/* 8. Clear All */}
          <div className="pt-3 border-t border-subtle flex items-center justify-between gap-3">
            <div>
              <div className="text-[12.5px] font-semibold text-danger-fg">
                {t('settingsClearTitle')}
              </div>
              <div className="text-[11px] text-ink-secondary">{t('settingsClearDesc')}</div>
            </div>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[8px] bg-danger-solid text-on-danger hover:opacity-90 text-[12px] font-semibold shrink-0"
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
