import { Activity, PhoneCall, ShieldAlert, Wind } from 'lucide-react';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/th';
import type { SymptomId } from '../../types/incident';

interface HealthGuideCardProps {
  symptoms: string[];
  pm25: number | null;
}

const symptomAdviceKeys: Record<SymptomId, TranslationKey> = {
  eye_burn: 'healthAdviceEye',
  nose_throat: 'healthAdviceNoseThroat',
  cough_breath: 'healthAdviceCoughBreath',
  dizzy_nausea: 'healthAdviceDizzyNausea',
  skin_rash: 'healthAdviceSkinRash',
};

function isSymptomId(symptom: string): symptom is SymptomId {
  return Object.prototype.hasOwnProperty.call(symptomAdviceKeys, symptom);
}

/**
 * การ์ดคำแนะนำสุขภาพเร่งด่วน (ผสานรูปแบบแถวสแกนไวของ IQAir + ปุ่มฉุกเฉิน 1669)
 */
export function HealthGuideCard({ symptoms, pm25 }: HealthGuideCardProps) {
  const { t } = useI18n();
  const highPm = pm25 !== null && pm25 > 37.5;
  const criticalPm = pm25 !== null && pm25 > 75;
  const knownSymptoms = symptoms.filter(isSymptomId);
  const breathingSymptom = knownSymptoms.includes('cough_breath');
  const showEmergencyCta = breathingSymptom || criticalPm;

  if (knownSymptoms.length === 0 && !highPm) return null;

  return (
    <div
      className={`surface-card rounded-[16px] border overflow-hidden ${
        showEmergencyCta ? 'border-danger-solid/40' : 'border-warn-dot/35'
      }`}
    >
      <div
        className={`px-4 py-3 flex items-center justify-between gap-3 flex-wrap border-b border-subtle ${
          showEmergencyCta ? 'bg-danger-bg text-danger-fg' : 'bg-warn-bg text-warn-fg'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <ShieldAlert className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
          <span className="text-[14px] font-bold leading-[1.45]">{t('healthAlertTitle')}</span>
        </div>
        {showEmergencyCta && (
          <a
            href="tel:1669"
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-[8px] bg-danger-solid text-on-danger text-[12px] font-semibold shrink-0 hover:opacity-90 active:scale-[0.97]"
          >
            <PhoneCall className="w-3.5 h-3.5" strokeWidth={2} />
            <span>{t('healthCall1669')}</span>
          </a>
        )}
      </div>

      <div className="p-4 flex flex-col gap-3">
        <div className="flex flex-col divide-y divide-subtle">
          {highPm && (
            <div className="py-2 first:pt-0 last:pb-0 flex items-start gap-3">
              <div className="w-9 h-9 rounded-[10px] bg-warn-bg text-warn-fg flex items-center justify-center shrink-0">
                <Wind className="w-4 h-4" strokeWidth={2} />
              </div>
              <p className="text-[13px] leading-[1.6] text-ink">{t('healthAlertHighPm')}</p>
            </div>
          )}

          {knownSymptoms.map((symptom) => (
            <div key={symptom} className="py-2 first:pt-0 last:pb-0 flex items-start gap-3">
              <div
                className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${
                  symptom === 'cough_breath'
                    ? 'bg-danger-bg text-danger-fg'
                    : 'bg-accent-soft text-on-accent-soft'
                }`}
              >
                <Activity className="w-4 h-4" strokeWidth={2} />
              </div>
              <p className="text-[13px] leading-[1.6] text-ink">
                {t(symptomAdviceKeys[symptom])}
              </p>
            </div>
          ))}
        </div>

        {breathingSymptom && (
          <p className="rounded-[10px] bg-danger-bg/75 border border-danger-solid/25 px-3 py-2 text-[13px] font-semibold leading-[1.6] text-danger-fg">
            {t('healthEmergencyWarning')}
          </p>
        )}

        <div className="pt-2 border-t border-subtle flex flex-col gap-1 text-[12px] text-ink-secondary">
          <p className="leading-[1.5]">{t('healthAdviceDisclaimer')}</p>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            <span>{t('healthSourcesLabel')}</span>
            <a
              href="https://multimedia.anamai.moph.go.th/infographics/info1259_pm2-5_41/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 text-on-accent-soft font-medium"
            >
              {t('healthSourceAnamai')}
            </a>
            <a
              href="https://www.cdc.gov/air-quality/pollutants/index.html"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 text-on-accent-soft font-medium"
            >
              CDC
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
