import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Language } from '../types/incident';
import { th, type TranslationDict, type TranslationKey } from './th';
import { en } from './en';

interface I18nContextValue {
  lang: Language;
  t: (key: TranslationKey) => string;
  dict: TranslationDict;
  langTransitionTick: number;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'th',
  t: (key) => th[key],
  dict: th,
  langTransitionTick: 0,
});

export function I18nProvider({
  lang,
  children,
}: {
  lang: Language;
  children: ReactNode;
}) {
  const dict = lang === 'en' ? en : th;
  const prevLangRef = useRef<Language>(lang);
  const [langTransitionTick, setLangTransitionTick] = useState(0);
  const [badgeVisible, setBadgeVisible] = useState(false);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === 'th'
        ? 'AIRTRACE — บันทึกหลักฐานมลพิษทางอากาศ'
        : 'AIRTRACE — Citizen Air Pollution Evidence';

    if (prevLangRef.current !== lang) {
      prevLangRef.current = lang;
      setLangTransitionTick((n) => n + 1);

      const prefersReduced =
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (!prefersReduced) {
        document.documentElement.classList.remove('lang-morph');
        // บังคับ reflow เพื่อให้ CSS animation เล่นใหม่ทุกครั้งที่กดสลับภาษา
        void document.documentElement.offsetWidth;
        document.documentElement.classList.add('lang-morph');
        setBadgeVisible(true);

        const t1 = window.setTimeout(() => {
          document.documentElement.classList.remove('lang-morph');
        }, 280);
        const t2 = window.setTimeout(() => {
          setBadgeVisible(false);
        }, 900);

        return () => {
          window.clearTimeout(t1);
          window.clearTimeout(t2);
        };
      }
    }
  }, [lang]);

  return (
    <I18nContext.Provider
      value={{
        lang,
        dict,
        t: (key) => dict[key],
        langTransitionTick,
      }}
    >
      {children}
      {badgeVisible && (
        <div
          aria-live="polite"
          className="no-print lang-badge-pop fixed top-[70px] left-1/2 -translate-x-1/2 z-[9500] pointer-events-none px-3.5 py-1.5 rounded-full bg-ink text-canvas text-[11px] font-semibold shadow-lg flex items-center gap-2"
        >
          <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-canvas/20">
            {lang.toUpperCase()}
          </span>
          <span>{lang === 'th' ? 'เปลี่ยนเป็นภาษาไทยแล้ว' : 'Switched to English'}</span>
        </div>
      )}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
