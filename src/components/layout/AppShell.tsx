import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Wind,
  Plus,
  Zap,
  Home,
  Clock,
  Map as MapIcon,
  FileText,
  Landmark,
  HeartPulse,
  BookOpen,
  Scale,
  Smartphone,
  Settings,
  WifiOff,
  Lock,
  Eye,
  EyeOff,
  Sun,
  Moon,
  ChevronRight,
} from 'lucide-react';
import type { Language, NavTab, ThemeMode } from '../../types/incident';
import { useI18n } from '../../i18n';
import { ThemeToggleButton } from '../ui/ThemeToggleButton';
import { FloatingDock } from './FloatingDock';
import { isNativeApp } from '../../platform';
import { playTapSound, playToggleSound } from '../../lib/sound';
import { transitionThemeWithCircle } from '../../lib/theme';
import { formatNumber } from '../../lib/format';

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenLog: () => void;
  onOpenQuickCapture: () => void;
  onOpenSettings: () => void;
  settingsOpen: boolean;
  theme: ThemeMode;
  onChangeTheme: (next: ThemeMode) => void;
  lang: Language;
  onChangeLang: (next: Language) => void;
  demoMode: boolean;
  onDismissDemo: () => void;
  totalLogs: number;
  draftCount: number;
  isOnline: boolean;
  hasPinLock: boolean;
  onLockNow: () => void;
  privacyVeil: boolean;
  onTogglePrivacyVeil: () => void;
  children: ReactNode;
}

export function AppShell({
  activeTab,
  onSelectTab,
  onOpenLog,
  onOpenQuickCapture,
  onOpenSettings,
  settingsOpen,
  theme,
  onChangeTheme,
  lang,
  onChangeLang,
  demoMode,
  onDismissDemo,
  totalLogs,
  draftCount,
  isOnline,
  hasPinLock,
  onLockNow,
  privacyVeil,
  onTogglePrivacyVeil,
  children,
}: AppShellProps) {
  const { t } = useI18n();
  const native = isNativeApp();

  // สถานะเมนูมือถือพร้อมอนิเมชั่นเปิด-ปิดแบบนุ่มนวล
  const [mobileMenuMounted, setMobileMenuMounted] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const mobileThemeBtnRef = useRef<HTMLButtonElement>(null);

  const openMobileMenu = useCallback(() => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setMobileMenuMounted(true);
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = window.requestAnimationFrame(() => {
        setMobileMenuOpen(true);
      });
    });
  }, []);

  const closeMobileMenu = useCallback(() => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setMobileMenuOpen(false);
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setMobileMenuMounted(false);
      closeTimerRef.current = null;
    }, 220);
  }, []);

  const toggleMobileMenu = useCallback(() => {
    playTapSound();
    if (mobileMenuOpen) {
      closeMobileMenu();
    } else {
      openMobileMenu();
    }
  }, [mobileMenuOpen, closeMobileMenu, openMobileMenu]);

  useEffect(() => {
    if (!mobileMenuMounted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMobileMenu();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuMounted, closeMobileMenu]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const pageTitleMap: Record<NavTab, string> = {
    home: t('pageTitleHome'),
    timeline: t('pageTitleTimeline'),
    map: t('pageTitleMap'),
    symptoms: t('pageTitleSymptoms'),
    report: t('pageTitleReport'),
    agencies: t('pageTitleAgencies'),
    glossary: t('pageTitleGlossary'),
    legal: t('pageTitleLegal'),
    download: t('pageTitleDownload'),
  };

  const mobileTitleMap: Record<NavTab, string> = {
    home: t('navHome'),
    timeline: t('navTimeline'),
    map: t('navMap'),
    symptoms: t('navSymptoms'),
    report: t('navReport'),
    agencies: t('navAgencies'),
    glossary: t('navGlossary'),
    legal: t('navLegal'),
    download: t('navDownload'),
  };

  const handleNav = (tab: NavTab) => {
    playTapSound();
    onSelectTab(tab);
  };

  const desktopItems: { id: NavTab; label: string; icon: typeof Home; badge?: string }[] = [
    { id: 'home', label: t('navHome'), icon: Home },
    {
      id: 'timeline',
      label: t('navTimeline'),
      icon: Clock,
      badge: formatNumber(totalLogs, lang),
    },
    { id: 'map', label: t('navMap'), icon: MapIcon },
    { id: 'symptoms', label: t('navSymptoms'), icon: HeartPulse },
    { id: 'agencies', label: t('navAgencies'), icon: Landmark },
    { id: 'report', label: t('navReport'), icon: FileText },
    { id: 'glossary', label: t('navGlossary'), icon: BookOpen },
    { id: 'legal', label: t('navLegal'), icon: Scale },
  ];

  if (!native) {
    desktopItems.push({ id: 'download', label: t('navDownload'), icon: Smartphone });
  }

  return (
    <div className="min-h-[100dvh] w-full bg-canvas text-ink flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Desktop Navigation"
        className="no-print hidden lg:flex lg:flex-col lg:justify-between w-[252px] shrink-0 min-h-[100dvh] sticky top-0 h-[100dvh] bg-card border-r border-subtle p-4 overflow-y-auto"
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5 px-1">
            <div className="w-10 h-10 rounded-[12px] bg-accent-soft flex items-center justify-center shrink-0">
              <Wind className="w-5 h-5 text-on-accent-soft" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <div className="text-[16px] font-bold leading-[1.35] text-ink">
                {t('appName')}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden="true" />
                <span className="text-[12px] leading-[1.4] text-ink-secondary truncate">
                  {t('appSubtitle')}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onOpenLog();
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[12px] bg-accent text-on-accent hover:bg-accent-hover active:scale-[0.98] transition-transform duration-100 text-[14px] font-semibold flex items-center justify-center gap-2 shadow-xs"
            >
              <Plus className="w-[18px] h-[18px]" strokeWidth={2.2} />
              <span>{t('logIncidentBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                onOpenQuickCapture();
              }}
              className="w-full min-h-[40px] px-3 py-2 rounded-[10px] bg-muted text-ink border border-subtle hover:border-strong active:scale-[0.98] transition-transform duration-100 text-[13px] font-semibold flex items-center justify-center gap-1.5"
            >
              <Zap className="w-4 h-4 text-on-accent-soft" strokeWidth={2} />
              <span>{t('quickCaptureBtn')}</span>
              {draftCount > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded-[6px] bg-warn-bg text-warn-fg font-mono text-[11px] tabular-nums">
                  {draftCount}
                </span>
              )}
            </button>
          </div>

          <nav aria-label="Main Menu" className="flex flex-col gap-1">
            {desktopItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full min-h-[42px] px-3 py-2 rounded-[10px] flex items-center justify-between gap-2 text-left transition-colors duration-150 ${
                    active
                      ? 'bg-accent-soft text-on-accent-soft font-semibold border-l-2 border-accent'
                      : 'text-ink-secondary hover:bg-muted hover:text-ink'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} />
                    <span className="text-[14px] leading-[1.45] truncate">{item.label}</span>
                  </span>
                  {item.badge && (
                    <span className="font-mono text-[12px] px-1.5 py-0.5 rounded-[6px] bg-canvas border border-subtle text-ink tabular-nums shrink-0">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-subtle flex flex-col gap-2">
          {hasPinLock && (
            <button
              type="button"
              onClick={onLockNow}
              className="w-full min-h-[40px] px-3 py-2 rounded-[8px] flex items-center gap-2.5 text-ink-secondary hover:bg-muted hover:text-ink text-[13px] font-semibold"
            >
              <Lock className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{lang === 'th' ? 'ล็อกหน้าจอทันที' : 'Lock App Now'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onOpenSettings();
            }}
            aria-expanded={settingsOpen}
            className={`w-full min-h-[44px] px-3 py-2 rounded-[10px] flex items-center gap-2.5 text-[14px] font-semibold transition-colors ${
              settingsOpen
                ? 'bg-accent-soft text-on-accent-soft'
                : 'text-ink hover:bg-muted'
            }`}
          >
            <Settings className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} />
            <span>{t('navSettings')}</span>
          </button>
          <div className="px-3 flex items-center gap-1.5 text-ink-secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden="true" />
            <span className="text-[12px] leading-[1.45]">{t('localOnlyBadge')}</span>
          </div>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Top Utility Bar */}
        <header className="no-print hidden lg:flex min-h-[60px] bg-card/90 backdrop-blur-md border-b border-subtle px-6 py-2 items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-[17px] font-bold leading-[1.45] text-ink whitespace-nowrap">
              {pageTitleMap[activeTab]}
            </h1>
            {demoMode && (
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[8px] bg-muted border border-subtle">
                <span className="text-[12px] leading-[1.45] text-ink-secondary">
                  {t('demoBanner')}
                </span>
                <button
                  type="button"
                  onClick={onDismissDemo}
                  className="text-[12px] font-semibold text-ink underline underline-offset-2 hover:opacity-75 whitespace-nowrap"
                >
                  {t('hideDemo')}
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onTogglePrivacyVeil();
              }}
              aria-pressed={privacyVeil}
              aria-label={
                lang === 'th'
                  ? privacyVeil
                    ? 'ปิดโหมดพรางหน้าจอ'
                    : 'เปิดโหมดพรางหน้าจอ'
                  : privacyVeil
                    ? 'Disable privacy veil'
                    : 'Enable privacy veil'
              }
              title={
                lang === 'th'
                  ? privacyVeil
                    ? 'ปิดโหมดพรางหน้าจอ'
                    : 'พรางข้อความและรูปชั่วคราว'
                  : privacyVeil
                    ? 'Turn off privacy veil'
                    : 'Quick privacy blur'
              }
              className={`inline-flex items-center gap-1.5 h-[40px] px-2.5 rounded-[8px] border text-[12px] font-semibold active:scale-[0.96] transition-colors ${
                privacyVeil
                  ? 'bg-warn-bg border-warn-dot/50 text-warn-fg'
                  : 'bg-card border-subtle text-ink hover:bg-muted'
              }`}
            >
              {privacyVeil ? (
                <EyeOff className="w-[16px] h-[16px]" strokeWidth={2} />
              ) : (
                <Eye className="w-[16px] h-[16px]" strokeWidth={1.85} />
              )}
              <span className="hidden xl:inline">
                {lang === 'th' ? (privacyVeil ? 'กำลังพราง' : 'พรางจอ') : privacyVeil ? 'Veiled' : 'Privacy'}
              </span>
            </button>

            <ThemeToggleButton theme={theme} onChangeTheme={onChangeTheme} />

            <div
              className="relative inline-grid grid-cols-2 p-0.5 rounded-[8px] bg-muted border border-subtle"
              role="group"
              aria-label="Language"
            >
              <span
                aria-hidden="true"
                className="sliding-pill absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-[6px] bg-card shadow-xs pointer-events-none"
                style={{ transform: lang === 'en' ? 'translateX(100%)' : 'translateX(0%)' }}
              />
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onChangeLang('th');
                }}
                aria-pressed={lang === 'th'}
                className={`relative z-10 min-h-[34px] px-2.5 font-mono text-[12px] font-semibold ${
                  lang === 'th' ? 'text-ink' : 'text-ink-secondary'
                }`}
              >
                TH
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onChangeLang('en');
                }}
                aria-pressed={lang === 'en'}
                className={`relative z-10 min-h-[34px] px-2.5 font-mono text-[12px] font-semibold ${
                  lang === 'en' ? 'text-ink' : 'text-ink-secondary'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                onOpenSettings();
              }}
              aria-label={t('navSettings')}
              aria-expanded={settingsOpen}
              className={`inline-flex items-center justify-center w-[40px] h-[40px] rounded-[8px] border active:scale-[0.96] transition-colors ${
                settingsOpen
                  ? 'bg-accent-soft border-accent text-on-accent-soft'
                  : 'bg-card border-subtle text-ink hover:bg-muted'
              }`}
            >
              <Settings
                className={`w-[18px] h-[18px] transition-transform duration-200 ${
                  settingsOpen ? 'rotate-45' : ''
                }`}
                strokeWidth={1.75}
              />
            </button>
          </div>
        </header>

        {/* Mobile Fluid Header (< 1024px) */}
        <header className="no-print lg:hidden w-full px-4 pt-3 pb-2.5 flex flex-col gap-2 sticky top-0 z-40 bg-canvas/94 backdrop-blur-md border-b border-subtle">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-[11px] bg-accent-soft flex items-center justify-center shrink-0">
                <Wind className="w-[18px] h-[18px] text-on-accent-soft" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <div className="text-[16px] font-bold leading-[1.4] text-ink truncate">
                  {t('appName')}
                </div>
                <div className="text-[12px] leading-[1.45] text-ink-secondary truncate">
                  {mobileTitleMap[activeTab]}
                </div>
              </div>
            </div>

            {/* ปุ่มเดียวด้านขวา: เมนูพร้อมไอคอน Hamburger ↔ X ที่หมุนเปิด-ปิดได้ */}
            <div className="flex items-center gap-2 shrink-0">
              {privacyVeil && (
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onTogglePrivacyVeil();
                  }}
                  aria-label={lang === 'th' ? 'ปิดโหมดพรางหน้าจอ' : 'Turn off privacy veil'}
                  className="inline-flex items-center gap-1 min-h-[38px] px-2.5 rounded-[10px] bg-warn-bg border border-warn-dot/45 text-warn-fg text-[12px] font-semibold active:scale-[0.96]"
                >
                  <EyeOff className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                  <span>{lang === 'th' ? 'พราง' : 'Veil'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleMobileMenu}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-header-menu"
                aria-label={
                  mobileMenuOpen
                    ? lang === 'th'
                      ? 'ปิดเมนูเครื่องมือ'
                      : 'Close menu'
                    : lang === 'th'
                      ? 'เปิดเมนูเครื่องมือ'
                      : 'Open menu'
                }
                className={`relative inline-flex items-center justify-center w-[42px] h-[42px] rounded-[11px] border active:scale-[0.96] transition-colors duration-150 ${
                  mobileMenuOpen
                    ? 'bg-accent text-on-accent border-accent shadow-xs'
                    : 'bg-card border-subtle text-ink hover:bg-muted'
                }`}
              >
                <span className="relative w-[18px] h-[14px] flex items-center justify-center" aria-hidden="true">
                  <span
                    className="hamburger-bar absolute left-0 right-0 h-[2px] rounded-full bg-current"
                    style={{
                      transform: mobileMenuOpen
                        ? 'translateY(0px) rotate(45deg)'
                        : 'translateY(-5px) rotate(0deg)',
                    }}
                  />
                  <span
                    className="hamburger-bar absolute left-0 right-0 h-[2px] rounded-full bg-current"
                    style={{
                      opacity: mobileMenuOpen ? 0 : 1,
                      transform: mobileMenuOpen ? 'scaleX(0.35)' : 'scaleX(1)',
                    }}
                  />
                  <span
                    className="hamburger-bar absolute left-0 right-0 h-[2px] rounded-full bg-current"
                    style={{
                      transform: mobileMenuOpen
                        ? 'translateY(0px) rotate(-45deg)'
                        : 'translateY(5px) rotate(0deg)',
                    }}
                  />
                </span>
              </button>
            </div>
          </div>

          {demoMode && (
            <div className="px-3 py-1.5 rounded-[8px] bg-muted border border-subtle flex items-center justify-between gap-2">
              <span className="text-[12px] leading-[1.45] text-ink-secondary">
                {t('demoBanner')}
              </span>
              <button
                type="button"
                onClick={onDismissDemo}
                className="text-[12px] font-semibold text-ink underline underline-offset-2 shrink-0"
              >
                {t('hideDemo')}
              </button>
            </div>
          )}
        </header>

        {/* Animated Mobile Dropdown Menu (Popover + Backdrop) */}
        {mobileMenuMounted && (
          <div className="no-print lg:hidden fixed inset-0 z-[35]">
            {/* Backdrop */}
            <div
              data-open={mobileMenuOpen ? 'true' : 'false'}
              onClick={closeMobileMenu}
              aria-hidden="true"
              className="mobile-menu-backdrop absolute inset-0 bg-ink/35 backdrop-blur-[2px]"
            />

            {/* Floating Menu Sheet (Concentric: 22px outer = 10px inner + 12px p-3) */}
            <div
              id="mobile-header-menu"
              role="dialog"
              aria-label={lang === 'th' ? 'เมนูเครื่องมือและการตั้งค่าด่วน' : 'Quick tools menu'}
              data-open={mobileMenuOpen ? 'true' : 'false'}
              className="mobile-menu-sheet floating-panel absolute top-[66px] right-4 left-4 sm:left-auto sm:w-[320px] rounded-[22px] border border-subtle p-3 flex flex-col gap-3"
            >
              {/* แถวสลับธีม + สลับภาษา */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  ref={mobileThemeBtnRef}
                  type="button"
                  onClick={() => {
                    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
                    playToggleSound(next === 'dark');
                    transitionThemeWithCircle(next, onChangeTheme, mobileThemeBtnRef.current);
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-[10px] bg-canvas border border-subtle hover:bg-muted active:scale-[0.97] transition-[background-color,transform] duration-150 flex items-center justify-center gap-2 text-[13px] font-semibold text-ink"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4 text-warn-dot shrink-0" strokeWidth={2} />
                  ) : (
                    <Moon className="w-4 h-4 text-on-accent-soft shrink-0" strokeWidth={2} />
                  )}
                  <span>{theme === 'dark' ? t('themeLightLabel') : t('themeDarkLabel')}</span>
                </button>

                <div
                  className="relative grid grid-cols-2 p-1 rounded-[10px] bg-canvas border border-subtle min-h-[44px]"
                  role="group"
                  aria-label="Language"
                >
                  <span
                    aria-hidden="true"
                    className="sliding-pill absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-[6px] bg-accent shadow-xs pointer-events-none"
                    style={{ transform: lang === 'en' ? 'translateX(100%)' : 'translateX(0%)' }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onChangeLang('th');
                    }}
                    aria-pressed={lang === 'th'}
                    className={`relative z-10 font-mono text-[12px] font-bold ${
                      lang === 'th' ? 'text-on-accent' : 'text-ink-secondary'
                    }`}
                  >
                    TH
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onChangeLang('en');
                    }}
                    aria-pressed={lang === 'en'}
                    className={`relative z-10 font-mono text-[12px] font-bold ${
                      lang === 'en' ? 'text-on-accent' : 'text-ink-secondary'
                    }`}
                  >
                    EN
                  </button>
                </div>
              </div>

              {/* รายการเครื่องมือด่วน */}
              <div className="flex flex-col gap-1 border-t border-subtle pt-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    closeMobileMenu();
                    onOpenQuickCapture();
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-[12px] hover:bg-muted active:scale-[0.98] flex items-center justify-between gap-2 text-left"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-[9px] bg-accent-soft text-on-accent-soft flex items-center justify-center shrink-0">
                      <Zap className="w-4 h-4" strokeWidth={2} />
                    </span>
                    <span className="text-[13.5px] font-semibold text-ink truncate">
                      {t('quickCaptureBtn')}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {draftCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-warn-bg text-warn-fg font-mono text-[11px] font-bold tabular-nums">
                        {draftCount}
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-ink-muted" strokeWidth={1.8} />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onTogglePrivacyVeil();
                  }}
                  aria-pressed={privacyVeil}
                  className="w-full min-h-[44px] px-3 py-2 rounded-[12px] hover:bg-muted active:scale-[0.98] flex items-center justify-between gap-2 text-left"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-[9px] flex items-center justify-center shrink-0 ${
                        privacyVeil
                          ? 'bg-warn-bg text-warn-fg'
                          : 'bg-canvas border border-subtle text-ink-secondary'
                      }`}
                    >
                      {privacyVeil ? (
                        <EyeOff className="w-4 h-4" strokeWidth={2} />
                      ) : (
                        <Eye className="w-4 h-4" strokeWidth={1.85} />
                      )}
                    </span>
                    <span className="text-[13.5px] font-semibold text-ink truncate">
                      {lang === 'th' ? 'โหมดพรางหน้าจอ' : 'Privacy Veil'}
                    </span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                      privacyVeil
                        ? 'bg-warn-bg text-warn-fg'
                        : 'bg-muted text-ink-secondary'
                    }`}
                  >
                    {privacyVeil ? (lang === 'th' ? 'เปิด' : 'ON') : lang === 'th' ? 'ปิด' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    closeMobileMenu();
                    handleNav('glossary');
                  }}
                  className={`w-full min-h-[44px] px-3 py-2 rounded-[12px] active:scale-[0.98] flex items-center justify-between gap-2 text-left ${
                    activeTab === 'glossary' ? 'bg-accent-soft/70' : 'hover:bg-muted'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-[9px] bg-canvas border border-subtle text-ink-secondary flex items-center justify-center shrink-0">
                      <BookOpen className="w-4 h-4" strokeWidth={1.85} />
                    </span>
                    <span className="text-[13.5px] font-semibold text-ink truncate">
                      {t('navGlossary')}
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.8} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    closeMobileMenu();
                    handleNav('legal');
                  }}
                  className={`w-full min-h-[44px] px-3 py-2 rounded-[12px] active:scale-[0.98] flex items-center justify-between gap-2 text-left ${
                    activeTab === 'legal' ? 'bg-accent-soft/70' : 'hover:bg-muted'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-[9px] bg-canvas border border-subtle text-ink-secondary flex items-center justify-center shrink-0">
                      <Scale className="w-4 h-4" strokeWidth={1.85} />
                    </span>
                    <span className="text-[13.5px] font-semibold text-ink truncate">
                      {t('navLegal')}
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.8} />
                </button>

                {!native && (
                  <button
                    type="button"
                    onClick={() => {
                      closeMobileMenu();
                      handleNav('download');
                    }}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-[12px] active:scale-[0.98] flex items-center justify-between gap-2 text-left ${
                      activeTab === 'download' ? 'bg-accent-soft/70' : 'hover:bg-muted'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-[9px] bg-canvas border border-subtle text-ink-secondary flex items-center justify-center shrink-0">
                        <Smartphone className="w-4 h-4" strokeWidth={1.85} />
                      </span>
                      <span className="text-[13.5px] font-semibold text-ink truncate">
                        {t('navDownload')}
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.8} />
                  </button>
                )}

                {hasPinLock && (
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      closeMobileMenu();
                      onLockNow();
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-[12px] hover:bg-muted active:scale-[0.98] flex items-center justify-between gap-2 text-left"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-[9px] bg-canvas border border-subtle text-ink-secondary flex items-center justify-center shrink-0">
                        <Lock className="w-4 h-4" strokeWidth={1.85} />
                      </span>
                      <span className="text-[13.5px] font-semibold text-ink truncate">
                        {lang === 'th' ? 'ล็อกหน้าจอทันที' : 'Lock App Now'}
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.8} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    closeMobileMenu();
                    onOpenSettings();
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-[12px] hover:bg-muted active:scale-[0.98] flex items-center justify-between gap-2 text-left"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-[9px] bg-canvas border border-subtle text-ink-secondary flex items-center justify-center shrink-0">
                      <Settings className="w-4 h-4" strokeWidth={1.85} />
                    </span>
                    <span className="text-[13.5px] font-semibold text-ink truncate">
                      {t('navSettings')}
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.8} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Privacy Veil Active Banner */}
        {privacyVeil && (
          <div className="no-print w-full bg-warn-bg border-b border-subtle px-4 py-1.5 flex items-center justify-between gap-2 text-warn-fg text-[12px] font-medium">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <EyeOff className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              <span className="truncate">
                {lang === 'th'
                  ? 'โหมดพรางหน้าจอเปิดอยู่ — ซ่อนรายละเอียด พื้นที่ และรูปหลักฐานชั่วคราว'
                  : 'Privacy veil active — notes, area labels, and photos are blurred'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onTogglePrivacyVeil();
              }}
              className="font-semibold underline underline-offset-2 shrink-0"
            >
              {lang === 'th' ? 'ปิดโหมดพราง' : 'Reveal'}
            </button>
          </div>
        )}

        {/* Offline Banner */}
        {!isOnline && (
          <div className="no-print w-full bg-warn-bg border-b border-subtle px-4 py-2 flex items-center justify-center gap-2 text-warn-fg text-[13px] font-medium">
            <WifiOff className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span>{t('offlineBanner')}</span>
          </div>
        )}

        {/* Main Workspace (เผื่อระยะล่างไว้ให้ Floating Dock ลอยสวยไม่บังเนื้อหา) */}
        <main className="flex-1 w-full md:max-w-[820px] lg:max-w-[1200px] mx-auto px-4 lg:px-6 py-4 lg:py-6 pb-[112px]">
          {children}
        </main>
      </div>

      {/* Floating Circular Dock ด้านล่าง (รองรับทั้งคอมและมือถือ) */}
      <FloatingDock
        activeTab={activeTab}
        onSelectTab={handleNav}
        onOpenLog={onOpenLog}
      />
    </div>
  );
}
