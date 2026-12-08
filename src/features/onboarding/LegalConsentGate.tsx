import { lazy, Suspense, useEffect, useState } from 'react';
import {
  CURRENT_CONSENT_VERSION,
  type ConsentRecord,
  type Language,
} from '../../types/incident';
import { AnimatedCheck } from '../../components/ui/AnimatedCheck';
import { formatDateShort, formatTimeShort } from '../../lib/format';
import { playSuccessSound, playTapSound } from '../../lib/sound';
import { useI18n } from '../../i18n';

const LazyGlossaryView = lazy(() =>
  import('../glossary/GlossaryView').then((m) => ({ default: m.GlossaryView }))
);
const LazyLegalReferenceView = lazy(() =>
  import('../legal/LegalReferenceView').then((m) => ({ default: m.LegalReferenceView }))
);

interface LegalConsentGateProps {
  open: boolean;
  /** true เมื่อผู้ใช้กดเข้ามาทบทวนย้อนหลังจากหน้า Settings */
  reviewMode?: boolean;
  existingConsent: ConsentRecord | null;
  onAccept: (record: ConsentRecord) => void;
  onCloseReview?: () => void;
  onChangeLang: (lang: Language) => void;
}

interface ConsentItemSpec {
  id: 'local_first' | 'evidence_medical' | 'good_faith' | 'export_responsibility';
  titleTh: string;
  titleEn: string;
  bodyTh: string;
  bodyEn: string;
}

const CONSENT_ITEMS: readonly ConsentItemSpec[] = [
  {
    id: 'local_first',
    titleTh: '1. การทำงานแบบ Local-First & สิทธิ์อุปกรณ์',
    titleEn: '1. Local-First Storage & Device Permissions',
    bodyTh:
      'รับทราบว่าแอปเก็บข้อมูล หลักฐาน และภาพถ่ายไว้บนเครื่องผู้ใช้เท่านั้น ไม่ส่งขึ้นเซิร์ฟเวอร์กลาง (ยกเว้นการดึงค่าฝุ่น ลม และจุดความร้อนจากแหล่งสาธารณะ) และจะขอสิทธิ์กล้องหรือพิกัด GPS เฉพาะเมื่อผู้ใช้กดบันทึกด้วยตนเอง',
    bodyEn:
      'I understand all logs, evidence, and photos stay solely on this device with no central server (except public air/wind/hotspot fetches), and camera/GPS permissions are only requested when I actively record.',
  },
  {
    id: 'evidence_medical',
    titleTh: '2. ขอบเขตหลักฐานและข้อจำกัดทางการแพทย์',
    titleEn: '2. Evidence Scope & Medical Disclaimer',
    bodyTh:
      'รับทราบว่าค่าฝุ่นและคำแนะนำอาการสุขภาพเป็นข้อมูลประกอบเบื้องต้น ไม่ใช่คำวินิจฉัยทางการแพทย์ และรหัส SHA-256 รวมถึงเอกสาร A4 เป็นเครื่องมือช่วยรวบรวมหลักฐานภาคประชาชน ไม่ใช่เอกสารรับรองจากหน่วยงานรัฐ',
    bodyEn:
      'I understand air readings and symptom guidance are informational only (not medical diagnoses), and SHA-256 hashes/A4 dossiers are citizen-compiled tools, not government-certified documents.',
  },
  {
    id: 'good_faith',
    titleTh: '3. การบันทึกหลักฐานโดยสุจริตและไม่ละเมิดผู้อื่น',
    titleEn: '3. Good-Faith Factual Recording & Non-Infringement',
    bodyTh:
      'ตกลงบันทึกเฉพาะข้อเท็จจริงโดยสุจริต ไม่แจ้งความเท็จ ไม่ถ่ายติดใบหน้าบุคคล ป้ายทะเบียนรถ หรือบุกรุกพื้นที่ส่วนบุคคลโดยไม่ได้รับอนุญาต',
    bodyEn:
      'I agree to record only truthful observations in good faith, without false reporting, capturing identifiable faces/license plates, or trespassing onto private property.',
  },
  {
    id: 'export_responsibility',
    titleTh: '4. ความรับผิดชอบในการส่งต่อข้อมูล',
    titleEn: '4. User Responsibility When Exporting or Sharing',
    bodyTh:
      'รับทราบว่าเมื่อกดส่งออกไฟล์ PDF ภาพสรุป หรือไฟล์ชุมชน .json ผู้ใช้เป็นผู้ตรวจสอบ ตัดสินใจ และรับผิดชอบในการส่งมอบข้อมูลให้หน่วยงานหรือผู้อื่นด้วยตนเอง',
    bodyEn:
      'I understand that whenever I export a PDF, share card, or community .json file, I am solely responsible for reviewing and deciding whom to send it to.',
  },
] as const;

export function LegalConsentGate({
  open,
  reviewMode = false,
  existingConsent,
  onAccept,
  onCloseReview,
  onChangeLang,
}: LegalConsentGateProps) {
  const { lang } = useI18n();
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [subView, setSubView] = useState<'consent' | 'legal' | 'glossary'>('consent');

  useEffect(() => {
    if (!open) return;
    setSubView('consent');
    if (reviewMode && existingConsent) {
      setCheckedMap({
        local_first: true,
        evidence_medical: true,
        good_faith: true,
        export_responsibility: true,
      });
    } else {
      setCheckedMap({
        local_first: false,
        evidence_medical: false,
        good_faith: false,
        export_responsibility: false,
      });
    }
  }, [open, reviewMode, existingConsent]);

  useEffect(() => {
    if (!open || !reviewMode || !onCloseReview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (subView !== 'consent') setSubView('consent');
        else onCloseReview();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, reviewMode, onCloseReview, subView]);

  if (!open) return null;

  const checkedCount = CONSENT_ITEMS.filter((item) => Boolean(checkedMap[item.id])).length;
  const allChecked = checkedCount === CONSENT_ITEMS.length;

  const toggleItem = (id: string) => {
    if (reviewMode) return;
    playTapSound();
    setCheckedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleConfirm = () => {
    if (!allChecked) return;
    playSuccessSound();
    onAccept({
      consentVersion: CURRENT_CONSENT_VERSION,
      acceptedAt: new Date().toISOString(),
    });
  };

  return (
    <div
      className="no-print fixed inset-0 z-[70] bg-canvas flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={
        lang === 'th'
          ? 'ข้อตกลงและการรับทราบเงื่อนไขก่อนเข้าใช้งาน AIRTRACE'
          : 'AIRTRACE Pre-Entry Legal Consent'
      }
    >
      <div
        className={`${reviewMode ? 'modal-panel-enter ' : ''}w-full max-w-[700px] max-h-[calc(100dvh-24px)] sm:max-h-[calc(100dvh-40px)] rounded-[18px] bg-card border border-strong flex flex-col overflow-hidden surface-card`}
      >
        {/* Header */}
        <header className="px-4 sm:px-6 py-4 border-b border-subtle bg-canvas/70 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            {subView !== 'consent' ? (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setSubView('consent');
                }}
                className="min-h-[38px] px-2.5 py-1.5 rounded-[9px] bg-card border border-subtle hover:bg-muted text-ink text-[12.5px] font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <svg viewBox="0 0 20 20" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
                  <path
                    d="M12.5 5L7.5 10l5 5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>{lang === 'th' ? 'กลับหน้าเงื่อนไข' : 'Back'}</span>
              </button>
            ) : (
              <div className="w-10 h-10 rounded-[11px] bg-accent flex items-center justify-center shrink-0">
                {/* Inline SVG AIRTRACE Shield Emblem */}
                <svg viewBox="0 0 24 24" className="w-5 h-5 text-on-accent" fill="none" aria-hidden="true">
                  <path
                    d="M12 3L4.5 6.3v5.2c0 4.6 3.1 7.8 7.5 9.2 4.4-1.4 7.5-4.6 7.5-9.2V6.3L12 3Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M8.8 12.1l2.2 2.2 4.4-4.5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[16px] sm:text-[17px] font-bold text-ink leading-[1.35]">
                  {subView === 'legal'
                    ? lang === 'th'
                      ? 'กฎหมายไทยที่เกี่ยวข้อง'
                      : 'Thai Legal Reference'
                    : subView === 'glossary'
                      ? lang === 'th'
                        ? 'คลังคำศัพท์เฉพาะทาง'
                        : 'Technical & Scientific Glossary'
                      : lang === 'th'
                        ? 'รับทราบเงื่อนไขและข้อตกลงก่อนใช้งาน AIRTRACE'
                        : 'Terms & Legal Consent Before Using AIRTRACE'}
                </h1>
                {subView === 'consent' && (
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-[6px] bg-accent-soft text-on-accent-soft font-semibold">
                    v{CURRENT_CONSENT_VERSION}
                  </span>
                )}
              </div>
              <p className="text-[12.5px] text-ink-secondary mt-0.5 leading-[1.45]">
                {subView === 'consent'
                  ? reviewMode && existingConsent
                    ? lang === 'th'
                      ? `ยอมรับเงื่อนไขเวอร์ชัน ${existingConsent.consentVersion} เมื่อ ${formatDateShort(existingConsent.acceptedAt, lang)} ${formatTimeShort(existingConsent.acceptedAt, lang)}`
                      : `Accepted v${existingConsent.consentVersion} on ${formatDateShort(existingConsent.acceptedAt, lang)} ${formatTimeShort(existingConsent.acceptedAt, lang)}`
                    : lang === 'th'
                      ? 'โปรดอ่านและติ๊กยืนยันครบทั้ง 4 ข้อเพื่อความถูกต้องตามกฎหมายและความปลอดภัยของคุณ'
                      : 'Please review and confirm all 4 items for legal safety and privacy clarity.'
                  : lang === 'th'
                    ? 'อ่านข้อมูลประกอบได้ทันทีแล้วกดย้อนกลับเพื่อยืนยันเงื่อนไขเข้าใช้งาน'
                    : 'Review reference information, then return to complete consent.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* สลับภาษา TH / EN ได้ตั้งแต่หน้า Consent */}
            <div className="inline-grid grid-cols-2 p-0.5 rounded-[8px] bg-muted border border-subtle">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onChangeLang('th');
                }}
                className={`min-h-[30px] px-2 rounded-[6px] font-mono text-[11px] font-bold ${
                  lang === 'th' ? 'bg-card text-ink shadow-xs' : 'text-ink-secondary'
                }`}
              >
                TH
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onChangeLang('en');
                }}
                className={`min-h-[30px] px-2 rounded-[6px] font-mono text-[11px] font-bold ${
                  lang === 'en' ? 'bg-card text-ink shadow-xs' : 'text-ink-secondary'
                }`}
              >
                EN
              </button>
            </div>

            {reviewMode && onCloseReview && (
              <button
                type="button"
                onClick={onCloseReview}
                aria-label={lang === 'th' ? 'ปิดหน้าต่าง' : 'Close'}
                className="w-9 h-9 rounded-full bg-muted hover:bg-subtle text-ink flex items-center justify-center"
              >
                <svg viewBox="0 0 20 20" className="w-4 h-4" fill="none" aria-hidden="true">
                  <path
                    d="M5.5 5.5l9 9M14.5 5.5l-9 9"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {subView === 'legal' ? (
            <Suspense
              fallback={
                <div className="py-10 text-center text-[13px] text-ink-secondary">
                  {lang === 'th' ? 'กำลังเปิดคลังกฎหมายไทย...' : 'Loading Thai Legal Reference...'}
                </div>
              }
            >
              <LazyLegalReferenceView compact />
            </Suspense>
          ) : subView === 'glossary' ? (
            <Suspense
              fallback={
                <div className="py-10 text-center text-[13px] text-ink-secondary">
                  {lang === 'th' ? 'กำลังเปิดคลังคำศัพท์...' : 'Loading Technical Glossary...'}
                </div>
              }
            >
              <LazyGlossaryView compact />
            </Suspense>
          ) : (
            <div className="flex flex-col gap-3">
              {/* ปุ่มลิงก์เปิดอ่านกฎหมายไทยและคลังคำศัพท์ได้ทันทีจากหน้านี้ */}
              <div className="rounded-[12px] bg-canvas border border-subtle p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-ink-secondary">
                  {lang === 'th'
                    ? 'ต้องการตรวจสอบข้อมูลอ้างอิงเพิ่มเติมก่อนกดยอมรับ?'
                    : 'Review supporting references before accepting:'}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setSubView('legal');
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[12px] font-semibold text-on-accent-soft"
                  >
                    <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
                      <path
                        d="M9 2.5v13M4.5 15.5h9M3.5 6.5h11M5 6.5L3 11h4L5 6.5ZM13 6.5L11 11h4l-2-4.5Z"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>{lang === 'th' ? 'กฎหมายไทยที่เกี่ยวข้อง' : 'Thai Legal Reference'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setSubView('glossary');
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[12px] font-semibold text-ink"
                  >
                    <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
                      <path
                        d="M3.5 4.2A1.7 1.7 0 0 1 5.2 2.5H15v13H5.2A1.7 1.7 0 0 0 3.5 17V4.2ZM3.5 14.2c0-.9.8-1.7 1.7-1.7H15"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>{lang === 'th' ? 'คลังคำศัพท์เฉพาะทาง' : 'Technical Glossary'}</span>
                  </button>
                </div>
              </div>

              {/* 4 Mandatory Consent Checkboxes */}
              <div className="flex flex-col gap-2.5">
                {CONSENT_ITEMS.map((item) => {
                  const checked = Boolean(checkedMap[item.id]);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      disabled={reviewMode}
                      onClick={() => toggleItem(item.id)}
                      className={`w-full rounded-[12px] border p-3.5 text-left flex items-start gap-3 transition-colors ${
                        checked
                          ? 'bg-accent-soft/55 border-accent/50'
                          : 'bg-card border-subtle hover:bg-muted/60'
                      } ${reviewMode ? 'cursor-default' : 'cursor-pointer active:scale-[0.995]'}`}
                    >
                      <span className="mt-0.5 shrink-0">
                        <AnimatedCheck checked={checked} size="sm" />
                      </span>
                      <span className="min-w-0 flex-1 flex flex-col gap-1">
                        <span className="text-[13.5px] font-bold text-ink leading-[1.4]">
                          {lang === 'th' ? item.titleTh : item.titleEn}
                        </span>
                        <span className="text-[12.5px] leading-[1.6] text-ink-secondary">
                          {lang === 'th' ? item.bodyTh : item.bodyEn}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <footer className="px-4 sm:px-6 py-3.5 border-t border-subtle bg-canvas/70 flex flex-col gap-2 shrink-0">
          {subView !== 'consent' ? (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setSubView('consent');
              }}
              className="w-full min-h-[44px] px-4 py-2 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover text-[14px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <svg viewBox="0 0 20 20" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
                <path
                  d="M12.5 5L7.5 10l5 5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>
                {lang === 'th'
                  ? 'กลับหน้ายืนยันเงื่อนไขก่อนเข้าใช้งาน'
                  : 'Return to Consent Checklist'}
              </span>
            </button>
          ) : reviewMode ? (
            <button
              type="button"
              onClick={onCloseReview}
              className="w-full min-h-[44px] px-4 py-2 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover text-[14px] font-semibold"
            >
              {lang === 'th' ? 'ปิดหน้าต่างทบทวนเงื่อนไข' : 'Close Review'}
            </button>
          ) : (
            <>
              <div className="flex items-center justify-between text-[12px] text-ink-secondary">
                <span>
                  {lang === 'th'
                    ? 'บันทึกการยอมรับไว้ในเครื่องของคุณเท่านั้น (Local-First)'
                    : 'Your acceptance is stored locally on this device only'}
                </span>
                <span className="font-mono font-bold text-ink tabular-nums">
                  {checkedCount} / {CONSENT_ITEMS.length}
                </span>
              </div>
              <button
                type="button"
                disabled={!allChecked}
                onClick={handleConfirm}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.99] text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 transition-transform duration-100"
              >
                <svg viewBox="0 0 20 20" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
                  <path
                    d="M4.5 10.5l3.5 3.5 7.5-7.5"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>
                  {lang === 'th'
                    ? 'รับทราบและยอมรับเพื่อเข้าใช้งาน AIRTRACE'
                    : 'Acknowledge & Accept to Enter AIRTRACE'}
                </span>
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
