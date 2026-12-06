import {
  POLLUTION_CATEGORIES,
  type IncidentRecord,
  type Language,
  type PollutionCategory,
} from '../types/incident';
import { CATEGORY_MAP } from './categories';
import type { TranslationKey } from '../i18n/th';
import { formatNumber } from './format';

export type TimeBucket = 'morning' | 'afternoon' | 'evening' | 'night';

export interface IncidentStats {
  total: number;
  realCount: number;
  draftCount: number;
  avgSeverity: number;
  categoryCounts: Record<PollutionCategory, number>;
  topCategory: PollutionCategory | null;
  topCategoryCount: number;
  timeBuckets: Record<TimeBucket, number>;
  peakTimeBucket: TimeBucket | null;
}

export function getTimeBucket(iso: string): TimeBucket {
  const hour = new Date(iso).getHours();
  if (hour >= 6 && hour <= 11) return 'morning';
  if (hour >= 12 && hour <= 17) return 'afternoon';
  if (hour >= 18 && hour <= 22) return 'evening';
  return 'night';
}

export function computeIncidentStats(logs: IncidentRecord[]): IncidentStats {
  const categoryCounts: Record<PollutionCategory, number> = {
    burn: 0,
    factory: 0,
    dust: 0,
    odor: 0,
    pm25: 0,
  };
  const timeBuckets: Record<TimeBucket, number> = {
    morning: 0,
    afternoon: 0,
    evening: 0,
    night: 0,
  };

  let sevSum = 0;
  let draftCount = 0;
  let realCount = 0;

  for (const log of logs) {
    categoryCounts[log.category] += 1;
    timeBuckets[getTimeBucket(log.createdAt)] += 1;
    sevSum += log.severity;
    if (log.isDraft) draftCount += 1;
    if (!log.isDemo) realCount += 1;
  }

  let topCategory: PollutionCategory | null = null;
  let topCategoryCount = 0;
  for (const cat of POLLUTION_CATEGORIES) {
    if (categoryCounts[cat] > topCategoryCount) {
      topCategory = cat;
      topCategoryCount = categoryCounts[cat];
    }
  }

  let peakTimeBucket: TimeBucket | null = null;
  let peakBucketCount = 0;
  (['morning', 'afternoon', 'evening', 'night'] as TimeBucket[]).forEach((bucket) => {
    if (timeBuckets[bucket] > peakBucketCount) {
      peakTimeBucket = bucket;
      peakBucketCount = timeBuckets[bucket];
    }
  });

  return {
    total: logs.length,
    realCount,
    draftCount,
    avgSeverity: logs.length > 0 ? sevSum / logs.length : 0,
    categoryCounts,
    topCategory,
    topCategoryCount,
    timeBuckets,
    peakTimeBucket,
  };
}

// สรุปรูปแบบการเกิดซ้ำเป็นประโยคภาษาคนทั่วไป (ใช้ทั้งใน Dashboard และหน้าแรกของรายงาน PDF)
export function buildPatternSummaryText(
  logs: IncidentRecord[],
  lang: Language,
  t: (k: TranslationKey) => string
): string | null {
  if (logs.length < 2) return null;

  const cutoff30d = Date.now() - 30 * 86400 * 1000;
  const recent = logs.filter((l) => new Date(l.createdAt).getTime() >= cutoff30d);
  const target = recent.length >= 2 ? recent : logs;
  const stats = computeIncidentStats(target);

  if (!stats.topCategory || !stats.peakTimeBucket) return null;

  const catName = t(CATEGORY_MAP[stats.topCategory].labelKey);
  const timeKeyMap: Record<TimeBucket, TranslationKey> = {
    morning: 'timeMorning',
    afternoon: 'timeAfternoon',
    evening: 'timeEvening',
    night: 'timeNight',
  };
  const peakTimeLabel = t(timeKeyMap[stats.peakTimeBucket]);
  const avgStr = formatNumber(stats.avgSeverity, lang, 1);

  if (lang === 'th') {
    return `ช่วง 30 วันที่ผ่านมา พบบันทึกทั้งหมด ${formatNumber(
      target.length,
      lang
    )} ครั้ง โดยพบบ่อยที่สุดคือ "${catName}" (${formatNumber(
      stats.topCategoryCount,
      lang
    )} ครั้ง) มักเกิดช่วง${peakTimeLabel} ความรุนแรงเฉลี่ย ${avgStr}/5`;
  }

  return `In the last 30 days, ${formatNumber(
    target.length,
    lang
  )} incidents were logged. Most frequent: "${catName}" (${formatNumber(
    stats.topCategoryCount,
    lang
  )} times), peaking during ${peakTimeLabel}, average severity ${avgStr}/5.`;
}
