import {
  FIDOL_DURATION_PRESETS,
  POLLUTION_CATEGORIES,
  type IncidentRecord,
  type Language,
  type PollutionCategory,
  type ReceptorType,
  type RingelmannLevel,
} from '../types/incident';
import { CATEGORY_MAP } from './categories';
import {
  UPWIND_SECTORS,
  classifyUpwindSector,
  type UpwindSectorId,
  type UpwindSectorInfo,
} from './geo';
import type { TranslationKey } from '../i18n/th';
import { formatNumber } from './format';

export type TimeBucket = 'morning' | 'afternoon' | 'evening' | 'night';

export type PatternTimeWindow = 'night_20_04' | 'morning_04_12' | 'afternoon_12_16' | 'evening_16_20';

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

export interface UpwindSectorStat {
  sector: UpwindSectorInfo;
  count: number;
  sharePct: number;
  avgSpeedKmh: number;
}

export interface SymptomCorrelationItem {
  symptomId: string;
  count: number;
  sharePct: number;
}

export interface EvidencePatternAnalysis {
  windowDays: number;
  usedFallbackAll: boolean;
  totalIncidents: number;
  windLoggedCount: number;
  avgSeverity: number;
  frequencyPerWeek: number;
  topCategory: PollutionCategory | null;
  topCategoryCount: number;
  sectorStats: UpwindSectorStat[];
  dominantSector: UpwindSectorStat | null;
  timeWindowCounts: Record<PatternTimeWindow, number>;
  peakTimeWindow: {
    id: PatternTimeWindow;
    count: number;
    sharePct: number;
  } | null;
  topSymptoms: SymptomCorrelationItem[];
  dominantSectorSymptoms: SymptomCorrelationItem[];
  dominantDurationMinutes: number | null;
  vulnerableReceptorCount: number;
  receptorCounts: Record<ReceptorType, number>;
  ringelmannLoggedCount: number;
  ringelmannDenseCount: number; // Ringelmann >= 1 (>= 20% opacity)
  maxRingelmannLevel: RingelmannLevel | null;
}

export function getTimeBucket(iso: string): TimeBucket {
  const hour = new Date(iso).getHours();
  if (hour >= 6 && hour <= 11) return 'morning';
  if (hour >= 12 && hour <= 17) return 'afternoon';
  if (hour >= 18 && hour <= 22) return 'evening';
  return 'night';
}

/**
 * ช่วงเวลาเชิงระบาดวิทยา/มลพิษที่แยกช่วงกลางคืน (20:00–04:00) ชัดเจน
 * เพื่อจับปรากฏการณ์อุณหภูมิผกผันและการปล่อยควัน/กลิ่นเวลากลางคืน
 */
export function getPatternTimeWindow(iso: string): PatternTimeWindow {
  const hour = new Date(iso).getHours();
  if (hour >= 20 || hour < 4) return 'night_20_04';
  if (hour >= 4 && hour < 12) return 'morning_04_12';
  if (hour >= 12 && hour < 16) return 'afternoon_12_16';
  return 'evening_16_20';
}

export function formatPatternTimeWindow(windowId: PatternTimeWindow, lang: Language): string {
  const thMap: Record<PatternTimeWindow, string> = {
    night_20_04: 'ช่วงกลางคืน (20:00–04:00)',
    morning_04_12: 'ช่วงเช้า (04:00–12:00)',
    afternoon_12_16: 'ช่วงบ่าย (12:00–16:00)',
    evening_16_20: 'ช่วงเย็น (16:00–20:00)',
  };
  const enMap: Record<PatternTimeWindow, string> = {
    night_20_04: 'Night (20:00–04:00)',
    morning_04_12: 'Morning (04:00–12:00)',
    afternoon_12_16: 'Afternoon (12:00–16:00)',
    evening_16_20: 'Evening (16:00–20:00)',
  };
  return lang === 'th' ? thMap[windowId] : enMap[windowId];
}

export function formatDurationMinutes(minutes: number | undefined, lang: Language): string | null {
  if (typeof minutes !== 'number' || Number.isNaN(minutes) || minutes <= 0) return null;
  const preset = FIDOL_DURATION_PRESETS.find((p) => p.minutes === minutes);
  if (preset) return lang === 'th' ? preset.labelTh : preset.labelEn;
  if (minutes < 15) return lang === 'th' ? '< 15 นาที' : '< 15 min';
  if (minutes <= 60) return lang === 'th' ? `${minutes} นาที` : `${minutes} min`;
  const hrs = (minutes / 60).toFixed(1).replace(/\.0$/, '');
  return lang === 'th' ? `${hrs} ชม.` : `${hrs} hr`;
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

/**
 * วิเคราะห์ความเชื่อมโยงเชิงพื้นที่-เวลา (Local-only, อ้างอิงแนวคิด Smell Pittsburgh / CMU CREATE Lab 2020)
 * จับกลุ่มทิศทางลมต้นทาง 8 ทิศ (±22.5°), ช่วงเวลาเกิดซ้ำ, อาการร่วม, FIDOL และ Ringelmann
 */
export function analyzeEvidencePattern(
  logs: IncidentRecord[],
  windowDays: 7 | 30 = 30,
  nowMs = Date.now()
): EvidencePatternAnalysis | null {
  if (logs.length === 0) return null;

  const cutoff = nowMs - windowDays * 86400 * 1000;
  const inWindow = logs.filter((l) => new Date(l.createdAt).getTime() >= cutoff);
  const usedFallbackAll = inWindow.length < 2 && logs.length >= 2;
  const target = usedFallbackAll ? logs : inWindow.length > 0 ? inWindow : logs;

  const stats = computeIncidentStats(target);

  // 1) จัดกลุ่มทิศทางลมต้นทาง 8 ทิศ (±22.5°)
  const sectorCountMap = new Map<UpwindSectorId, { count: number; speedSum: number; logs: IncidentRecord[] }>();
  for (const s of UPWIND_SECTORS) {
    sectorCountMap.set(s.id, { count: 0, speedSum: 0, logs: [] });
  }

  let windLoggedCount = 0;
  for (const log of target) {
    const w = log.airSnapshot.wind;
    if (w && typeof w.directionDeg === 'number' && !Number.isNaN(w.directionDeg)) {
      windLoggedCount += 1;
      const sector = classifyUpwindSector(w.directionDeg);
      const entry = sectorCountMap.get(sector.id)!;
      entry.count += 1;
      entry.speedSum += typeof w.speedKmh === 'number' ? w.speedKmh : 0;
      entry.logs.push(log);
    }
  }

  const sectorStats: UpwindSectorStat[] = UPWIND_SECTORS.map((sector) => {
    const entry = sectorCountMap.get(sector.id)!;
    return {
      sector,
      count: entry.count,
      sharePct: windLoggedCount > 0 ? Math.round((entry.count / windLoggedCount) * 100) : 0,
      avgSpeedKmh: entry.count > 0 ? Math.round(entry.speedSum / entry.count) : 0,
    };
  });

  const sortedSectors = [...sectorStats].sort((a, b) => b.count - a.count);
  const dominantSector = sortedSectors[0] && sortedSectors[0].count > 0 ? sortedSectors[0] : null;

  // 2) ช่วงเวลาที่เกิดซ้ำมากสุด (แยกช่วงกลางคืน 20:00–04:00)
  const timeWindowCounts: Record<PatternTimeWindow, number> = {
    night_20_04: 0,
    morning_04_12: 0,
    afternoon_12_16: 0,
    evening_16_20: 0,
  };
  for (const log of target) {
    timeWindowCounts[getPatternTimeWindow(log.createdAt)] += 1;
  }

  let peakTimeId: PatternTimeWindow | null = null;
  let peakTimeCount = 0;
  (Object.keys(timeWindowCounts) as PatternTimeWindow[]).forEach((key) => {
    if (timeWindowCounts[key] > peakTimeCount) {
      peakTimeId = key;
      peakTimeCount = timeWindowCounts[key];
    }
  });

  // 3) อาการสุขภาพที่เกิดร่วมกันมากที่สุด (ทั้งหมด และเฉพาะตอนลมมาจากทิศหลัก)
  const rankSymptoms = (subset: IncidentRecord[]): SymptomCorrelationItem[] => {
    const counts = new Map<string, number>();
    for (const log of subset) {
      for (const sym of log.symptoms) {
        counts.set(sym, (counts.get(sym) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([symptomId, count]) => ({
        symptomId,
        count,
        sharePct: subset.length > 0 ? Math.round((count / subset.length) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  };

  const topSymptoms = rankSymptoms(target);
  const dominantSectorLogs = dominantSector ? sectorCountMap.get(dominantSector.sector.id)!.logs : [];
  const dominantSectorSymptoms = rankSymptoms(dominantSectorLogs);

  // 4) สรุป FIDOL (Duration & Receptor) + Ringelmann Opacity
  const durationCounts = new Map<number, number>();
  const receptorCounts: Record<ReceptorType, number> = {
    residential: 0,
    school: 0,
    hospital: 0,
    vulnerable_home: 0,
  };
  let vulnerableReceptorCount = 0;
  let ringelmannLoggedCount = 0;
  let ringelmannDenseCount = 0;
  let maxRingelmannLevel: RingelmannLevel | null = null;

  for (const log of target) {
    if (typeof log.durationMinutes === 'number' && log.durationMinutes > 0) {
      durationCounts.set(log.durationMinutes, (durationCounts.get(log.durationMinutes) || 0) + 1);
    }
    if (log.receptorType && log.receptorType in receptorCounts) {
      receptorCounts[log.receptorType] += 1;
      if (
        log.receptorType === 'school' ||
        log.receptorType === 'hospital' ||
        log.receptorType === 'vulnerable_home'
      ) {
        vulnerableReceptorCount += 1;
      }
    }
    if (typeof log.ringelmannLevel === 'number') {
      ringelmannLoggedCount += 1;
      if (log.ringelmannLevel >= 1) ringelmannDenseCount += 1;
      if (maxRingelmannLevel === null || log.ringelmannLevel > maxRingelmannLevel) {
        maxRingelmannLevel = log.ringelmannLevel;
      }
    }
  }

  let dominantDurationMinutes: number | null = null;
  let maxDurCount = 0;
  durationCounts.forEach((cnt, mins) => {
    if (cnt > maxDurCount) {
      maxDurCount = cnt;
      dominantDurationMinutes = mins;
    }
  });

  // คำนวณความถี่ต่อสัปดาห์จริงตามช่วงเวลาที่วิเคราะห์
  let spanDays = windowDays;
  if (usedFallbackAll && target.length >= 2) {
    const times = target.map((l) => new Date(l.createdAt).getTime());
    const diffDays = (Math.max(...times) - Math.min(...times)) / 86400000;
    spanDays = Math.max(7, Math.ceil(diffDays)) as 7 | 30;
  }
  const frequencyPerWeek = Number(((target.length / Math.max(1, spanDays)) * 7).toFixed(1));

  return {
    windowDays,
    usedFallbackAll,
    totalIncidents: target.length,
    windLoggedCount,
    avgSeverity: stats.avgSeverity,
    frequencyPerWeek,
    topCategory: stats.topCategory,
    topCategoryCount: stats.topCategoryCount,
    sectorStats,
    dominantSector,
    timeWindowCounts,
    peakTimeWindow: peakTimeId
      ? {
          id: peakTimeId,
          count: peakTimeCount,
          sharePct: Math.round((peakTimeCount / target.length) * 100),
        }
      : null,
    topSymptoms,
    dominantSectorSymptoms,
    dominantDurationMinutes,
    vulnerableReceptorCount,
    receptorCounts,
    ringelmannLoggedCount,
    ringelmannDenseCount,
    maxRingelmannLevel,
  };
}

/** สร้างประโยคสรุป Evidence Pattern (ใช้ทั้งใน Timeline, Dashboard และหนังสือร้องเรียน A4 PDF) */
export function buildPatternSummaryText(
  logs: IncidentRecord[],
  lang: Language,
  t: (k: TranslationKey) => string,
  windowDays: 7 | 30 = 30
): string | null {
  if (logs.length < 2) return null;

  const pattern = analyzeEvidencePattern(logs, windowDays);
  if (!pattern || !pattern.topCategory || !pattern.peakTimeWindow) return null;

  const catName = t(CATEGORY_MAP[pattern.topCategory].labelKey);
  const timeLabel = formatPatternTimeWindow(pattern.peakTimeWindow.id, lang);
  const avgStr = formatNumber(pattern.avgSeverity, lang, 1);
  const topSym = pattern.topSymptoms[0];
  const topSymLabel = topSym ? t(`sym_${topSym.symptomId}` as TranslationKey) : null;

  if (lang === 'th') {
    const parts: string[] = [
      `${pattern.usedFallbackAll ? 'จากบันทึกทั้งหมด' : `ช่วง ${windowDays} วันที่ผ่านมา`} เกิดเหตุซ้ำ ${formatNumber(
        pattern.totalIncidents,
        lang
      )} ครั้ง (~${formatNumber(pattern.frequencyPerWeek, lang, 1)} ครั้ง/สัปดาห์) พบบ่อยที่สุดคือ "${catName}" (${formatNumber(
        pattern.topCategoryCount,
        lang
      )} ครั้ง · ความรุนแรงเฉลี่ย ${avgStr}/5)`,
    ];

    if (pattern.dominantSector) {
      parts.push(
        `ทิศลมต้นทางที่สัมพันธ์กับเหตุมากที่สุดคือทิศ${pattern.dominantSector.sector.labelTh} (${pattern.dominantSector.sector.id} · ${pattern.dominantSector.sector.rangeLabel}) จำนวน ${pattern.dominantSector.count}/${pattern.windLoggedCount} ครั้ง (${pattern.dominantSector.sharePct}%)`
      );
    }

    parts.push(`มักเกิดซ้ำใน${timeLabel} (${pattern.peakTimeWindow.count} ครั้ง)`);

    if (topSym && topSymLabel) {
      parts.push(`อาการร่วมที่พบบ่อยที่สุดคือ ${topSymLabel} (${topSym.count} ครั้ง)`);
    }

    if (pattern.ringelmannDenseCount > 0 && pattern.maxRingelmannLevel !== null) {
      parts.push(
        `พบควันทึบระดับ Ringelmann ≥ เบอร์ 1 จำนวน ${pattern.ringelmannDenseCount} ครั้ง (สูงสุดเบอร์ ${pattern.maxRingelmannLevel} · ${pattern.maxRingelmannLevel * 20}%)`
      );
    }

    return parts.join(' · ');
  }

  const partsEn: string[] = [
    `${pattern.usedFallbackAll ? 'Across saved logs' : `Over the last ${windowDays} days`}, ${formatNumber(
      pattern.totalIncidents,
      lang
    )} recurring incidents (~${formatNumber(pattern.frequencyPerWeek, lang, 1)}/week) were logged; top type: "${catName}" (${pattern.topCategoryCount} times, avg severity ${avgStr}/5)`,
  ];

  if (pattern.dominantSector) {
    partsEn.push(
      `dominant upwind sector: ${pattern.dominantSector.sector.labelEn} (${pattern.dominantSector.sector.id} · ${pattern.dominantSector.sector.rangeLabel}) in ${pattern.dominantSector.count}/${pattern.windLoggedCount} logs (${pattern.dominantSector.sharePct}%)`
    );
  }

  partsEn.push(`peaking during ${timeLabel} (${pattern.peakTimeWindow.count} logs)`);

  if (topSym && topSymLabel) {
    partsEn.push(`most common co-occurring symptom: ${topSymLabel} (${topSym.count} logs)`);
  }

  if (pattern.ringelmannDenseCount > 0 && pattern.maxRingelmannLevel !== null) {
    partsEn.push(
      `dense smoke (Ringelmann ≥ 1) recorded ${pattern.ringelmannDenseCount} times (max #${pattern.maxRingelmannLevel} · ${pattern.maxRingelmannLevel * 20}%)`
    );
  }

  return `${partsEn.join('; ')}.`;
}
