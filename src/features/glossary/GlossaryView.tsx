import { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import {
  GLOSSARY_CATEGORIES,
  GLOSSARY_ENTRIES,
  type GlossaryCategoryId,
} from './glossaryData';
import { RINGELMANN_SPECS, RingelmannSwatchSvg } from '../../components/ui/RingelmannScalePicker';
import { useI18n } from '../../i18n';
import { playTapSound } from '../../lib/sound';

interface GlossaryViewProps {
  initialQuery?: string;
  compact?: boolean;
}

export function GlossaryView({ initialQuery = '', compact = false }: GlossaryViewProps) {
  const { lang } = useI18n();
  const [query, setQuery] = useState(initialQuery);
  const [activeCategory, setActiveCategory] = useState<'all' | GlossaryCategoryId>('all');

  useEffect(() => {
    if (initialQuery) setQuery(initialQuery);
  }, [initialQuery]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY_ENTRIES.filter((entry) => {
      if (activeCategory !== 'all' && entry.category !== activeCategory) return false;
      if (!q) return true;
      const hay = [
        entry.term,
        entry.termTh,
        entry.plainTh,
        entry.plainEn,
        entry.technicalTh,
        entry.technicalEn,
        entry.reference,
        ...entry.keywords,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [query, activeCategory]);

  const categoryLabel = (id: GlossaryCategoryId) => {
    const found = GLOSSARY_CATEGORIES.find((c) => c.id === id);
    return found ? (lang === 'th' ? found.labelTh : found.labelEn) : id;
  };

  return (
    <section className={`panel-enter flex flex-col ${compact ? 'gap-3' : 'gap-4'}`}>
      {!compact && (
        <header className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-[18px] font-bold text-ink leading-[1.45]">
              {lang === 'th'
                ? 'คลังคำศัพท์เฉพาะทางและคำทับศัพท์'
                : 'Technical & Scientific Glossary'}
            </h2>
            <p className="text-[13px] text-ink-secondary mt-0.5 leading-[1.55]">
              {lang === 'th'
                ? 'อธิบายทุกคำศัพท์ด้านอากาศ ความเป็นส่วนตัว และมาตรฐานหลักฐานแบบ 2 ระดับ (เข้าใจง่าย + นิยามเชิงเทคนิค) ใช้งานได้แม้ไม่มีเน็ต'
                : 'Two-tier plain-language and technical definitions for every air-quality, privacy, and evidence standard used in AIRTRACE.'}
            </p>
          </div>
          <span className="font-mono text-[12px] px-2.5 py-1 rounded-[8px] bg-accent-soft text-on-accent-soft font-semibold tabular-nums">
            {filtered.length} / {GLOSSARY_ENTRIES.length} {lang === 'th' ? 'คำศัพท์' : 'terms'}
          </span>
        </header>
      )}

      {/* Search + Category Filter */}
      <div className="surface-card rounded-[14px] border border-subtle p-3 flex flex-col gap-2.5">
        <div className="relative">
          <Search
            className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.8}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'th'
                ? 'ค้นหาคำศัพท์ เช่น PM2.5, Donut, FIDOL, Ringelmann, SHA-256...'
                : 'Search terms e.g. PM2.5, Donut, FIDOL, Ringelmann, SHA-256...'
            }
            className="w-full min-h-[40px] pl-9 pr-9 py-1.5 rounded-[10px] bg-canvas border border-subtle text-[13.5px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={lang === 'th' ? 'ล้างคำค้นหา' : 'Clear search'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-muted text-ink-secondary flex items-center justify-center"
            >
              <X className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist">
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
            {lang === 'th' ? `ทั้งหมด (${GLOSSARY_ENTRIES.length})` : `All (${GLOSSARY_ENTRIES.length})`}
          </button>
          {GLOSSARY_CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            const cnt = GLOSSARY_ENTRIES.filter((e) => e.category === cat.id).length;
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
                    ? 'bg-accent-soft text-on-accent-soft border-accent/45'
                    : 'bg-card text-ink border-subtle hover:bg-muted'
                }`}
              >
                {lang === 'th' ? `${cat.labelTh} (${cnt})` : `${cat.labelEn} (${cnt})`}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2-Tier Glossary Cards */}
      {filtered.length === 0 ? (
        <div className="surface-card rounded-[14px] border border-subtle p-6 text-center flex flex-col items-center gap-2">
          <p className="text-[13.5px] text-ink-secondary">
            {lang === 'th' ? 'ไม่พบคำศัพท์ที่ตรงกับคำค้นหา' : 'No matching glossary terms found'}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActiveCategory('all');
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-[8px] bg-card border border-subtle text-[12.5px] font-semibold text-ink hover:bg-muted"
          >
            {lang === 'th' ? 'แสดงคำศัพท์ทั้งหมด' : 'Show all terms'}
          </button>
        </div>
      ) : (
        <div className={`grid grid-cols-1 ${compact ? '' : 'lg:grid-cols-2'} gap-3`}>
          {filtered.map((entry) => (
            <article
              key={entry.id}
              className="surface-card rounded-[14px] border border-subtle p-4 flex flex-col gap-3"
            >
              <header className="flex items-start justify-between gap-2 flex-wrap border-b border-subtle pb-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-[15px] font-bold text-ink leading-[1.35]">{entry.term}</h3>
                    {entry.unitOrCode && (
                      <span className="px-2 py-0.5 rounded-[6px] bg-muted border border-subtle font-mono text-[11px] font-semibold text-ink-secondary tabular-nums">
                        {entry.unitOrCode}
                      </span>
                    )}
                  </div>
                  <div className="text-[12.5px] font-medium text-ink-secondary mt-0.5">
                    {entry.termTh}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-[6px] bg-accent-soft text-on-accent-soft text-[11px] font-semibold shrink-0">
                  {categoryLabel(entry.category)}
                </span>
              </header>

              {/* ระดับ 1: เข้าใจง่าย (สำหรับผู้ใช้ทั่วไป) */}
              <div className="rounded-[10px] bg-accent-soft/45 border border-accent/20 p-3 flex flex-col gap-1">
                <span className="text-[11.5px] font-bold text-on-accent-soft">
                  {lang === 'th' ? 'เข้าใจง่าย (สำหรับผู้ใช้ทั่วไป)' : 'Plain Language (General Public)'}
                </span>
                <p className="text-[13px] leading-[1.6] text-ink">
                  {lang === 'th' ? entry.plainTh : entry.plainEn}
                </p>
              </div>

              {/* แถบเทียบภาพ Ringelmann Inline SVG (เฉพาะรายการ Ringelmann Scale) */}
              {entry.hasRingelmannVisual && (
                <div className="grid grid-cols-6 gap-1.5">
                  {RINGELMANN_SPECS.map((spec) => (
                    <div key={spec.level} className="flex flex-col items-center gap-0.5">
                      <RingelmannSwatchSvg level={spec.level} className="w-full h-5" />
                      <span className="font-mono text-[10px] text-ink-secondary tabular-nums">
                        #{spec.level} ({spec.opacityPct}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* ระดับ 2: นิยามเชิงเทคนิค / แหล่งอ้างอิง (สำหรับผู้เชี่ยวชาญและเจ้าหน้าที่) */}
              <div className="rounded-[10px] bg-canvas border border-subtle p-3 flex flex-col gap-1.5">
                <span className="text-[11.5px] font-bold text-ink-secondary">
                  {lang === 'th'
                    ? 'นิยามเชิงเทคนิค / แหล่งอ้างอิง (สำหรับผู้เชี่ยวชาญและเจ้าหน้าที่)'
                    : 'Technical Definition & Reference (Specialists / Officers)'}
                </span>
                <p className="text-[12.5px] leading-[1.6] text-ink-secondary">
                  {lang === 'th' ? entry.technicalTh : entry.technicalEn}
                </p>
                <div className="pt-1 border-t border-subtle/80 text-[11px] font-semibold text-ink-muted">
                  {lang === 'th' ? 'อ้างอิง: ' : 'Ref: '}
                  {entry.reference}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
