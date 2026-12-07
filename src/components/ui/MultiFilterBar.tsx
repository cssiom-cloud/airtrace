import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SlidersHorizontal, RotateCcw, ChevronDown } from 'lucide-react';
import { AnimatedCheck } from './AnimatedCheck';
import { playTapSound } from '../../lib/sound';

export interface MultiFilterOption<T extends string = string> {
  value: T;
  label: string;
  dotClass?: string;
}

interface MultiFilterBarProps<T extends string = string> {
  label: string;
  options: MultiFilterOption<T>[];
  selected: T[];
  onChange: (next: T[]) => void;
  clearLabel: string;
  allLabel: string;
  extraCount?: number;
  onClearAll?: () => void;
}

// ใช้ Portal (z-9000) เพื่อให้เมนูลอยอยู่บนสุดเสมอ ไม่โดนแผนที่ Leaflet หรือการ์ดอื่นบัง
export function MultiFilterBar<T extends string = string>({
  label,
  options,
  selected,
  onChange,
  clearLabel,
  allLabel,
  extraCount = 0,
  onClearAll,
}: MultiFilterBarProps<T>) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; openUp: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const computePos = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = 268;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 270 && rect.top > 280;
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    setPos({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left,
      openUp,
    });
  };

  useLayoutEffect(() => {
    if (open) computePos();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onMove = () => computePos();

    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [open]);

  const toggle = (val: T) => {
    playTapSound();
    if (selected.includes(val)) {
      onChange(selected.filter((x) => x !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const totalActive = selected.length + extraCount;

  const handleClear = () => {
    playTapSound();
    onChange([]);
    onClearAll?.();
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <button
          ref={triggerRef}
          type="button"
          aria-expanded={open}
          onClick={() => {
            playTapSound();
            setOpen((prev) => !prev);
          }}
          className={`inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-[10px] border text-[13px] font-semibold transition-[border-color,background-color,color,transform] duration-150 active:scale-[0.98] ${
            selected.length > 0 || open
              ? 'bg-accent-soft text-on-accent-soft border-accent/50'
              : 'bg-card text-ink border-subtle hover:bg-muted'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0" strokeWidth={2} />
          <span>{label}</span>
          {selected.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-accent text-on-accent font-mono text-[11px] leading-[1.2] tabular-nums">
              {selected.length}
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            strokeWidth={2}
          />
        </button>

        {open &&
          pos &&
          createPortal(
            <div
              ref={menuRef}
              style={{
                position: 'fixed',
                top: pos.openUp ? undefined : pos.top,
                bottom: pos.openUp ? window.innerHeight - pos.top : undefined,
                left: pos.left,
                width: 268,
                zIndex: 9000,
              }}
              className="popover-enter floating-panel rounded-[16px] border border-subtle p-2 flex flex-col gap-1"
            >
              <div className="px-2 py-1 flex items-center justify-between text-[12px] text-ink-secondary">
                <span>{selected.length === 0 ? allLabel : `${selected.length} รายการ`}</span>
                {selected.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onChange([]);
                    }}
                    className="font-semibold text-on-accent-soft hover:underline"
                  >
                    {clearLabel}
                  </button>
                )}
              </div>

              {options.map((opt) => {
                const checked = selected.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggle(opt.value)}
                    className={`w-full min-h-[40px] px-2.5 py-1.5 rounded-[8px] flex items-center justify-between gap-2 text-left transition-colors duration-100 ${
                      checked
                        ? 'bg-accent-soft/80 text-on-accent-soft font-semibold'
                        : 'text-ink hover:bg-muted'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      {opt.dotClass && (
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${opt.dotClass}`} />
                      )}
                      <span className="text-[13px] truncate">{opt.label}</span>
                    </span>
                    <AnimatedCheck checked={checked} size="sm" />
                  </button>
                );
              })}
            </div>,
            document.body
          )}
      </div>

      {selected.map((val) => {
        const opt = options.find((o) => o.value === val);
        if (!opt) return null;
        return (
          <button
            key={val}
            type="button"
            onClick={() => toggle(val)}
            className="panel-enter inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1 rounded-full bg-accent-soft text-on-accent-soft border border-accent/35 text-[12px] font-semibold hover:opacity-85 active:scale-[0.96]"
          >
            {opt.dotClass && <span className={`w-2 h-2 rounded-full ${opt.dotClass}`} />}
            <span>{opt.label}</span>
            <AnimatedCheck checked size="sm" />
          </button>
        );
      })}

      {totalActive > 0 && (
        <button
          type="button"
          onClick={handleClear}
          className="panel-enter inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[8px] bg-muted text-ink hover:bg-danger-bg hover:text-danger-fg text-[12px] font-semibold transition-colors duration-150 active:scale-[0.96]"
        >
          <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
          <span>{clearLabel}</span>
        </button>
      )}
    </div>
  );
}
