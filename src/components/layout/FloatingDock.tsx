import { useState } from 'react';
import {
  Home,
  Clock,
  Map as MapIcon,
  Plus,
  HeartPulse,
  Landmark,
  FileText,
} from 'lucide-react';
import type { NavTab } from '../../types/incident';
import { useI18n } from '../../i18n';
import { playTapSound } from '../../lib/sound';

interface FloatingDockProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenLog: () => void;
}

interface DockItem {
  id: NavTab | 'log';
  label: string;
  icon: typeof Home;
  primary?: boolean;
}

/**
 * แถบปุ่มกดด้านล่างแบบวงกลมลอย (ใช้ได้ทั้งคอมและมือถือ)
 * เอาเมาส์ชี้หรือวางนิ้วค้าง/ลากผ่าน จะมีป้ายชื่อลอยขึ้นด้านบน พร้อมขยายวงกลมและไอคอนขึ้น
 */
export function FloatingDock({ activeTab, onSelectTab, onOpenLog }: FloatingDockProps) {
  const { t } = useI18n();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const items: DockItem[] = [
    { id: 'home', label: t('navHome'), icon: Home },
    { id: 'timeline', label: t('navTimeline'), icon: Clock },
    { id: 'map', label: t('navMap'), icon: MapIcon },
    { id: 'log', label: t('logIncidentBtn'), icon: Plus, primary: true },
    { id: 'symptoms', label: t('navSymptoms'), icon: HeartPulse },
    { id: 'agencies', label: t('navAgencies'), icon: Landmark },
    { id: 'report', label: t('navReport'), icon: FileText },
  ];

  // รองรับการเอานิ้วแตะค้างแล้วลากผ่านปุ่มกลมบนมือถือ ให้ขยายและแสดงชื่อปุ่มที่นิ้วทับอยู่จริง
  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    const el = document.elementFromPoint(touch.clientX, touch.clientY);
    const btn = el?.closest('[data-dock-index]') as HTMLElement | null;
    if (btn) {
      const idx = Number(btn.dataset.dockIndex);
      if (!Number.isNaN(idx) && idx !== hoveredIdx) {
        setHoveredIdx(idx);
      }
    } else {
      setHoveredIdx(null);
    }
  };

  const handleActivate = (item: DockItem) => {
    playTapSound();
    setHoveredIdx(null);
    if (item.id === 'log') {
      onOpenLog();
    } else {
      onSelectTab(item.id);
    }
  };

  return (
    <nav
      aria-label="Floating Dock Navigation"
      className="no-print fixed bottom-[max(0.85rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-16px)]"
    >
      <div
        onMouseLeave={() => setHoveredIdx(null)}
        onTouchMove={handleTouchMove}
        onTouchEnd={() => window.setTimeout(() => setHoveredIdx(null), 220)}
        className="floating-panel rounded-full border border-subtle px-2 py-1.5 sm:px-3 sm:py-2 flex items-end gap-1.5 sm:gap-2.5"
      >
        {items.map((item, idx) => {
          const Icon = item.icon;
          const isActive = item.id !== 'log' && activeTab === item.id;
          const isHovered = hoveredIdx === idx;
          const isNeighbor = hoveredIdx !== null && Math.abs(hoveredIdx - idx) === 1;

          const transformStyle = isHovered
            ? 'translateY(-11px) scale(1.28)'
            : isNeighbor
              ? 'translateY(-4px) scale(1.09)'
              : 'translateY(0) scale(1)';

          const iconScaleStyle = isHovered ? 'scale(1.16)' : 'scale(1)';

          return (
            <div key={item.id} className="relative flex flex-col items-center">
              {/* ป้ายชื่อปุ่มลอยขึ้นมาด้านบนตอนชี้หรือวางนิ้ว */}
              {isHovered && (
                <div
                  role="tooltip"
                  className="dock-tooltip-enter pointer-events-none absolute bottom-[calc(100%+18px)] left-1/2 px-2.5 py-1 rounded-full bg-ink text-canvas text-[12px] font-semibold leading-[1.35] whitespace-nowrap shadow-lg z-20"
                >
                  {item.label}
                  <span
                    aria-hidden="true"
                    className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-ink"
                  />
                </div>
              )}

              <button
                type="button"
                data-dock-index={idx}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                onMouseEnter={() => setHoveredIdx(idx)}
                onFocus={() => setHoveredIdx(idx)}
                onBlur={() => setHoveredIdx(null)}
                onTouchStart={() => setHoveredIdx(idx)}
                onClick={() => handleActivate(item)}
                style={{ transform: transformStyle }}
                className={`dock-btn relative w-[40px] h-[40px] sm:w-[46px] sm:h-[46px] rounded-full flex items-center justify-center shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
                  item.primary
                    ? 'bg-accent text-on-accent shadow-md hover:bg-accent-hover'
                    : isActive
                      ? 'bg-accent-soft text-on-accent-soft border border-accent/45 shadow-xs'
                      : 'bg-canvas/90 text-ink-secondary border border-subtle hover:text-ink hover:border-strong'
                }`}
              >
                <span className="dock-icon flex items-center justify-center" style={{ transform: iconScaleStyle }}>
                  <Icon
                    className="w-[18px] h-[18px] sm:w-[20px] sm:h-[20px]"
                    strokeWidth={item.primary ? 2.4 : isActive ? 2.1 : 1.75}
                  />
                </span>
              </button>

              {/* จุดเล็กๆ บอกหน้าปัจจุบัน */}
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full mt-1 transition-opacity duration-150 ${
                  isActive ? 'bg-accent opacity-100' : 'opacity-0'
                }`}
              />
            </div>
          );
        })}
      </div>
    </nav>
  );
}
