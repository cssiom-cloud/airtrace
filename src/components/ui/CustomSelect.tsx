import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search } from 'lucide-react';
import { AnimatedCheck } from './AnimatedCheck';
import { playTapSound } from '../../lib/sound';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  sublabel?: string;
}

interface CustomSelectProps<T extends string = string> {
  value: T;
  options: SelectOption<T>[];
  onChange: (next: T) => void;
  ariaLabel?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  className?: string;
  align?: 'left' | 'right';
}

interface MenuPos {
  top: number;
  left: number;
  width: number;
  openUp: boolean;
}

// ใช้ Portal วางเมนูบน document.body (z-9000) กันโดนการ์ดอื่นหรือ Leaflet map บัง 100%
export function CustomSelect<T extends string = string>({
  value,
  options,
  onChange,
  ariaLabel,
  searchable = false,
  searchPlaceholder = 'ค้นหา...',
  className = '',
  align = 'left',
}: CustomSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [pos, setPos] = useState<MenuPos | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.value === value) || options[0];

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q))
    );
  }, [options, query]);

  const computePos = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 230), Math.min(340, window.innerWidth - 24));
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 270 && rect.top > 280;
    let left = align === 'right' ? rect.right - width : rect.left;
    left = Math.max(12, Math.min(left, window.innerWidth - width - 12));

    setPos({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left,
      width,
      openUp,
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    computePos();
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onReposition = () => computePos();

    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open, align]);

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          playTapSound();
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className={`w-full min-h-[42px] px-3 py-2 rounded-[10px] bg-card border text-[13px] font-semibold text-ink flex items-center justify-between gap-2 hover:bg-muted/70 active:scale-[0.98] transition-[border-color,background-color,box-shadow,transform] duration-150 ${
          open ? 'border-accent ring-2 ring-accent/20' : 'border-subtle'
        }`}
      >
        <span className="truncate text-left">{selectedOption?.label || ''}</span>
        <ChevronDown
          className={`w-4 h-4 text-ink-secondary shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-on-accent-soft' : ''
          }`}
          strokeWidth={2}
        />
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: pos.openUp ? undefined : pos.top,
              bottom: pos.openUp ? window.innerHeight - pos.top : undefined,
              left: pos.left,
              width: pos.width,
              zIndex: 9000,
            }}
            className="popover-enter floating-panel rounded-[14px] border border-subtle p-1.5"
          >
            {searchable && (
              <div className="relative mb-1.5">
                <Search
                  className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={2}
                />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full min-h-[38px] pl-8 pr-2.5 py-1 rounded-[8px] bg-canvas border border-subtle text-[13px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
                />
              </div>
            )}

            <div className="max-h-[250px] overflow-y-auto flex flex-col gap-0.5">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-3 text-[12px] text-ink-muted text-center">ไม่พบตัวเลือก</div>
              ) : (
                filteredOptions.map((opt) => {
                  const active = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        playTapSound();
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`w-full min-h-[40px] px-2.5 py-1.5 rounded-[8px] text-left flex items-center justify-between gap-2 transition-colors duration-100 ${
                        active
                          ? 'bg-accent-soft text-on-accent-soft font-semibold'
                          : 'text-ink hover:bg-muted'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] leading-[1.45] truncate">{opt.label}</div>
                        {opt.sublabel && (
                          <div className="text-[11px] text-ink-secondary truncate">
                            {opt.sublabel}
                          </div>
                        )}
                      </div>
                      <AnimatedCheck checked={active} size="sm" />
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
