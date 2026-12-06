import type { PollutionCategory, SeverityLevel } from '../types/incident';
import type { TranslationKey } from '../i18n/th';

export interface CategoryMeta {
  id: PollutionCategory;
  labelKey: TranslationKey;
  shortKey: TranslationKey;
  colorVar: string;
  barClass: string;
  hexLight: string;
  hexDark: string;
}

export const CATEGORY_MAP: Record<PollutionCategory, CategoryMeta> = {
  burn: {
    id: 'burn',
    labelKey: 'catBurn',
    shortKey: 'catBurnShort',
    colorVar: 'var(--cat-burn)',
    barClass: 'bg-cat-burn',
    hexLight: '#B45309',
    hexDark: '#D97706',
  },
  factory: {
    id: 'factory',
    labelKey: 'catFactory',
    shortKey: 'catFactoryShort',
    colorVar: 'var(--cat-factory)',
    barClass: 'bg-cat-factory',
    hexLight: '#37413D',
    hexDark: '#94A39B',
  },
  dust: {
    id: 'dust',
    labelKey: 'catDust',
    shortKey: 'catDustShort',
    colorVar: 'var(--cat-dust)',
    barClass: 'bg-cat-dust',
    hexLight: '#A16207',
    hexDark: '#CA8A04',
  },
  odor: {
    id: 'odor',
    labelKey: 'catOdor',
    shortKey: 'catOdorShort',
    colorVar: 'var(--cat-odor)',
    barClass: 'bg-cat-odor',
    hexLight: '#4B7278',
    hexDark: '#6FA0A7',
  },
  pm25: {
    id: 'pm25',
    labelKey: 'catPm25',
    shortKey: 'catPm25Short',
    colorVar: 'var(--cat-pm25)',
    barClass: 'bg-cat-pm25',
    hexLight: '#6D5D7B',
    hexDark: '#A08CB3',
  },
};

export function getSeverityColorVar(level: SeverityLevel): string {
  return `var(--sev-${level})`;
}

export function getSeverityLabelKey(level: SeverityLevel): TranslationKey {
  const map: Record<SeverityLevel, TranslationKey> = {
    1: 'sev1',
    2: 'sev2',
    3: 'sev3',
    4: 'sev4',
    5: 'sev5',
  };
  return map[level];
}

export function getAqiStatus(pm25: number | null, aqiLevel: number | null): {
  level: 1 | 2 | 3 | 4 | 5;
  labelKey: TranslationKey;
  badgeClass: string;
  dotClass: string;
} {
  // อ้างอิงเกณฑ์ PM2.5 ของกรมควบคุมมลพิษไทย (15 / 25 / 37.5 / 75 µg/m³)
  let level: 1 | 2 | 3 | 4 | 5 = 3;
  if (aqiLevel && aqiLevel >= 1 && aqiLevel <= 5) {
    level = aqiLevel as 1 | 2 | 3 | 4 | 5;
  } else if (pm25 !== null) {
    if (pm25 <= 15) level = 1;
    else if (pm25 <= 25) level = 2;
    else if (pm25 <= 37.5) level = 3;
    else if (pm25 <= 75) level = 4;
    else level = 5;
  }

  if (level <= 2) {
    return {
      level,
      labelKey: level === 1 ? 'aqiLevel1' : 'aqiLevel2',
      badgeClass: 'bg-good-bg text-good-fg',
      dotClass: 'bg-good-dot',
    };
  }
  if (level <= 4) {
    return {
      level,
      labelKey: level === 3 ? 'aqiLevel3' : 'aqiLevel4',
      badgeClass: 'bg-warn-bg text-warn-fg',
      dotClass: 'bg-warn-dot',
    };
  }
  return {
    level: 5,
    labelKey: 'aqiLevel5',
    badgeClass: 'bg-danger-bg text-danger-fg',
    dotClass: 'bg-danger-solid',
  };
}
