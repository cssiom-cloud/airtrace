import { PhoneCall, ShieldAlert } from 'lucide-react';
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

export function HealthGuideCard({ symptoms, pm25 }: HealthGuideCardProps) {
  const { t } = useI18n();
  const highPm = pm25 !== null && pm25 > 37.5;
  const knownSymptoms = symptoms.filter(isSymptomId);
  const breathingSymptom = knownSymptoms.includes('cough_breath');

  if (knownSymptoms.length === 0 && !highPm) return null;

  return (
    <div
      className="rounded-[12px] border p-3.5 flex flex-col gap-2 bg-warn-bg border-warn-dot/30 text-warn-fg"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
          <span className="text-[12.5px] font-bold leading-[1.45]">{t('healthAlertTitle')}</span>
        </div>
        {breathingSymptom && (
          <a
            href="tel:1669"
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-[8px] bg-danger-solid text-on-danger text-[11px] font-semibold shrink-0 hover:opacity-90"
          >
            <PhoneCall className="w-3.5 h-3.5" strokeWidth={2} />
            <span>{t('healthCall1669')}</span>
          </a>
        )}
      </div>
      {highPm && <p className="text-[12px] leading-[1.6]">{t('healthAlertHighPm')}</p>}
      {knownSymptoms.map((symptom) => (
        <p key={symptom} className="text-[12px] leading-[1.6]">
          {t(symptomAdviceKeys[symptom])}
        </p>
      ))}
      {breathingSymptom && (
        <p className="text-[12px] font-semibold leading-[1.6]">{t('healthEmergencyWarning')}</p>
      )}
      <p className="text-[11px] leading-[1.5]">{t('healthAdviceDisclaimer')}</p>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
        <span>{t('healthSourcesLabel')}</span>
        <a
          href="https://multimedia.anamai.moph.go.th/infographics/info1259_pm2-5_41/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          {t('healthSourceAnamai')}
        </a>
        <a
          href="https://www.cdc.gov/air-quality/pollutants/index.html"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          CDC
        </a>
      </div>
    </div>
  );
}
