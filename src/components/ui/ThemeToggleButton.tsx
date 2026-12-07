import { useRef } from 'react';
import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../../types/incident';
import { transitionThemeWithCircle } from '../../lib/theme';
import { playToggleSound } from '../../lib/sound';
import { useI18n } from '../../i18n';

interface ThemeToggleButtonProps {
  theme: ThemeMode;
  onChangeTheme: (next: ThemeMode) => void;
  showLabel?: boolean;
  className?: string;
}

export function ThemeToggleButton({
  theme,
  onChangeTheme,
  showLabel = false,
  className = '',
}: ThemeToggleButtonProps) {
  const { t } = useI18n();
  const btnRef = useRef<HTMLButtonElement>(null);
  const isDark = theme === 'dark';

  const handleClick = () => {
    const next: ThemeMode = isDark ? 'light' : 'dark';
    playToggleSound(next === 'dark');
    transitionThemeWithCircle(next, onChangeTheme, btnRef.current);
  };

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={handleClick}
      aria-label={isDark ? t('themeToLight') : t('themeToDark')}
      aria-pressed={isDark}
      className={`inline-flex items-center justify-center gap-2 min-w-[44px] min-h-[44px] lg:min-w-[40px] lg:min-h-[40px] px-2.5 rounded-[8px] bg-card border border-subtle text-ink hover:bg-muted active:scale-[0.96] transition-transform duration-100 ${className}`}
    >
      {isDark ? (
        <Sun className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} />
      ) : (
        <Moon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} />
      )}
      {showLabel && (
        <span className="text-[13px] font-semibold leading-[1.5]">
          {isDark ? t('themeDarkLabel') : t('themeLightLabel')}
        </span>
      )}
    </button>
  );
}
