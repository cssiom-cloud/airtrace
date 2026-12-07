import { useState } from 'react';
import { Lock, Delete, Wind } from 'lucide-react';
import { hashPinCode } from '../../lib/media';
import { useI18n } from '../../i18n';
import { playTapSound } from '../../lib/sound';

interface PinLockScreenProps {
  expectedHash: string;
  onUnlocked: () => void;
}

export function PinLockScreen({ expectedHash, onUnlocked }: PinLockScreenProps) {
  const { t } = useI18n();
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);

  const handlePress = async (num: string) => {
    if (digits.length >= 4) return;
    playTapSound();
    const next = digits + num;
    setDigits(next);
    setError(false);

    if (next.length === 4) {
      const hashed = await hashPinCode(next);
      if (hashed === expectedHash) {
        onUnlocked();
      } else {
        setError(true);
        window.setTimeout(() => setDigits(''), 260);
      }
    }
  };

  const handleBackspace = () => {
    playTapSound();
    setDigits((prev) => prev.slice(0, -1));
    setError(false);
  };

  return (
    <div className="min-h-[100dvh] w-full bg-canvas text-ink flex items-center justify-center p-6">
      <div className="surface-card w-full max-w-[340px] rounded-[20px] border border-subtle p-6 flex flex-col items-center gap-5">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="w-12 h-12 rounded-[14px] bg-accent-soft flex items-center justify-center text-on-accent-soft">
            <Wind className="w-6 h-6" strokeWidth={2} />
          </div>
          <div className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-ink">
            <Lock className="w-4 h-4 text-accent" strokeWidth={2} />
            <span>{t('pinUnlockTitle')}</span>
          </div>
        </div>

        {/* 4 PIN Dots */}
        <div className="flex items-center gap-3.5 py-1" aria-hidden="true">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`w-3.5 h-3.5 rounded-full border transition-colors duration-100 ${
                idx < digits.length
                  ? 'bg-accent border-accent'
                  : 'bg-canvas border-strong'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="text-[12px] font-semibold text-danger-fg">{t('pinUnlockWrong')}</p>
        )}

        <div className="grid grid-cols-3 gap-2.5 w-full">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => void handlePress(n)}
              className="min-h-[54px] rounded-[12px] bg-canvas border border-subtle hover:bg-muted active:scale-[0.96] font-mono text-[17px] font-semibold text-ink tabular-nums"
            >
              {n}
            </button>
          ))}
          <div />
          <button
            type="button"
            onClick={() => void handlePress('0')}
            className="min-h-[54px] rounded-[12px] bg-canvas border border-subtle hover:bg-muted active:scale-[0.96] font-mono text-[17px] font-semibold text-ink tabular-nums"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className="min-h-[54px] rounded-[12px] bg-canvas border border-subtle hover:bg-muted active:scale-[0.96] flex items-center justify-center text-ink"
          >
            <Delete className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  );
}
