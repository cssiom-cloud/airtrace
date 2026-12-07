import { useState } from 'react';
import {
  Crosshair,
  MapPin,
  HeartPulse,
  ShieldCheck,
  Bell,
  ArrowRight,
  ArrowLeft,
  Check,
} from 'lucide-react';
import type { AirStation, HealthGroup, UserLocationSetting } from '../../types/incident';
import { Modal } from '../../components/ui/Modal';
import { AnimatedCheck } from '../../components/ui/AnimatedCheck';
import { HEALTH_PROFILES } from '../../lib/healthProfile';
import { requestAlertNotificationPermission } from '../../platform';
import { playSuccessSound, playTapSound, playToggleSound } from '../../lib/sound';
import { useI18n } from '../../i18n';

interface OnboardingModalProps {
  open: boolean;
  userLocation: UserLocationSetting | null;
  selectedStation: AirStation;
  locatingUser: boolean;
  healthGroup: HealthGroup;
  alertsEnabled: boolean;
  onDetectLocation: () => void;
  onPickLocationOnMap: () => void;
  onChangeHealthGroup: (group: HealthGroup) => void;
  onChangeAlertsEnabled: (enabled: boolean) => void;
  onComplete: () => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const GROUPS: HealthGroup[] = ['general', 'sensitive', 'respiratory'];

export function OnboardingModal({
  open,
  userLocation,
  selectedStation,
  locatingUser,
  healthGroup,
  alertsEnabled,
  onDetectLocation,
  onPickLocationOnMap,
  onChangeHealthGroup,
  onChangeAlertsEnabled,
  onComplete,
  onToast,
}: OnboardingModalProps) {
  const { lang } = useI18n();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const handleSkip = () => {
    playTapSound();
    onComplete();
  };

  const handleFinish = () => {
    playSuccessSound();
    onComplete();
  };

  const handleToggleAlert = async () => {
    const next = !alertsEnabled;
    playToggleSound(next);
    if (next) {
      const granted = await requestAlertNotificationPermission();
      onChangeAlertsEnabled(true);
      onToast(
        granted
          ? lang === 'th'
            ? 'เปิดแจ้งเตือนค่าฝุ่นเรียบร้อย'
            : 'PM2.5 notifications enabled'
          : lang === 'th'
            ? 'เปิดเตือนภายในแอปแล้ว (หากต้องการแจ้งเตือนระบบ ให้อนุญาตในตั้งค่าอุปกรณ์)'
            : 'In-app alerts enabled (allow browser/OS permission for push alerts)',
        'info'
      );
    } else {
      onChangeAlertsEnabled(false);
    }
  };

  const stepTitles: Record<1 | 2 | 3, { th: string; en: string; subTh: string; subEn: string }> = {
    1: {
      th: '1/3 · ตั้งค่าพื้นที่ของคุณ',
      en: '1/3 · Set your general area',
      subTh: 'จับคู่สถานีตรวจวัดใกล้ตัวและดึงค่าฝุ่น PM2.5 จริง (ระบบเบลอพิกัดอัตโนมัติ)',
      subEn: 'Match your nearest monitoring station and live PM2.5 (coordinates are always blurred)',
    },
    2: {
      th: '2/3 · เลือกกลุ่มความเสี่ยงสุขภาพ',
      en: '2/3 · Choose your health sensitivity',
      subTh: 'ปรับเกณฑ์แจ้งเตือนและคำแนะนำให้เหมาะกับคนในบ้าน',
      subEn: 'Tune PM2.5 warning thresholds and guidance for your household',
    },
    3: {
      th: '3/3 · ยืนยันความเป็นส่วนตัว',
      en: '3/3 · Privacy first by design',
      subTh: 'ทุกบันทึกและภาพถ่ายถูกเก็บในเครื่องนี้เท่านั้น ไม่มีบัญชีผู้ใช้และไม่มีเซิร์ฟเวอร์กลาง',
      subEn: 'All records and photos stay on this device — zero accounts, zero central server',
    },
  };

  const meta = stepTitles[step];

  return (
    <Modal
      open={open}
      onClose={handleSkip}
      title={lang === 'th' ? meta.th : meta.en}
      subtitle={lang === 'th' ? meta.subTh : meta.subEn}
      maxWidthClass="lg:max-w-[520px]"
      footer={
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setStep((s) => (s === 3 ? 2 : 1));
                }}
                className="inline-flex items-center gap-1 min-h-[42px] px-3 py-2 rounded-[10px] bg-muted text-ink text-[13px] font-semibold hover:opacity-90"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={2} />
                <span>{lang === 'th' ? 'ย้อนกลับ' : 'Back'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSkip}
                className="min-h-[42px] px-3 py-2 rounded-[10px] text-ink-secondary hover:text-ink text-[13px] font-semibold"
              >
                {lang === 'th' ? 'ข้ามไปก่อน' : 'Skip for now'}
              </button>
            )}
          </div>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setStep((s) => (s === 1 ? 2 : 3));
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover active:scale-[0.98] text-[14px] font-semibold"
            >
              <span>{lang === 'th' ? 'ถัดไป' : 'Next'}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover active:scale-[0.98] text-[14px] font-semibold"
            >
              <Check className="w-4 h-4" strokeWidth={2.2} />
              <span>{lang === 'th' ? 'เริ่มใช้งาน AIRTRACE' : 'Start using AIRTRACE'}</span>
            </button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Progress bar */}
        <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`h-1.5 rounded-full transition-colors duration-200 ${
                n <= step ? 'bg-accent' : 'bg-muted'
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="flex flex-col gap-3">
            <div className="rounded-[14px] bg-card border border-subtle p-3.5 flex flex-col gap-2">
              <div className="text-[12px] font-semibold text-ink-secondary">
                {lang === 'th' ? 'พื้นที่ที่ใช้งานอยู่ตอนนี้' : 'Current area'}
              </div>
              <div className="text-[14px] font-bold text-ink leading-[1.45]">
                {userLocation
                  ? userLocation.label
                  : lang === 'th'
                    ? `สถานีเริ่มต้น: ${selectedStation.nameTh}`
                    : `Default station: ${selectedStation.nameEn}`}
              </div>
              <div className="text-[12px] text-ink-secondary leading-[1.5]">
                {lang === 'th'
                  ? 'พิกัด GPS จะถูกเบลอเป็นวงกว้าง ~500 ม. ทันที ไม่เก็บบ้านเลขที่หรือจุดพิกัดจริง'
                  : 'Your GPS point is immediately blurred to ~500m — exact home coordinates are never stored.'}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={locatingUser}
                onClick={() => {
                  playTapSound();
                  onDetectLocation();
                }}
                className="min-h-[48px] px-3.5 py-2.5 rounded-[12px] bg-accent text-on-accent hover:bg-accent-hover disabled:opacity-60 text-[14px] font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98]"
              >
                <Crosshair className={`w-4 h-4 ${locatingUser ? 'animate-spin' : ''}`} strokeWidth={2} />
                <span>
                  {locatingUser
                    ? lang === 'th'
                      ? 'กำลังดึงพิกัด...'
                      : 'Locating...'
                    : lang === 'th'
                      ? 'ใช้ GPS ปัจจุบัน'
                      : 'Use current GPS'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onPickLocationOnMap();
                }}
                className="min-h-[48px] px-3.5 py-2.5 rounded-[12px] bg-card border border-subtle hover:bg-muted text-ink text-[14px] font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98]"
              >
                <MapPin className="w-4 h-4 text-on-accent-soft" strokeWidth={2} />
                <span>{lang === 'th' ? 'จิ้มเลือกบนแผนที่' : 'Pick on map'}</span>
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              {GROUPS.map((id) => {
                const p = HEALTH_PROFILES[id];
                const active = healthGroup === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      playTapSound();
                      onChangeHealthGroup(id);
                    }}
                    className={`w-full p-3.5 rounded-[12px] border text-left flex items-start justify-between gap-3 transition-colors active:scale-[0.99] ${
                      active
                        ? 'bg-accent-soft border-accent/50 text-ink'
                        : 'bg-card border-subtle text-ink hover:bg-muted/70'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <HeartPulse className="w-4 h-4 text-on-accent-soft shrink-0" strokeWidth={2} />
                        <span className="text-[14px] font-bold leading-[1.4]">
                          {lang === 'th' ? p.labelTh : p.labelEn}
                        </span>
                        <span className="px-2 py-0.5 rounded-[6px] bg-canvas border border-subtle font-mono text-[11px] font-semibold text-ink tabular-nums">
                          {lang === 'th' ? `เกณฑ์ ${p.warnPm25}` : `Limit ${p.warnPm25}`} µg/m³
                        </span>
                      </div>
                      <p className="text-[12px] text-ink-secondary leading-[1.5] mt-1">
                        {lang === 'th' ? p.descTh : p.descEn}
                      </p>
                    </div>
                    <AnimatedCheck checked={active} size="sm" />
                  </button>
                );
              })}
            </div>

            <div className="rounded-[12px] bg-card border border-subtle p-3 flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Bell className="w-4 h-4 text-on-accent-soft shrink-0 mt-0.5" strokeWidth={2} />
                <div>
                  <div className="text-[13px] font-semibold text-ink">
                    {lang === 'th' ? 'แจ้งเตือนเมื่อค่าฝุ่นเกินเกณฑ์กลุ่มนี้' : 'Alert when PM2.5 exceeds this limit'}
                  </div>
                  <div className="text-[12px] text-ink-secondary leading-[1.45]">
                    {lang === 'th'
                      ? 'เตือนเมื่อเปิดแอปหรืออัปเดตสถานี (ไม่เกินชั่วโมงละครั้ง)'
                      : 'Notifies on app check/refresh (at most once per hour)'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={alertsEnabled}
                onClick={() => void handleToggleAlert()}
                className={`min-h-[38px] px-3 py-1.5 rounded-[8px] border text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                  alertsEnabled
                    ? 'bg-accent text-on-accent border-accent'
                    : 'bg-canvas text-ink border-subtle hover:bg-muted'
                }`}
              >
                <AnimatedCheck checked={alertsEnabled} size="sm" />
                <span>{alertsEnabled ? (lang === 'th' ? 'เปิด' : 'On') : lang === 'th' ? 'ปิด' : 'Off'}</span>
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-col gap-2.5">
            {[
              {
                titleTh: 'เก็บข้อมูลในเครื่องนี้ 100%',
                titleEn: '100% local device storage',
                descTh: 'บันทึกรูป อาการ และรายละเอียดทุกอย่างอยู่ในหน่วยความจำเครื่องคุณ ไม่ส่งขึ้นเซิร์ฟเวอร์ภายนอก',
                descEn: 'All records, symptoms, and photos stay on this device without any external account.',
              },
              {
                titleTh: 'ลบข้อมูลแฝงจากรูปและเบลอพิกัดอัตโนมัติ',
                titleEn: 'Automatic photo privacy & coordinate blur',
                descTh: 'ล้างพิกัด GPS และข้อมูลกล้องออกจากรูปทุกใบก่อนบันทึก พร้อมคำนวณรหัสตรวจความถูกต้องของภาพ',
                descEn: 'Strips GPS & camera metadata before saving and generates a SHA-256 tamper-check hash.',
              },
              {
                titleTh: 'พรางหน้าจอและล็อกรหัส 4 หลักได้ทุกเมื่อ',
                titleEn: 'Quick privacy veil & 4-digit PIN lock',
                descTh: 'กดปุ่มรูปตาบนแถบด้านบนเพื่อเบลอข้อความและรูปหลักฐานทันทีเมื่อเปิดแอปในที่สาธารณะ',
                descEn: 'Tap the eye icon in the top bar anytime to blur sensitive notes and photos in public.',
              },
            ].map((item) => (
              <div
                key={item.titleEn}
                className="rounded-[12px] bg-card border border-subtle p-3.5 flex items-start gap-2.5"
              >
                <ShieldCheck className="w-4 h-4 text-on-accent-soft shrink-0 mt-0.5" strokeWidth={2} />
                <div>
                  <div className="text-[13.5px] font-bold text-ink leading-[1.4]">
                    {lang === 'th' ? item.titleTh : item.titleEn}
                  </div>
                  <p className="text-[12.5px] text-ink-secondary leading-[1.55] mt-0.5">
                    {lang === 'th' ? item.descTh : item.descEn}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
