import type { ThemeMode } from '../types/incident';
import { syncNativeStatusBar } from '../platform';

const THEME_STORAGE_KEY = 'airtrace_theme_v1';

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

type DocumentWithVT = Document & {
  startViewTransition?: (cb: () => void) => ViewTransitionLike;
};

export function readInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ถ้าเข้าถึง storage ไม่ได้ ให้ตกกลับไปใช้ธีมสว่าง
  }
  return 'light';
}

export function applyThemeDom(theme: ThemeMode): void {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');

  const themeColor = theme === 'dark' ? '#0F1512' : '#F6F7F5';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', themeColor);

  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ไม่เป็นไรถ้าพื้นที่เก็บเต็ม
  }

  void syncNativeStatusBar(theme);
}

function getOriginPoint(triggerEl?: HTMLElement | null): { x: number; y: number } {
  if (triggerEl) {
    const rect = triggerEl.getBoundingClientRect();
    return {
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2),
    };
  }
  return {
    x: Math.round(window.innerWidth - 40),
    y: 28,
  };
}

// สลับธีมพร้อมแอนิเมชันวงกลมกระจายออกจากปุ่มที่กด ครอบคลุมทั้งคอม มือถือ และ WebView เก่า
export function transitionThemeWithCircle(
  nextTheme: ThemeMode,
  onCommit: (theme: ThemeMode) => void,
  triggerEl?: HTMLElement | null
): void {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const commit = () => {
    applyThemeDom(nextTheme);
    onCommit(nextTheme);
  };

  if (prefersReduced || typeof document === 'undefined') {
    commit();
    return;
  }

  const { x, y } = getOriginPoint(triggerEl);
  const maxRadius = Math.ceil(
    Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    ) + 32
  );

  const doc = document as DocumentWithVT;

  // ทางหลัก: ใช้ View Transitions API ทำให้วงกลมกระจายเห็นเนื้อหาธีมใหม่คมชัดทั้งหน้า
  if (typeof doc.startViewTransition === 'function') {
    document.documentElement.classList.add('theme-transitioning');
    const transition = doc.startViewTransition(() => {
      commit();
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 440,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {
        // กรณีเบราว์เซอร์ยกเลิก transition กลางคัน ธีมถูก commit ไปแล้วจึงปลอดภัย
      });

    transition.finished
      .finally(() => {
        document.documentElement.classList.remove('theme-transitioning');
      });
    return;
  }

  // ทางสำรองสำหรับ WebView มือถือรุ่นเก่าหรือเบราว์เซอร์ที่ยังไม่มี View Transitions API
  const overlay = document.createElement('div');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.style.position = 'fixed';
  overlay.style.inset = '0';
  overlay.style.zIndex = '9999';
  overlay.style.pointerEvents = 'none';
  overlay.style.backgroundColor = nextTheme === 'dark' ? '#0F1512' : '#F6F7F5';
  overlay.style.clipPath = `circle(0px at ${x}px ${y}px)`;
  document.body.appendChild(overlay);

  const expandAnim = overlay.animate(
    [
      { clipPath: `circle(0px at ${x}px ${y}px)` },
      { clipPath: `circle(${maxRadius}px at ${x}px ${y}px)` },
    ],
    {
      duration: 320,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    }
  );

  expandAnim.onfinish = () => {
    commit();
    const fadeAnim = overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 160,
      easing: 'ease-out',
      fill: 'forwards',
    });
    fadeAnim.onfinish = () => overlay.remove();
  };
}
