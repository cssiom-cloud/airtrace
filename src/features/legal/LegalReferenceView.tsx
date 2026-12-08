import { useMemo, useState } from 'react';
import {
  LEGAL_CATEGORIES,
  LEGAL_DISCLAIMER_EN,
  LEGAL_DISCLAIMER_TH,
  LEGAL_REFERENCES,
  type LegalCategoryId,
} from './legalData';
import { useI18n } from '../../i18n';
import { playTapSound } from '../../lib/sound';

interface LegalReferenceViewProps {
  compact?: boolean;
}

function LegalDisclaimerBanner({ lang }: { lang: 'th' | 'en' }) {
  return (
    <div
      role="note"
      className="rounded-[12px] bg-warn-bg/75 border border-warn-dot/45 px-3.5 py-2.5 flex items-start gap-2.5 text-[12.5px] leading-[1.55] text-warn-fg"
    >
      {/* Inline SVG Alert Icon (Zero Emoji) */}
      <svg
        viewBox="0 0 20 20"
        className="w-4 h-4 shrink-0 mt-0.5"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M10 3.2L17.5 16.2H2.5L10 3.2Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <line x1="10" y1="8" x2="10" y2="12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="10" cy="14.3" r="0.9" fill="currentColor" />
      </svg>
      <p className="font-medium">
        {lang === 'th' ? LEGAL_DISCLAIMER_TH : LEGAL_DISCLAIMER_EN}
      </p>
    </div>
  );
}

export function LegalReferenceView({ compact = false }: LegalReferenceViewProps) {
  const { lang } = useI18n();
  const [activeCategory, setActiveCategory] = useState<'all' | LegalCategoryId>('all');

  const filtered = useMemo(() => {
    if (activeCategory === 'all') return LEGAL_REFERENCES;
    return LEGAL_REFERENCES.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  const catLabel = (id: LegalCategoryId) => {
    const found = LEGAL_CATEGORIES.find((c) => c.id === id);
    return found ? (lang === 'th' ? found.labelTh : found.labelEn) : id;
  };

  return (
    <section className={`panel-enter flex flex-col ${compact ? 'gap-3' : 'gap-4'}`}>
      {!compact && (
        <header className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-[18px] font-bold text-ink leading-[1.45]">
              {lang === 'th' ? 'คลังกฎหมายไทยที่เกี่ยวข้อง' : 'Thai Legal Reference'}
            </h2>
            <p className="text-[13px] text-ink-secondary mt-0.5 leading-[1.55]">
              {lang === 'th'
                ? 'สรุปสิทธิการร้องเรียน กฎหมายควบคุมมลพิษ พยานหลักฐานดิจิทัล และข้อควรระวังของผู้แจ้งตามบทบัญญัติไทย'
                : 'Key Thai statutory provisions on citizen environmental rights, nuisance control, digital evidence, and reporter safeguards.'}
            </p>
          </div>
          <span className="font-mono text-[12px] px-2.5 py-1 rounded-[8px] bg-accent-soft text-on-accent-soft font-semibold tabular-nums">
            {LEGAL_REFERENCES.length} {lang === 'th' ? 'บทบัญญัติ' : 'statutes'}
          </span>
        </header>
      )}

      {/* Disclaimer ชัดเจนด้านบนหน้า */}
      <LegalDisclaimerBanner lang={lang} />

      {/* Category Filter Tabs */}
      <div className="surface-card rounded-[14px] border border-subtle p-2.5 flex flex-wrap gap-1.5" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeCategory === 'all'}
          onClick={() => {
            playTapSound();
            setActiveCategory('all');
          }}
          className={`min-h-[34px] px-3 py-1 rounded-[8px] border text-[12px] font-semibold transition-colors ${
            activeCategory === 'all'
              ? 'bg-ink text-canvas border-ink'
              : 'bg-card text-ink border-subtle hover:bg-muted'
          }`}
        >
          {lang === 'th' ? `ทั้งหมด (${LEGAL_REFERENCES.length})` : `All (${LEGAL_REFERENCES.length})`}
        </button>

        {LEGAL_CATEGORIES.map((cat) => {
          const active = activeCategory === cat.id;
          const cnt = LEGAL_REFERENCES.filter((r) => r.category === cat.id).length;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                playTapSound();
                setActiveCategory(cat.id);
              }}
              className={`min-h-[34px] px-3 py-1 rounded-[8px] border text-[12px] font-semibold transition-colors ${
                active
                  ? cat.id === 'caution'
                    ? 'bg-warn-bg text-warn-fg border-warn-dot/50'
                    : 'bg-accent-soft text-on-accent-soft border-accent/45'
                  : 'bg-card text-ink border-subtle hover:bg-muted'
              }`}
            >
              {lang === 'th' ? `${cat.labelTh} (${cnt})` : `${cat.labelEn} (${cnt})`}
            </button>
          );
        })}
      </div>

      {/* Statutory Reference Cards */}
      <div className={`grid grid-cols-1 ${compact ? '' : 'lg:grid-cols-2'} gap-3`}>
        {filtered.map((item) => (
          <article
            key={item.id}
            className={`surface-card rounded-[14px] border p-4 flex flex-col gap-3 ${
              item.isCaution ? 'border-warn-dot/45' : 'border-subtle'
            }`}
          >
            <header className="flex items-start justify-between gap-2 border-b border-subtle pb-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded-[6px] font-mono text-[11.5px] font-bold ${
                      item.isCaution
                        ? 'bg-warn-bg text-warn-fg border border-warn-dot/35'
                        : 'bg-accent-soft text-on-accent-soft border border-accent/25'
                    }`}
                  >
                    {lang === 'th' ? item.sectionLabelTh : item.sectionLabelEn}
                  </span>
                  <span className="text-[11px] font-semibold text-ink-muted">
                    {catLabel(item.category)}
                  </span>
                </div>
                <h3 className="text-[14.5px] font-bold text-ink leading-[1.4] mt-1.5">
                  {lang === 'th' ? item.lawTitleTh : item.lawTitleEn}
                </h3>
              </div>
            </header>

            <p className="text-[13px] leading-[1.65] text-ink">
              {lang === 'th' ? item.summaryTh : item.summaryEn}
            </p>

            <div className="rounded-[10px] bg-canvas border border-subtle p-3 flex flex-col gap-1 mt-auto">
              <span className="text-[11.5px] font-bold text-on-accent-soft">
                {lang === 'th'
                  ? 'การออกแบบรองรับใน AIRTRACE & ข้อปฏิบัติ'
                  : 'AIRTRACE Design Alignment & Guidance'}
              </span>
              <p className="text-[12.5px] leading-[1.58] text-ink-secondary">
                {lang === 'th' ? item.airtracePracticeTh : item.airtracePracticeEn}
              </p>
            </div>
          </article>
        ))}
      </div>

      {/* Disclaimer ชัดเจนด้านล่างหน้า */}
      <LegalDisclaimerBanner lang={lang} />
    </section>
  );
}
