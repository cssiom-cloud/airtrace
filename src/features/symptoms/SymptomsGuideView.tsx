import { useMemo, useState } from 'react';
import {
  HeartPulse,
  PhoneCall,
  Search,
  ShieldAlert,
  Ban,
  CheckCircle2,
  Plus,
  Image as ImageIcon,
  Shield,
  Wind,
  Home,
  Activity,
} from 'lucide-react';
import {
  POLLUTION_CATEGORIES,
  type PollutionCategory,
} from '../../types/incident';
import { SYMPTOM_GUIDES, type SymptomUrgency } from './symptomsData';
import { CATEGORY_MAP } from '../../lib/categories';
import { MultiFilterBar } from '../../components/ui/MultiFilterBar';
import { AnimatedCheck } from '../../components/ui/AnimatedCheck';
import { useI18n } from '../../i18n';
import { playTapSound } from '../../lib/sound';

interface SymptomsGuideViewProps {
  onOpenLogWithSymptom: (symptomKey?: string) => void;
}

export function SymptomsGuideView({ onOpenLogWithSymptom }: SymptomsGuideViewProps) {
  const { t, lang } = useI18n();
  const [query, setQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<PollutionCategory[]>([]);
  const [urgentOnly, setUrgentOnly] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SYMPTOM_GUIDES.filter((item) => {
      if (urgentOnly && item.urgency !== 'urgent') return false;
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.some((c) => item.relatedPollution.includes(c))
      ) {
        return false;
      }
      if (q) {
        const hay = `${item.titleTh} ${item.titleEn} ${item.shortDescTh} ${item.shortDescEn} ${item.immediateStepsTh.join(
          ' '
        )}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [query, selectedCategories, urgentOnly]);

  const urgencyMeta: Record<SymptomUrgency, { labelTh: string; labelEn: string; className: string }> = {
    mild: {
      labelTh: 'ดูแลเบื้องต้นเองได้',
      labelEn: 'Home self-care',
      className: 'bg-good-bg text-good-fg',
    },
    moderate: {
      labelTh: 'ควรป้องกันและสังเกตอาการ',
      labelEn: 'Monitor closely',
      className: 'bg-warn-bg text-warn-fg',
    },
    urgent: {
      labelTh: 'อาการเตือนสำคัญ / รีบออกจากพื้นที่',
      labelEn: 'Urgent — leave area',
      className: 'bg-danger-bg text-danger-fg',
    },
  };

  const categoryOptions = POLLUTION_CATEGORIES.map((cat) => ({
    value: cat,
    label: t(CATEGORY_MAP[cat].shortKey),
    dotClass: CATEGORY_MAP[cat].barClass,
  }));

  return (
    <section className="panel-enter flex flex-col gap-4">
      {/* Banner ฉุกเฉิน 1669 */}
      <div className="surface-card rounded-[18px] border border-subtle p-4 lg:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-[12px] bg-danger-bg text-danger-fg flex items-center justify-center shrink-0">
            <HeartPulse className="w-5 h-5" strokeWidth={2} />
          </div>
          <div>
            <h2 className="text-[16px] font-bold text-ink leading-[1.4]">
              {t('pageTitleSymptoms')}
            </h2>
            <p className="text-[13px] leading-[1.6] text-ink-secondary mt-0.5">
              {lang === 'th'
                ? 'แนวทางปฏิบัติเบื้องต้นเมื่อเจอฝุ่น ควัน หรือกลิ่นสารเคมี ไม่ใช่คำวินิจฉัยแพทย์ หากหายใจติดขัดให้รีบขอความช่วยเหลือทันที'
                : 'Practical first-response guide for smoke, dust, or fume exposure. Seek emergency care immediately if breathing is difficult.'}
            </p>
          </div>
        </div>

        <a
          href="tel:1669"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[10px] bg-danger-solid text-on-danger hover:opacity-90 active:scale-[0.97] text-[13px] font-semibold shrink-0"
        >
          <PhoneCall className="w-4 h-4" strokeWidth={2} />
          <span>{t('healthCall1669')}</span>
        </a>
      </div>

      {/* IQAir-inspired Unified 4-Rule Protection Strip (Anti-Card-Soup) */}
      <div className="surface-card rounded-[18px] border border-subtle grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-subtle overflow-hidden">
        {[
          {
            icon: Shield,
            tone: 'bg-accent-soft text-on-accent-soft',
            titleTh: 'สวมหน้ากาก N95',
            titleEn: 'Wear N95 mask',
            subTh: 'แนบสันจมูกเมื่อออกนอกบ้าน',
            subEn: 'Fitted seal outdoors',
          },
          {
            icon: Home,
            tone: 'bg-warn-bg text-warn-fg',
            titleTh: 'ปิดประตู-หน้าต่าง',
            titleEn: 'Close windows',
            subTh: 'ลดควันไหลเข้าจากด้านต้นลม',
            subEn: 'Block upwind smoke',
          },
          {
            icon: Wind,
            tone: 'bg-good-bg text-good-fg',
            titleTh: 'งดออกแรงกลางแจ้ง',
            titleEn: 'Limit outdoor activity',
            subTh: 'หลีกเลี่ยงช่วงค่าฝุ่นสูงหรือมีควัน',
            subEn: 'Pause exertion in haze',
          },
          {
            icon: Activity,
            tone: 'bg-danger-bg text-danger-fg',
            titleTh: 'เฝ้าระวังกลุ่มเสี่ยง',
            titleEn: 'Watch sensitive groups',
            subTh: 'เด็ก ผู้สูงอายุ และผู้มีโรคหอบหืด',
            subEn: 'Children, elderly, asthma',
          },
        ].map((rule, idx) => {
          const Icon = rule.icon;
          return (
            <div
              key={rule.titleEn}
              className={`p-3.5 flex items-start gap-2.5 min-w-0 ${
                idx % 2 === 1 ? 'border-l border-subtle lg:border-l-0' : ''
              } ${idx >= 2 ? 'border-t border-subtle lg:border-t-0' : ''}`}
            >
              <div className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${rule.tone}`}>
                <Icon className="w-4 h-4" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold text-ink leading-[1.45]">
                  {lang === 'th' ? rule.titleTh : rule.titleEn}
                </div>
                <div className="text-[12px] text-ink-secondary leading-[1.55] mt-0.5">
                  {lang === 'th' ? rule.subTh : rule.subEn}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Search & Multi-Select Filter */}
      <div className="surface-card rounded-[16px] border border-subtle p-3.5 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lang === 'th'
                  ? 'ค้นหาอาการ เช่น แสบตา, ไอ, เวียนหัว, ผื่นคัน...'
                  : 'Search symptoms, e.g. eyes, cough, dizzy...'
              }
              className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-[10px] bg-canvas border border-subtle text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
            />
          </div>

          <button
            type="button"
            role="checkbox"
            aria-checked={urgentOnly}
            onClick={() => {
              playTapSound();
              setUrgentOnly((prev) => !prev);
            }}
            className={`inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-[10px] border text-[13px] font-semibold active:scale-[0.97] ${
              urgentOnly
                ? 'bg-danger-bg text-danger-fg border-danger-solid/40'
                : 'bg-card text-ink border-subtle hover:bg-muted'
            }`}
          >
            <AnimatedCheck checked={urgentOnly} size="sm" />
            <span>{lang === 'th' ? 'เฉพาะอาการรุนแรง' : 'Urgent only'}</span>
          </button>
        </div>

        <MultiFilterBar
          label={lang === 'th' ? 'กรองตามต้นเหตุฝุ่นควัน' : 'Filter by source'}
          options={categoryOptions}
          selected={selectedCategories}
          onChange={setSelectedCategories}
          clearLabel={t('filterClearAll')}
          allLabel={t('catAll')}
          extraCount={(urgentOnly ? 1 : 0) + (query.trim() ? 1 : 0)}
          onClearAll={() => {
            setSelectedCategories([]);
            setUrgentOnly(false);
            setQuery('');
          }}
        />
      </div>

      {/* Symptom Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((item, idx) => {
          const u = urgencyMeta[item.urgency];
          const steps = lang === 'th' ? item.immediateStepsTh : item.immediateStepsEn;
          const avoids = lang === 'th' ? item.avoidStepsTh : item.avoidStepsEn;
          const warns = lang === 'th' ? item.warningSignsTh : item.warningSignsEn;
          const gear = lang === 'th' ? item.recommendedGearTh : item.recommendedGearEn;

          return (
            <article
              key={item.id}
              style={{ animationDelay: `${idx * 45}ms` }}
              className="stagger-card surface-card rounded-[18px] border border-subtle overflow-hidden flex flex-col justify-between"
            >
              <div>
                {/* ช่องรูปประกอบ: แสดงรูปอัตโนมัติทันทีเมื่อฝั่ง GitHub Pro ใส่ imageUrl */}
                {item.imageUrl ? (
                  <figure className="relative h-[200px] bg-muted overflow-hidden border-b border-subtle group">
                    <img
                      src={item.imageUrl}
                      alt={lang === 'th' ? item.imageAltTh : item.imageAltEn}
                      className="w-full h-full object-cover media-frame transition-transform duration-300 group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                    {item.imageCredit && (
                      <figcaption className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-ink/70 text-canvas text-[10px]">
                        {item.imageCredit}
                      </figcaption>
                    )}
                  </figure>
                ) : (
                  <div className="h-[72px] px-4 bg-muted/65 border-b border-subtle flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[12px] font-semibold ${u.className}`}
                    >
                      {lang === 'th' ? u.labelTh : u.labelEn}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                      <ImageIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>{lang === 'th' ? 'พื้นที่รูปประกอบอาการ' : 'Illustration slot'}</span>
                    </span>
                  </div>
                )}

                <div className="p-4 lg:p-5 flex flex-col gap-3.5">
                  <div>
                    {item.imageUrl && (
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-semibold mb-2 ${u.className}`}
                      >
                        {lang === 'th' ? u.labelTh : u.labelEn}
                      </span>
                    )}
                    <h3 className="text-[16px] font-bold text-ink leading-[1.45]">
                      {lang === 'th' ? item.titleTh : item.titleEn}
                    </h3>
                    <p className="text-[13px] leading-[1.6] text-ink-secondary mt-1">
                      {lang === 'th' ? item.shortDescTh : item.shortDescEn}
                    </p>
                  </div>

                  {/* ควรทำทันที */}
                  <div className="rounded-[12px] bg-accent-soft/55 border border-subtle p-3 flex flex-col gap-1.5">
                    <div className="text-[13px] font-bold text-on-accent-soft inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} />
                      <span>{lang === 'th' ? 'ควรทำทันที' : 'What to do right away'}</span>
                    </div>
                    <ul className="flex flex-col gap-1 text-[13px] leading-[1.6] text-ink">
                      {steps.map((s) => (
                        <li key={s} className="flex items-start gap-2">
                          <span className="text-on-accent-soft font-bold">·</span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* ควรหลีกเลี่ยง */}
                  <div className="flex flex-col gap-1">
                    <div className="text-[12px] font-bold text-ink-secondary inline-flex items-center gap-1.5">
                      <Ban className="w-3.5 h-3.5" strokeWidth={2} />
                      <span>{lang === 'th' ? 'สิ่งที่ควรหลีกเลี่ยง' : 'Avoid doing'}</span>
                    </div>
                    <ul className="flex flex-col gap-1 text-[13px] leading-[1.55] text-ink-secondary">
                      {avoids.map((a) => (
                        <li key={a}>· {a}</li>
                      ))}
                    </ul>
                  </div>

                  {/* สัญญาณอันตราย */}
                  <div className="rounded-[10px] bg-danger-bg/75 border border-danger-solid/25 p-3 flex flex-col gap-1">
                    <div className="text-[12px] font-bold text-danger-fg inline-flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 shrink-0" strokeWidth={2} />
                      <span>
                        {lang === 'th'
                          ? 'สัญญาณอันตราย — รีบพบแพทย์'
                          : 'Red flags — seek medical care'}
                      </span>
                    </div>
                    <ul className="flex flex-col gap-1 text-[12px] leading-[1.55] text-danger-fg">
                      {warns.map((w) => (
                        <li key={w}>· {w}</li>
                      ))}
                    </ul>
                  </div>

                  {/* อุปกรณ์แนะนำ + สาเหตุที่เกี่ยวข้อง */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {gear.map((g) => (
                      <span
                        key={g}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[6px] bg-canvas border border-subtle text-[12px] text-ink-secondary"
                      >
                        <Shield className="w-3 h-3 text-on-accent-soft" strokeWidth={2} />
                        {g}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <footer className="px-4 py-3 border-t border-subtle bg-canvas/60 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onOpenLogWithSymptom(item.symptomKey);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-[8px] bg-card border border-subtle hover:bg-muted active:scale-[0.97] text-[13px] font-semibold text-ink"
                >
                  <Plus className="w-4 h-4 text-on-accent-soft" strokeWidth={2} />
                  <span>
                    {lang === 'th' ? 'บันทึกอาการนี้ลงเหตุการณ์' : 'Log with this symptom'}
                  </span>
                </button>

                {item.call1669 && (
                  <a
                    href="tel:1669"
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-[8px] bg-danger-solid text-on-danger text-[12px] font-semibold"
                  >
                    <PhoneCall className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>1669</span>
                  </a>
                )}
              </footer>
            </article>
          );
        })}
      </div>
    </section>
  );
}
