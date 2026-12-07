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
 * แถบปุ่มลอยด้านล่างพร้อมปุ่ม + บันทึกเหตุการณ์ยกสูงตรงกลาง (ผสานแนว Orbix + Floating Dock)
 * รองรับทั้งคลิก ชี้เมาส์ และลากนิ้วผ่านบนมือถือเพื่อดูชื่อปุ่มพร้อมขยายขนาด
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

  // รองรับการเอานิ้วแตะค้างแล้วลากผ่านปุ่มบนมือถือ ให้ขยายและแสดงชื่อปุ่มที่นิ้วทับอยู่จริง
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
      className="no-print fixed bottom-[max(0.8rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-16px)]"
    >
      <div
        onMouseLeave={() => setHoveredIdx(null)}
        onTouchMove={handleTouchMove}
        onTouchEnd={() => window.setTimeout(() => setHoveredIdx(null), 220)}
        className="floating-panel rounded-[22px] border border-subtle px-2 py-1.5 sm:px-3 sm:py-2 flex items-end gap-1 sm:gap-2"
      >
        {items.map((item, idx) => {
          const Icon = item.icon;
          const isActive = item.id !== 'log' && activeTab === item.id;
          const isHovered = hoveredIdx === idx;
          const isNeighbor = hoveredIdx !== null && Math.abs(hoveredIdx - idx) === 1;

          const transformStyle = item.primary
            ? isHovered
              ? 'translateY(-6px) scale(1.12)'
              : 'translateY(0) scale(1)'
            : isHovered
              ? 'translateY(-9px) scale(1.2)'
              : isNeighbor
                ? 'translateY(-3px) scale(1.07)'
                : 'translateY(0) scale(1)';

          const iconScaleStyle = isHovered ? 'scale(1.12)' : 'scale(1)';

          return (
            <div key={item.id} className="relative flex flex-col items-center">
              {/* ป้ายชื่อปุ่มลอยขึ้นมาด้านบนตอนชี้หรือวางนิ้ว */}
              {isHovered && (
                <div
                  role="tooltip"
                  className={`dock-tooltip-enter pointer-events-none absolute left-1/2 px-2.5 py-1 rounded-full bg-ink text-canvas text-[12px] font-semibold leading-[1.35] whitespace-nowrap shadow-lg z-20 ${
                    item.primary ? 'bottom-[calc(100%+26px)]' : 'bottom-[calc(100%+16px)]'
                  }`}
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
                className={`dock-btn relative rounded-full flex items-center justify-center shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
                  item.primary
                    ? 'dock-primary-raised -mt-5 mx-0.5 w-[50px] h-[50px] sm:w-[54px] sm:h-[54px] bg-accent text-on-accent hover:bg-accent-hover active:scale-95'
                    : isActive
                      ? 'w-[40px] h-[40px] sm:w-[44px] sm:h-[44px] bg-accent-soft text-on-accent-soft border border-accent/45 shadow-xs'
                      : 'w-[40px] h-[40px] sm:w-[44px] sm:h-[44px] bg-canvas/85 text-ink-secondary border border-subtle hover:text-ink hover:border-strong'
                }`}
              >
                <span className="dock-icon flex items-center justify-center" style={{ transform: iconScaleStyle }}>
                  <Icon
                    className={
                      item.primary
                        ? 'w-[22px] h-[22px] sm:w-[24px] sm:h-[24px]'
                        : 'w-[18px] h-[18px] sm:w-[19px] sm:h-[19px]'
                    }
                    strokeWidth={item.primary ? 2.5 : isActive ? 2.15 : 1.8}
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
