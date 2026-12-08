import { useEffect, useMemo, useState } from 'react';
import {
  Printer,
  Share2,
  Copy,
  ShieldCheck,
  Plus,
  FileCheck2,
  Users,
} from 'lucide-react';
import type {
  AirSnapshot,
  BlurRadiusM,
  CommunityPointRecord,
  IncidentRecord,
  PhotoRecord,
} from '../../types/incident';
import { CATEGORY_MAP } from '../../lib/categories';
import {
  analyzeEvidencePattern,
  buildPatternSummaryText,
  computeIncidentStats,
  formatDurationMinutes,
  formatPatternTimeWindow,
} from '../../lib/analytics';
import {
  formatDateFull,
  formatDateShort,
  formatNumber,
  formatTimeShort,
} from '../../lib/format';
import {
  COMMUNITY_DONUT_MASK,
  classifyUpwindSector,
  formatBlurredCoords,
  getDonutRangeForRadius,
} from '../../lib/geo';
import { generateLineShareCard } from '../../lib/shareCard';
import {
  RingelmannSwatchSvg,
  formatRingelmannShort,
} from '../../components/ui/RingelmannScalePicker';
import { THAI_AGENCIES } from '../agencies/agenciesData';
import { EvidenceVerifierCard } from './EvidenceVerifierCard';
import { shareContent } from '../../platform';
import { db } from '../../db/database';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { AnimatedCheck } from '../../components/ui/AnimatedCheck';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/th';
import { playTapSound } from '../../lib/sound';

interface ReportViewProps {
  realLogs: IncidentRecord[];
  communityPoints: CommunityPointRecord[];
  airSnapshot: AirSnapshot;
  blurRadiusM: BlurRadiusM;
  onOpenLog: () => void;
  onOpenGlossary?: (term?: string) => void;
  onOpenLegal?: () => void;
  onToast: (msg: string) => void;
}

/** สร้างรหัสอ้างอิงเอกสารของระบบเอง (ไม่ใช่เลขหนังสือราชการ) เช่น AT-20261208-A9F2 */
function buildDocumentRefCode(logs: IncidentRecord[], nowIso: string): string {
  const d = new Date(nowIso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const suffix = (logs[0]?.shortCode || '0000').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4).padEnd(4, '0');
  return `AT-${y}${m}${day}-${suffix}`;
}

export function ReportView({
  realLogs,
  communityPoints,
  airSnapshot,
  blurRadiusM,
  onOpenLog,
  onOpenGlossary,
  onOpenLegal,
  onToast,
}: ReportViewProps) {
  const { t, lang } = useI18n();
  const [docStyle, setDocStyle] = useState<'formal' | 'summary'>('formal');
  const [selectedIds, setSelectedIds] = useState<string[]>(() => realLogs.map((l) => l.id));
  const [dateFilter, setDateFilter] = useState<'all' | '7d' | '30d'>('all');
  const [includePhotos, setIncludePhotos] = useState(true);
  const [includeHash, setIncludeHash] = useState(true);
  const [includeCommunity, setIncludeCommunity] = useState(true);

  // ฟิลด์หนังสือนำส่งคำร้องเรียนภาคประชาชน (หน้า 1)
  const [recipientAgencyId, setRecipientAgencyId] = useState(THAI_AGENCIES[0].id);
  const [subjectText, setSubjectText] = useState(
    'ขอให้ตรวจสอบและแก้ไขปัญหามลพิษทางอากาศในพื้นที่ชุมชน'
  );
  const [senderAreaText, setSenderAreaText] = useState('');
  const [anonymousReporter, setAnonymousReporter] = useState(true);
  const [witnessesText, setWitnessesText] = useState('');

  const [creatingCard, setCreatingCard] = useState(false);
  const [photoMap, setPhotoMap] = useState<Record<string, { url: string; record: PhotoRecord }>>({});

  useEffect(() => {
    setSelectedIds((prev) => {
      const validSet = new Set(realLogs.map((l) => l.id));
      const kept = prev.filter((id) => validSet.has(id));
      return kept.length > 0 ? kept : realLogs.map((l) => l.id);
    });
  }, [realLogs]);

  const rangeFiltered = useMemo(() => {
    const now = Date.now();
    return realLogs.filter((l) => {
      if (dateFilter === '7d') return now - new Date(l.createdAt).getTime() <= 7 * 86400 * 1000;
      if (dateFilter === '30d') return now - new Date(l.createdAt).getTime() <= 30 * 86400 * 1000;
      return true;
    });
  }, [realLogs, dateFilter]);

  const chosenLogs = useMemo(
    () => rangeFiltered.filter((l) => selectedIds.includes(l.id)),
    [rangeFiltered, selectedIds]
  );

  // โหลดภาพและรหัส SHA-256 ครบทุกใบเมื่อเปิดแนบรูปหรือแนบรหัสตรวจสอบ
  useEffect(() => {
    if (!includePhotos && !includeHash) {
      setPhotoMap({});
      return;
    }
    const ids = chosenLogs.flatMap((l) => l.photoIds);
    if (ids.length === 0) {
      setPhotoMap({});
      return;
    }

    let active = true;
    const urls: string[] = [];

    db.photos
      .bulkGet(ids)
      .then((rows) => {
        if (!active) return;
        const map: Record<string, { url: string; record: PhotoRecord }> = {};
        for (const rec of rows) {
          if (!rec) continue;
          const url = URL.createObjectURL(rec.blob);
          urls.push(url);
          map[rec.id] = { url, record: rec };
        }
        setPhotoMap(map);
      })
      .catch(() => {
        if (active) setPhotoMap({});
      });

    return () => {
      active = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [chosenLogs, includePhotos, includeHash]);

  const toggleId = (id: string) => {
    playTapSound();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handlePrintPdf = () => {
    playTapSound();
    window.print();
  };

  const handleCreateLineCard = async () => {
    if (chosenLogs.length === 0 || creatingCard) return;
    playTapSound();
    setCreatingCard(true);
    try {
      const file = await generateLineShareCard(chosenLogs, lang, t);
      await shareContent({
        title: t('reportDocHeader'),
        text: buildPatternSummaryText(chosenLogs, lang, t) || t('reportDocHeader'),
        file,
      });
      onToast(t('reportCardReadyToast'));
    } finally {
      setCreatingCard(false);
    }
  };

  const handleCopyText = async () => {
    if (chosenLogs.length === 0) return;
    playTapSound();
    const pattern = buildPatternSummaryText(chosenLogs, lang, t);
    const agency = THAI_AGENCIES.find((a) => a.id === recipientAgencyId) || THAI_AGENCIES[0];
    const pmVals = chosenLogs
      .map((l) => l.airSnapshot.pm25)
      .filter((v): v is number => typeof v === 'number');
    const maxPm = pmVals.length > 0 ? Math.max(...pmVals) : null;
    const avgPm =
      pmVals.length > 0 ? Math.round(pmVals.reduce((s, v) => s + v, 0) / pmVals.length) : null;

    const lines = [
      `เรียน ${lang === 'th' ? agency.recipientTitleTh : agency.recipientTitleEn}`,
      `เรื่อง ${subjectText}`,
      pattern || '',
      ...chosenLogs.slice(0, 8).map(
        (l, idx) =>
          `${idx + 1}. [${t(CATEGORY_MAP[l.category].shortKey)}] ${formatDateShort(
            l.createdAt,
            lang
          )} ${formatTimeShort(l.createdAt, lang)} (${t('sevShort')} ${l.severity}/5) — ${
            l.areaLabel
          }: ${l.notes}`
      ),
      communityPoints.length > 0 && includeCommunity
        ? `ข้อมูลร่วมจากเพื่อนบ้านในพื้นที่: +${communityPoints.length} จุด (Donut Geomasking ${COMMUNITY_DONUT_MASK.rMinM}–${COMMUNITY_DONUT_MASK.rMaxM} ม.)`
        : '',
      maxPm !== null && avgPm !== null
        ? `Air4Thai PM2.5 ขณะเกิดเหตุ: สูงสุด ${maxPm} / เฉลี่ย ${avgPm} µg/m³`
        : '',
    ].filter(Boolean);

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(lines.join('\n'));
    }
    onToast(t('reportCopiedToast'));
  };

  if (realLogs.length === 0) {
    return (
      <section className="panel-enter flex flex-col gap-4 max-w-xl mx-auto">
        <div className="surface-card rounded-[16px] border border-subtle p-8 text-center flex flex-col items-center gap-3">
          <ShieldCheck className="w-9 h-9 text-on-accent-soft" strokeWidth={1.75} />
          <h2 className="text-[16px] font-bold text-ink">{t('reportNoRealLogsTitle')}</h2>
          <p className="text-[14px] leading-[1.65] text-ink-secondary">
            {t('reportNoRealLogsDesc')}
          </p>
          <button
            type="button"
            onClick={onOpenLog}
            className="min-h-[46px] px-5 py-2.5 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover text-[14px] font-semibold inline-flex items-center gap-1.5 mt-1"
          >
            <Plus className="w-4 h-4" strokeWidth={2.2} />
            <span>{t('logIncidentBtn')}</span>
          </button>
        </div>

        {/* แม้ยังไม่มีบันทึกในเครื่อง เจ้าหน้าที่หรือผู้รับเอกสารยังใช้ตรวจยืนยันรูป SHA-256 ได้ */}
        <EvidenceVerifierCard />
      </section>
    );
  }

  const nowIso = new Date().toISOString();
  const docRefCode = buildDocumentRefCode(chosenLogs, nowIso);
  const stats = computeIncidentStats(chosenLogs);
  const evidencePattern = analyzeEvidencePattern(chosenLogs, 30);
  const patternText = buildPatternSummaryText(chosenLogs, lang, t);
  const donutRange = getDonutRangeForRadius(blurRadiusM);
  const recipientAgency =
    THAI_AGENCIES.find((a) => a.id === recipientAgencyId) || THAI_AGENCIES[0];

  const witnessList = witnessesText
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  // คำนวณค่าฝุ่น PM2.5 ขณะเกิดเหตุ (สูงสุด / เฉลี่ย) จากเหตุการณ์ที่แนบจริง เพื่อไม่ให้ขัดแย้งกับรายการด้านล่าง
  const incidentPm25Values = chosenLogs
    .map((l) => l.airSnapshot.pm25)
    .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
  const incidentMaxPm25 =
    incidentPm25Values.length > 0 ? Math.max(...incidentPm25Values) : null;
  const incidentAvgPm25 =
    incidentPm25Values.length > 0
      ? Math.round(
          incidentPm25Values.reduce((sum, val) => sum + val, 0) / incidentPm25Values.length
        )
      : null;

  // ช่วงวันที่ของเหตุการณ์ที่เลือก (เรียงเก่าสุด -> ล่าสุด)
  const sortedTimestamps = chosenLogs
    .map((l) => new Date(l.createdAt).getTime())
    .filter((ts) => !Number.isNaN(ts))
    .sort((a, b) => a - b);
  const oldestIso =
    sortedTimestamps.length > 0 ? new Date(sortedTimestamps[0]).toISOString() : nowIso;
  const newestIso =
    sortedTimestamps.length > 0
      ? new Date(sortedTimestamps[sortedTimestamps.length - 1]).toISOString()
      : nowIso;
  const sameDayRange =
    formatDateFull(oldestIso, lang) === formatDateFull(newestIso, lang);

  // นับจำนวนภาพหลักฐานทั้งหมดที่มีในชุดที่เลือก
  const totalPhotoCount = chosenLogs.reduce((sum, l) => sum + l.photoIds.length, 0);
  const communityBatchCount = new Set(communityPoints.map((p) => p.batchId)).size;

  const hasAnyFidol = chosenLogs.some(
    (l) => l.durationMinutes !== undefined || l.receptorType !== undefined
  );
  const hasAnyRingelmann = chosenLogs.some((l) => l.ringelmannLevel !== undefined);
  const ringelmannMax = evidencePattern?.maxRingelmannLevel ?? null;

  // รวมรายการอาการที่เกิดขึ้นจริงสำหรับย่อหน้า 1 ของหนังสือนำส่ง
  const topSymptomListText =
    evidencePattern && evidencePattern.topSymptoms.length > 0
      ? evidencePattern.topSymptoms
          .slice(0, 3)
          .map((s) => t(`sym_${s.symptomId}` as TranslationKey))
          .join(lang === 'th' ? ', ' : ', ')
      : null;

  const topCategoryName = stats.topCategory
    ? t(CATEGORY_MAP[stats.topCategory].labelKey)
    : lang === 'th'
      ? 'มลพิษทางอากาศ'
      : 'air pollution';

  const senderLocationLine =
    senderAreaText.trim() ||
    (lang === 'th'
      ? 'พื้นที่ชุมชนผู้ได้รับผลกระทบ (ขอสงวนบ้านเลขที่เพื่อความปลอดภัย)'
      : 'Affected community area (exact address withheld for safety)');

  // สร้างข้อความ "สิ่งที่ส่งมาด้วย" ระบุชัดว่า SHA-256 ผูกกับภาพถ่ายที่แนบจริง (ไม่ทำให้เข้าใจผิดว่ารายการไม่มีภาพมีแฮช)
  const attachmentText = (() => {
    const hasComm = includeCommunity && communityPoints.length > 0;
    if (lang === 'th') {
      const extras: string[] = [];
      if (totalPhotoCount > 0) {
        extras.push(`ภาพถ่ายยืนยันรหัส SHA-256 จำนวน ${formatNumber(totalPhotoCount, lang)} ภาพ`);
      }
      if (hasComm) {
        extras.push(`รายงานเสริมจากชุมชน ${formatNumber(communityPoints.length, lang)} จุด`);
      }
      return `บันทึกหลักฐานมลพิษทางอากาศภาคประชาชน จำนวน ${formatNumber(
        chosenLogs.length,
        lang
      )} รายการ${extras.length > 0 ? ` (${extras.join(' และ')})` : ''}`;
    }
    const extrasEn: string[] = [];
    if (totalPhotoCount > 0) {
      extrasEn.push(`${formatNumber(totalPhotoCount, lang)} SHA-256 verified photo(s)`);
    }
    if (hasComm) {
      extrasEn.push(`${formatNumber(communityPoints.length, lang)} community report(s)`);
    }
    return `Citizen Air Pollution Evidence Dossier, ${formatNumber(chosenLogs.length, lang)} record(s)${
      extrasEn.length > 0 ? ` (${extrasEn.join(' and ')})` : ''
    }`;
  })();

  // สร้างย่อหน้า 1: เหตุและผลกระทบ (สำนวนกระชับตามขนบหนังสือร้องเรียนไทย จบพอดีหน้า 1 ที่ 16pt)
  const letterPara1 = (() => {
    if (lang === 'th') {
      const datePhrase = sameDayRange
        ? `เมื่อวันที่ ${formatDateFull(oldestIso, lang)}`
        : `ระหว่างวันที่ ${formatDateFull(oldestIso, lang)} ถึง ${formatDateFull(newestIso, lang)}`;
      const pmPhrase =
        incidentMaxPm25 !== null && incidentAvgPm25 !== null
          ? ` ค่าฝุ่น PM2.5 อ้างอิงขณะเกิดเหตุสูงสุด ${incidentMaxPm25} มคก./ลบ.ม. (เฉลี่ย ${incidentAvgPm25} มคก./ลบ.ม.)`
          : '';
      const symPhrase = topSymptomListText
        ? ` ส่งผลให้ประชาชนเกิดอาการ ${topSymptomListText}`
        : ' ส่งผลกระทบต่อสุขภาพและคุณภาพชีวิตของประชาชนอย่างต่อเนื่อง';
      const vulnPhrase =
        evidencePattern && evidencePattern.vulnerableReceptorCount > 0
          ? ` และกระทบพื้นที่เปราะบาง ${evidencePattern.vulnerableReceptorCount} ครั้ง`
          : '';
      return `ด้วยข้าพเจ้าและผู้อยู่อาศัยในพื้นที่ได้รับผลกระทบจากมลพิษทางอากาศซ้ำต่อเนื่อง ${datePhrase} รวม ${formatNumber(
        chosenLogs.length,
        lang
      )} ครั้ง โดยพบบ่อยที่สุดคือ "${topCategoryName}" (ระดับความรุนแรงเฉลี่ย ${formatNumber(
        stats.avgSeverity,
        lang,
        1
      )}/5)${pmPhrase}${symPhrase}${vulnPhrase}`;
    }
    const datePhraseEn = sameDayRange
      ? `on ${formatDateFull(oldestIso, lang)}`
      : `between ${formatDateFull(oldestIso, lang)} and ${formatDateFull(newestIso, lang)}`;
    return `Local residents have experienced recurring air pollution ${datePhraseEn}, with ${chosenLogs.length} documented incident(s), predominantly "${topCategoryName}" (average severity ${stats.avgSeverity.toFixed(
      1
    )}/5)${
      incidentMaxPm25 !== null && incidentAvgPm25 !== null
        ? `, recording reference PM2.5 levels up to ${incidentMaxPm25} µg/m³ (mean ${incidentAvgPm25} µg/m³)`
        : ''
    }${topSymptomListText ? `, causing reported symptoms including ${topSymptomListText}` : ''}.`;
  })();

  // สร้างย่อหน้า 2: ข้อเรียกร้องเฉพาะเจาะจง (Auto-generated จาก Evidence Pattern — กระชับตรงประเด็น)
  const letterPara2 = (() => {
    const domWind = evidencePattern?.dominantSector || null;
    const peakWin = evidencePattern?.peakTimeWindow || null;
    const peakWinLabel = peakWin ? formatPatternTimeWindow(peakWin.id, lang) : null;
    const denseSmokeCount = evidencePattern?.ringelmannDenseCount || 0;

    if (lang === 'th') {
      const smokeClause =
        denseSmokeCount > 0 && ringelmannMax !== null
          ? ` ร่วมกับพบควันทึบระดับ Ringelmann ≥ เบอร์ 1 จำนวน ${denseSmokeCount} ครั้ง (สูงสุดเบอร์ ${ringelmannMax} · ${ringelmannMax * 20}%)`
          : '';

      if (domWind && peakWinLabel) {
        return `จากการวิเคราะห์หลักฐานพบความสัมพันธ์กับลมต้นทางทิศ${domWind.sector.labelTh} (${domWind.sector.id} · ${domWind.sharePct}%)${smokeClause} จึงขอความอนุเคราะห์ส่งเจ้าหน้าที่ลงพื้นที่ตรวจสอบแหล่งกำเนิดมลพิษบริเวณทิศ${domWind.sector.labelTh}ของชุมชน โดยเฉพาะใน${peakWinLabel} ซึ่งเป็นช่วงที่เกิดเหตุซ้ำมากที่สุด พร้อมดำเนินการแก้ไขตามอำนาจหน้าที่`;
      }
      if (domWind) {
        return `จากการวิเคราะห์หลักฐานพบความสัมพันธ์กับลมต้นทางทิศ${domWind.sector.labelTh} (${domWind.sector.id} · ${domWind.sharePct}%)${smokeClause} จึงขอความอนุเคราะห์ส่งเจ้าหน้าที่ลงพื้นที่ตรวจสอบแหล่งกำเนิดมลพิษบริเวณทิศ${domWind.sector.labelTh}ของชุมชน พร้อมดำเนินการแก้ไขตามอำนาจหน้าที่`;
      }
      if (peakWinLabel) {
        return `จากการรวบรวมหลักฐานพบว่าเหตุการณ์เกิดซ้ำบ่อยที่สุดใน${peakWinLabel}${smokeClause} จึงขอความอนุเคราะห์ส่งเจ้าหน้าที่ลงพื้นที่ตรวจสอบแหล่งกำเนิดมลพิษในชุมชนช่วงเวลาดังกล่าว พร้อมดำเนินการแก้ไขตามอำนาจหน้าที่`;
      }
      return `จากหลักฐานที่แนบมาพร้อมนี้${smokeClause} จึงขอความอนุเคราะห์ส่งเจ้าหน้าที่ลงพื้นที่ตรวจสอบแหล่งกำเนิดมลพิษในชุมชน พร้อมดำเนินการแก้ไขตามอำนาจหน้าที่`;
    }

    const dirEn = domWind
      ? `to the ${domWind.sector.labelEn} (${domWind.sector.id}, ${domWind.sharePct}% of wind-logged incidents)`
      : 'in the affected community area';
    const timeEn = peakWinLabel ? `, particularly during ${peakWinLabel}` : '';
    const smokeEn =
      denseSmokeCount > 0 && ringelmannMax !== null
        ? ` Dense smoke at Ringelmann ≥ #1 was observed ${denseSmokeCount} time(s) (max #${ringelmannMax}, ${ringelmannMax * 20}% opacity).`
        : '';
    return `Based on local spatio-temporal correlation of these records, we respectfully request an on-site field inspection of potential emission sources ${dirEn}${timeEn}, along with appropriate enforcement and corrective measures.${smokeEn}`;
  })();

  const letterPara3 =
    lang === 'th'
      ? 'จึงเรียนมาเพื่อโปรดพิจารณาดำเนินการตรวจสอบและแก้ไขปัญหาต่อไป'
      : 'We respectfully submit this request for your formal inspection and corrective action.';

  const safeRefCode = docRefCode.replace(/[^A-Z0-9-]/g, '');

  return (
    <section className="panel-enter grid grid-cols-1 lg:grid-cols-12 gap-5 items-start print:block">
      {/* กำหนด @page footer แสดงรหัสอ้างอิง AT-... มุมล่างซ้าย และเลขหน้า "หน้า X / Y" มุมล่างขวา */}
      <style>{`
        @media print {
          @page {
            @bottom-left {
              content: "${lang === 'th' ? 'รหัสอ้างอิง: ' : 'Ref: '}${safeRefCode}";
              font-family: "IBM Plex Mono", monospace;
              font-size: 8.5pt;
              color: #4B5563;
              vertical-align: top;
              padding-top: 3mm;
            }
            @bottom-right {
              content: "${lang === 'th' ? 'หน้า ' : 'Page '}" counter(page) " / " counter(pages);
              font-family: "Sarabun", sans-serif;
              font-size: 9pt;
              color: #4B5563;
              vertical-align: top;
              padding-top: 3mm;
            }
          }
        }
      `}</style>
      {/* Left 5 Cols: Controls + Verifier (ซ่อนตอนพิมพ์ PDF) */}
      <aside className="no-print lg:col-span-5 flex flex-col gap-4">
        <div className="surface-card rounded-[16px] border border-subtle p-4 flex flex-col gap-3.5">
          <div>
            <h2 className="text-[16px] font-bold text-ink">{t('reportTitle')}</h2>
            <p className="text-[13px] leading-[1.6] text-ink-secondary mt-1">{t('reportDesc')}</p>
          </div>

          {/* เลือกรูปแบบเอกสาร: Hybrid 2 ส่วน (หนังสือนำส่ง + แนบท้าย) vs เฉพาะเอกสารแนบท้าย */}
          <div
            className="relative grid grid-cols-2 p-1 rounded-[10px] bg-muted border border-subtle"
            role="tablist"
          >
            <span
              aria-hidden="true"
              className="sliding-pill absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-[6px] bg-card shadow-xs pointer-events-none"
              style={{ transform: docStyle === 'summary' ? 'translateX(100%)' : 'translateX(0%)' }}
            />
            <button
              type="button"
              role="tab"
              aria-selected={docStyle === 'formal'}
              onClick={() => {
                playTapSound();
                setDocStyle('formal');
              }}
              className={`relative z-10 min-h-[36px] text-[12px] font-semibold inline-flex items-center justify-center gap-1 ${
                docStyle === 'formal' ? 'text-ink' : 'text-ink-secondary'
              }`}
            >
              <FileCheck2 className="w-3.5 h-3.5" strokeWidth={2} />
              <span>{lang === 'th' ? 'หนังสือนำส่ง + แนบท้าย' : 'Letter + Dossier'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={docStyle === 'summary'}
              onClick={() => {
                playTapSound();
                setDocStyle('summary');
              }}
              className={`relative z-10 min-h-[36px] text-[12px] font-semibold ${
                docStyle === 'summary' ? 'text-ink' : 'text-ink-secondary'
              }`}
            >
              {lang === 'th' ? 'เฉพาะเอกสารแนบท้าย' : 'Evidence Dossier Only'}
            </button>
          </div>

          {/* ตั้งค่าหนังสือนำส่ง (หน้า 1) */}
          {docStyle === 'formal' && (
            <div className="rounded-[12px] bg-canvas border border-subtle p-3 flex flex-col gap-2.5">
              <div className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-ink">
                  {lang === 'th' ? 'เรียน (หน่วยงานผู้รับเรื่อง)' : 'Addressed To'}
                </span>
                <CustomSelect
                  value={recipientAgencyId}
                  options={THAI_AGENCIES.map((a) => ({
                    value: a.id,
                    label: lang === 'th' ? a.nameTh : a.nameEn,
                    sublabel: lang === 'th' ? a.recipientTitleTh : a.recipientTitleEn,
                  }))}
                  onChange={setRecipientAgencyId}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-ink">
                  {lang === 'th' ? 'เรื่อง' : 'Subject'}
                </label>
                <input
                  type="text"
                  value={subjectText}
                  onChange={(e) => setSubjectText(e.target.value)}
                  className="w-full min-h-[38px] px-2.5 py-1.5 rounded-[8px] bg-card border border-subtle text-[13px] text-ink focus:outline-none focus:border-accent"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-ink">
                  {lang === 'th'
                    ? 'พื้นที่ชุมชนผู้แจ้ง (ไม่บังคับ — เว้นว่างเพื่อสงวนที่อยู่)'
                    : 'Community Area (optional — leave blank to withhold)'}
                </label>
                <input
                  type="text"
                  value={senderAreaText}
                  onChange={(e) => setSenderAreaText(e.target.value)}
                  placeholder={
                    lang === 'th'
                      ? 'เช่น ชุมชนหมู่ 4 ต.หน้าเมือง อ.เมือง จ.ราชบุรี'
                      : 'e.g. Moo 4 Community, Mueang District'
                  }
                  className="w-full min-h-[38px] px-2.5 py-1.5 rounded-[8px] bg-card border border-subtle text-[13px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
                />
              </div>

              <button
                type="button"
                role="checkbox"
                aria-checked={anonymousReporter}
                onClick={() => {
                  playTapSound();
                  setAnonymousReporter((prev) => !prev);
                }}
                className="inline-flex items-center gap-2 text-left text-[13px] font-medium text-ink min-h-[34px]"
              >
                <AnimatedCheck checked={anonymousReporter} size="sm" />
                <span>
                  {lang === 'th'
                    ? 'ขอสงวนชื่อ-ที่อยู่ผู้ร้องเรียน (เพื่อความปลอดภัย)'
                    : 'Keep reporter anonymous (privacy protection)'}
                </span>
              </button>

              {!anonymousReporter && (
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-semibold text-ink">
                    {lang === 'th'
                      ? 'รายชื่อผู้ร้องเรียน / พยานในชุมชน (บรรทัดละ 1 ชื่อ)'
                      : 'Reporter / Witness Names (one per line)'}
                  </label>
                  <textarea
                    rows={2}
                    value={witnessesText}
                    onChange={(e) => setWitnessesText(e.target.value)}
                    placeholder={
                      lang === 'th'
                        ? 'ตัวแทนชุมชนหมู่ ...\nพยานร่วมลงชื่อ ...'
                        : 'Community witness...'
                    }
                    className="w-full px-2.5 py-1.5 rounded-[8px] bg-card border border-subtle text-[13px] text-ink focus:outline-none focus:border-accent"
                  />
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CustomSelect
              ariaLabel={t('reportDateRange')}
              value={dateFilter}
              options={[
                { value: 'all' as const, label: t('filterDateAll') },
                { value: '7d' as const, label: t('filterDate7') },
                { value: '30d' as const, label: t('filterDate30') },
              ]}
              onChange={setDateFilter}
              className="min-w-[155px]"
            />

            <div className="flex items-center gap-2 text-[12px]">
              <button
                type="button"
                onClick={() => setSelectedIds(rangeFiltered.map((l) => l.id))}
                className="font-semibold text-on-accent-soft underline underline-offset-2"
              >
                {t('reportSelectAll')}
              </button>
              <span className="text-ink-muted">·</span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="font-semibold text-ink-secondary underline underline-offset-2"
              >
                {t('reportDeselectAll')}
              </button>
            </div>
          </div>

          {/* Checklist of real incidents */}
          <div className="max-h-[210px] overflow-y-auto divide-y divide-subtle border border-subtle rounded-[10px] bg-canvas">
            {rangeFiltered.map((log) => {
              const checked = selectedIds.includes(log.id);
              return (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => toggleId(log.id)}
                  className="w-full px-3 py-2.5 text-left flex items-start gap-2.5 hover:bg-muted/60"
                >
                  <AnimatedCheck checked={checked} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="font-semibold text-ink truncate">
                        [{t(CATEGORY_MAP[log.category].shortKey)}] #{log.shortCode}
                      </span>
                      <span className="font-mono text-ink-secondary tabular-nums shrink-0">
                        {formatDateShort(log.createdAt, lang)}
                      </span>
                    </div>
                    <p className="text-[12px] text-ink-secondary line-clamp-1 mt-0.5">{log.notes}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-1.5 text-[13px] text-ink">
            <button
              type="button"
              role="checkbox"
              aria-checked={includePhotos}
              onClick={() => {
                playTapSound();
                setIncludePhotos((prev) => !prev);
              }}
              className="inline-flex items-center gap-2.5 text-left min-h-[34px]"
            >
              <AnimatedCheck checked={includePhotos} size="sm" />
              <span>{t('reportIncludePhotos')}</span>
            </button>
            <button
              type="button"
              role="checkbox"
              aria-checked={includeHash}
              onClick={() => {
                playTapSound();
                setIncludeHash((prev) => !prev);
              }}
              className="inline-flex items-center gap-2.5 text-left min-h-[34px]"
            >
              <AnimatedCheck checked={includeHash} size="sm" />
              <span>{t('reportIncludeHash')} (64 ตัวอักษรเต็ม)</span>
            </button>
            {communityPoints.length > 0 && (
              <button
                type="button"
                role="checkbox"
                aria-checked={includeCommunity}
                onClick={() => {
                  playTapSound();
                  setIncludeCommunity((prev) => !prev);
                }}
                className="inline-flex items-center gap-2.5 text-left min-h-[34px]"
              >
                <AnimatedCheck checked={includeCommunity} size="sm" />
                <span>
                  {lang === 'th'
                    ? `แนบสรุปจุดชุมชนจากเพื่อนบ้าน (+${communityPoints.length} จุด)`
                    : `Include merged neighbor points (+${communityPoints.length})`}
                </span>
              </button>
            )}
          </div>

          <div className="px-3 py-2 rounded-[8px] bg-muted flex items-center justify-between text-[13px]">
            <span className="text-ink-secondary">{t('reportSelectedCount')}</span>
            <span className="font-mono font-bold text-ink tabular-nums">
              {formatNumber(chosenLogs.length, lang)} {t('reportUnitItems')}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={chosenLogs.length === 0}
              onClick={handlePrintPdf}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover disabled:opacity-45 text-[14px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" strokeWidth={2} />
              <span>{t('reportPrintBtn')}</span>
            </button>

            <button
              type="button"
              disabled={chosenLogs.length === 0 || creatingCard}
              onClick={() => void handleCreateLineCard()}
              className="w-full min-h-[44px] px-4 py-2 rounded-[10px] bg-card border border-subtle hover:bg-muted disabled:opacity-45 text-[13px] font-semibold text-ink inline-flex items-center justify-center gap-2"
            >
              <Share2 className="w-4 h-4 text-on-accent-soft" strokeWidth={2} />
              <span>{t('reportLineCardBtn')}</span>
            </button>

            <button
              type="button"
              disabled={chosenLogs.length === 0}
              onClick={() => void handleCopyText()}
              className="w-full min-h-[42px] px-4 py-2 rounded-[10px] bg-muted text-ink hover:opacity-85 disabled:opacity-45 text-[13px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <Copy className="w-4 h-4" strokeWidth={1.75} />
              <span>{t('reportCopyTextBtn')}</span>
            </button>

            {(onOpenGlossary || onOpenLegal) && (
              <div className="pt-2 border-t border-subtle flex flex-wrap items-center justify-between gap-2 text-[12px]">
                {onOpenLegal && (
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onOpenLegal();
                    }}
                    className="font-semibold text-on-accent-soft underline underline-offset-2"
                  >
                    {lang === 'th' ? 'ดูกฎหมายไทยที่เกี่ยวข้อง' : 'Thai Legal Reference'}
                  </button>
                )}
                {onOpenGlossary && (
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onOpenGlossary('EPA QAPP');
                    }}
                    className="font-semibold text-ink-secondary underline underline-offset-2 hover:text-ink"
                  >
                    {lang === 'th' ? 'ดูคำนิยามมาตรฐาน QA' : 'QA Glossary'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <EvidenceVerifierCard />
      </aside>

      {/* Right 7 Cols: Hybrid 2-Part A4 Printable Document (Sarabun Offline-First) */}
      <article className="lg:col-span-7 flex flex-col gap-5 print:w-full print:gap-0 report-sarabun">
        {/* =================================================================== */}
        {/* PART 1: PAGE 1 — หนังสือนำส่งคำร้องเรียนภาคประชาชน (จบพอดี 1 หน้า A4) */}
        {/* ปลอดตราครุฑ, ปลอดเลขหนังสือราชการ, ปลอดคำว่า OFFICIAL                 */}
        {/* =================================================================== */}
        {docStyle === 'formal' && (
          <section className="report-letter-page report-page-break-after surface-card rounded-[16px] border border-subtle p-6 sm:p-8 flex flex-col gap-4 print:gap-3.5 print:border-0 print:shadow-none print:rounded-none print:p-0">
            <div className="flex flex-col gap-3.5 print:gap-3">
              {/* ป้ายบอกหน้าเฉพาะตอนดูพรีวิวบนหน้าจอ (ซ่อนตอนพิมพ์) */}
              <div className="no-print flex items-center justify-between gap-2 pb-2 border-b border-dashed border-subtle text-[12px] text-ink-muted font-sans">
                <span>
                  {lang === 'th'
                    ? 'ส่วนที่ 1 (หน้า 1) · หนังสือนำส่งตามขนบงานสารบรรณไทย · ฟอนต์ Sarabun 11pt'
                    : 'Part 1 (Page 1) · Citizen Complaint Letter · Sarabun 11pt'}
                </span>
                <span className="report-mono-code text-[11px]">A4 · 18/18/18/25mm</span>
              </div>

              {/* แถวหัวหน้ากระดาษ: ซ้าย = รหัสอ้างอิงระบบ (9pt) | ขวา = กล่องเจ้าหน้าที่ลงเลขรับเรื่อง (9–9.5pt) + พื้นที่ผู้แจ้ง */}
              <div className="flex items-start justify-between gap-3">
                <div className="report-mono-code text-[11px] print:text-[9pt] text-ink-muted pt-0.5">
                  {lang === 'th' ? 'รหัสอ้างอิง: ' : 'Ref: '}
                  <span className="font-semibold text-ink-secondary">{docRefCode}</span>
                </div>

                <div className="flex flex-col items-end gap-1.5 max-w-[340px] print:max-w-[96mm]">
                  <div className="w-[225px] print:w-[64mm] rounded-[4px] border border-strong/75 px-2.5 py-1.5 text-ink-secondary">
                    <div className="text-[11px] print:text-[9.5pt] font-semibold text-center leading-snug">
                      {lang === 'th'
                        ? 'สำหรับเจ้าหน้าที่ลงเลขรับเรื่อง / วันที่รับ'
                        : 'For Receiving Officer Use Only'}
                    </div>
                    <div className="mt-1.5 flex flex-col gap-1 text-[10.5px] print:text-[9pt]">
                      <div className="flex items-baseline gap-1">
                        <span className="shrink-0">{lang === 'th' ? 'เลขรับที่' : 'No.'}</span>
                        <span className="flex-1 border-b border-dotted border-strong" />
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="shrink-0">{lang === 'th' ? 'วันที่รับ' : 'Date'}</span>
                        <span className="flex-1 border-b border-dotted border-strong" />
                      </div>
                    </div>
                  </div>

                  <div className="text-right text-[13px] print:text-[10.5pt] leading-[1.5] text-ink">
                    {senderLocationLine}
                  </div>
                </div>
              </div>

              {/* วันที่ฉบับเต็มตามขนบงานสารบรรณไทย (11pt) */}
              <div className="text-center text-[15px] print:text-[11pt] leading-[1.65] text-ink pt-1">
                {lang === 'th' ? `วันที่ ${formatDateFull(nowIso, lang)}` : formatDateFull(nowIso, lang)}
              </div>

              {/* บล็อกหัวข้อสารบรรณ: เรื่อง / เรียน / สิ่งที่ส่งมาด้วย (Grid 3.1cm 1fr · col-gap 0.25cm · row-gap 0.2cm) */}
              <div className="report-letter-grid text-[14.5px] print:text-[11pt] leading-[1.65] text-ink text-left">
                <div className="font-bold whitespace-nowrap">{lang === 'th' ? 'เรื่อง' : 'Subject'}</div>
                <div className="font-bold">{subjectText}</div>

                <div className="font-bold whitespace-nowrap">{lang === 'th' ? 'เรียน' : 'To'}</div>
                <div>
                  {lang === 'th'
                    ? recipientAgency.recipientTitleTh
                    : recipientAgency.recipientTitleEn}
                </div>

                <div className="font-bold whitespace-nowrap">
                  {lang === 'th' ? 'สิ่งที่ส่งมาด้วย' : 'Enclosure'}
                </div>
                <div>{attachmentText}</div>
              </div>

              {/* เนื้อความ 3 ย่อหน้า (11pt · line-height 1.65 · text-align: left · text-indent: 1.8cm — ไม่มี justify!) */}
              <div className="flex flex-col gap-2.5 print:gap-2.5 text-[14.5px] print:text-[11pt] leading-[1.65] text-ink text-left pt-1">
                <p className="report-letter-indent">{letterPara1}</p>
                <p className="report-letter-indent">{letterPara2}</p>
                <p className="report-letter-indent pt-0.5">{letterPara3}</p>
              </div>
            </div>

            {/* คำลงท้ายและลงชื่อตามแบบหนังสือภาคประชาชน (11pt จบพอดีภายในหน้า 1) */}
            <div className="pt-6 print:pt-7 pl-[30%] sm:pl-[42%] print:pl-[42%] flex flex-col items-center text-center text-[14.5px] print:text-[11pt] leading-[1.65] text-ink print-break-avoid">
              <div>{lang === 'th' ? 'ขอแสดงความนับถือ' : 'Respectfully submitted,'}</div>
              <div className="w-[200px] print:w-[56mm] h-10 print:h-11 border-b border-dotted border-strong" />
              <div className="mt-1.5 text-[14px] print:text-[11pt] leading-[1.5]">
                {anonymousReporter
                  ? lang === 'th'
                    ? '(ประชาชนผู้ได้รับผลกระทบในพื้นที่ — ขอสงวนชื่อเพื่อความปลอดภัย)'
                    : '(Affected Local Resident — Identity Withheld for Safety)'
                  : witnessList.length > 0
                    ? `(${witnessList[0]}${
                        witnessList.length > 1
                          ? lang === 'th'
                            ? ` และพยานร่วมชุมชนรวม ${witnessList.length} คน`
                            : ` & ${witnessList.length - 1} community witness(es)`
                          : ''
                      })`
                    : lang === 'th'
                      ? '(ผู้ร้องเรียน / ตัวแทนประชาชนในพื้นที่)'
                      : '(Citizen Reporter / Community Representative)'}
              </div>
              {!anonymousReporter && witnessList.length > 1 && (
                <div className="mt-0.5 text-[12.5px] print:text-[9.5pt] text-ink-secondary">
                  {lang === 'th' ? 'รายชื่อพยานร่วม: ' : 'Co-witnesses: '}
                  {witnessList.slice(1).join(', ')}
                </div>
              )}
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* PART 2: PAGE 2+ — เอกสารแนบท้ายหลักฐานวิทยาศาสตร์ (AIRTRACE DOSSIER) */}
        {/* =================================================================== */}
        <section className="report-dossier-section surface-card rounded-[16px] border border-subtle p-5 sm:p-6 flex flex-col gap-3 print:border-0 print:shadow-none print:rounded-none print:p-0 print:gap-2.5 text-left">
          {/* ป้ายบอกส่วนที่ 2 เฉพาะตอนดูบนหน้าจอ */}
          {docStyle === 'formal' && (
            <div className="no-print flex items-center justify-between gap-2 pb-2 border-b border-dashed border-subtle text-[12px] text-ink-muted font-sans">
              <span>
                {lang === 'th'
                  ? 'ส่วนที่ 2 (ขึ้นหน้า 2 อัตโนมัติ) · เอกสารแนบท้ายหลักฐานวิทยาศาสตร์ · ฟอนต์ Sarabun 9.5–10pt'
                  : 'Part 2 (Starts on Page 2) · Citizen Evidence Dossier · Sarabun 9.5–10pt'}
              </span>
              <span className="report-mono-code text-[11px]">{docRefCode}</span>
            </div>
          )}

          {/* หัวเอกสารแนบท้าย (หัวข้อใหญ่ 12–13pt · ปลอดคำว่า OFFICIAL 100%) */}
          <header className="border-b border-subtle pb-2 flex flex-col gap-0.5">
            <div className="flex items-center justify-between gap-2">
              <div className="report-mono-code text-[10px] print:text-[8.5pt] font-semibold text-ink-secondary tracking-[0.04em]">
                AIRTRACE CITIZEN EVIDENCE DOSSIER · {docRefCode}
              </div>
              <div className="text-[12px] print:text-[9pt] text-ink-secondary shrink-0 whitespace-nowrap">
                {lang === 'th' ? `วันที่ ${formatDateFull(nowIso, lang)}` : formatDateFull(nowIso, lang)}
              </div>
            </div>
            <h1 className="text-[17px] print:text-[12.5pt] font-bold text-ink leading-[1.35]">
              {lang === 'th'
                ? 'เอกสารแนบท้าย: บันทึกหลักฐานมลพิษทางอากาศภาคประชาชน'
                : 'Attachment: Citizen Air Pollution Evidence Dossier'}
            </h1>
            <p className="text-[12px] print:text-[9pt] text-ink-secondary leading-[1.4]">
              {lang === 'th'
                ? 'รวบรวมบนเครื่องผู้ใช้ (Local-First) · Donut Geomasking · ตรวจสอบภาพด้วย SHA-256 ครบ 64 หลัก'
                : 'Compiled locally (Local-First) · Donut Geomasking · Full 64-char SHA-256 verification'}
            </p>
          </header>

          {/* Reference & Summary KPI Strip (กระชับสำหรับหน้า 2) */}
          <div className="grid grid-cols-1 sm:grid-cols-[0.95fr_1.35fr_1fr] print:grid-cols-[0.95fr_1.35fr_1fr] gap-2 p-2.5 print:p-2 rounded-[8px] bg-canvas border border-subtle print-break-avoid">
            <div>
              <div className="text-[11.5px] print:text-[8.5pt] text-ink-secondary">
                {t('statsTotalLabel')}
              </div>
              <div className="text-[14px] print:text-[10pt] font-bold text-ink tabular-nums whitespace-nowrap">
                {formatNumber(chosenLogs.length, lang)} {t('reportUnitItems')} (
                {t('sevShort')} {formatNumber(stats.avgSeverity, lang, 1)}/5)
              </div>
            </div>

            <div>
              <div className="text-[11.5px] print:text-[8.5pt] text-ink-secondary">
                {lang === 'th'
                  ? 'ค่าฝุ่น PM2.5 ขณะเกิดเหตุ (สูงสุด / เฉลี่ย)'
                  : 'Incident PM2.5 (Max / Avg)'}
              </div>
              <div className="text-[14px] print:text-[10pt] font-bold text-ink tabular-nums whitespace-nowrap">
                {incidentMaxPm25 !== null && incidentAvgPm25 !== null
                  ? lang === 'th'
                    ? `สูงสุด ${incidentMaxPm25} / เฉลี่ย ${incidentAvgPm25} µg/m³`
                    : `Max ${incidentMaxPm25} / Avg ${incidentAvgPm25} µg/m³`
                  : '–'}
              </div>
              {airSnapshot.pm25 !== null && (
                <div className="text-[10.5px] print:text-[8pt] text-ink-muted leading-tight mt-0.5">
                  {lang === 'th'
                    ? `สถานีล่าสุดขณะพิมพ์: ${airSnapshot.pm25} µg/m³`
                    : `Live station at print: ${airSnapshot.pm25} µg/m³`}
                </div>
              )}
            </div>

            <div>
              <div className="text-[11.5px] print:text-[8.5pt] text-ink-secondary">
                {t('donutMaskLabel')}
              </div>
              <div className="text-[14px] print:text-[10pt] font-bold text-ink tabular-nums whitespace-nowrap">
                {donutRange.rMinM}–{donutRange.rMaxM} {t('meterUnit')} · EXIF 0%
              </div>
            </div>

            {/* 5-Tier Thailand PCD PM2.5 Reference Legend + WHO 2021 AQG */}
            <div className="sm:col-span-3 print:col-span-3 pt-1.5 border-t border-subtle flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 text-[11px] print:text-[8.5pt] text-ink-secondary flex-wrap">
                <span className="font-semibold">
                  {lang === 'th'
                    ? 'เกณฑ์มาตรฐานค่าฝุ่น PM2.5 กรมควบคุมมลพิษ (µg/m³) · เกณฑ์ WHO 2021 (24 ชม.) ≤ 15 µg/m³'
                    : 'Thailand PCD PM2.5 Scale (µg/m³) · WHO 2021 24h AQG ≤ 15 µg/m³'}
                </span>
                <span className="report-mono-code text-[10px] print:text-[8pt]">0 — 75+ µg/m³</span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {[
                  { color: '#0284C7', labelTh: '0–15 ดีมาก', labelEn: '0–15 Very Good' },
                  { color: '#15803D', labelTh: '15.1–25 ดี', labelEn: '15.1–25 Good' },
                  { color: '#D97706', labelTh: '25.1–37.5 ปานกลาง', labelEn: '25.1–37.5 Mod.' },
                  { color: '#EA580C', labelTh: '37.6–75 เริ่มกระทบ', labelEn: '37.6–75 USG' },
                  { color: '#DC2626', labelTh: '>75 กระทบสุขภาพ', labelEn: '>75 Unhealthy' },
                ].map((tier) => (
                  <div key={tier.labelEn} className="flex flex-col gap-0.5 min-w-0">
                    <div className="h-1.5 rounded-full" style={{ backgroundColor: tier.color }} />
                    <span className="text-[10.5px] print:text-[8pt] leading-[1.3] text-ink-secondary truncate tabular-nums">
                      {lang === 'th' ? tier.labelTh : tier.labelEn}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Evidence Pattern Card (break-inside: avoid · text-left · 9.5–10pt) */}
          {patternText && (
            <div className="p-2.5 print:p-2 rounded-[8px] bg-accent-soft/50 border border-subtle print-break-avoid flex flex-col gap-1.5 text-left">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-[13px] print:text-[10pt] font-bold text-on-accent-soft">
                  {t('evidencePatternTitle')}
                </div>
                {evidencePattern?.dominantSector && (
                  <span className="text-[12px] print:text-[9pt] font-bold text-on-accent-soft tabular-nums">
                    {lang === 'th'
                      ? `ต้นลมหลัก: ทิศ${evidencePattern.dominantSector.sector.labelTh} (${evidencePattern.dominantSector.sector.id} · ${evidencePattern.dominantSector.sharePct}%)`
                      : `Upwind: ${evidencePattern.dominantSector.sector.labelEn} (${evidencePattern.dominantSector.sector.id} · ${evidencePattern.dominantSector.sharePct}%)`}
                  </span>
                )}
              </div>
              <p className="text-[13px] print:text-[9.5pt] leading-[1.45] text-ink text-left">
                {patternText}
              </p>
              {evidencePattern && (
                <div className="grid grid-cols-1 sm:grid-cols-3 print:grid-cols-3 gap-2 pt-1.5 border-t border-subtle/80 text-[11.5px] print:text-[8.5pt]">
                  <div>
                    <span className="text-ink-muted block">{t('evidencePatternTimeLabel')}</span>
                    <strong className="text-ink">
                      {evidencePattern.peakTimeWindow
                        ? formatPatternTimeWindow(evidencePattern.peakTimeWindow.id, lang)
                        : '–'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-ink-muted block">{t('evidencePatternSymptomLabel')}</span>
                    <strong className="text-ink">
                      {evidencePattern.topSymptoms[0]
                        ? `${t(`sym_${evidencePattern.topSymptoms[0].symptomId}` as TranslationKey)} (${evidencePattern.topSymptoms[0].count})`
                        : t('noSymptoms')}
                    </strong>
                  </div>
                  <div>
                    <span className="text-ink-muted block">{t('evidencePatternRecurrenceLabel')}</span>
                    <strong className="text-ink tabular-nums">
                      {formatNumber(evidencePattern.totalIncidents, lang)} {t('reportUnitItems')} (~
                      {formatNumber(evidencePattern.frequencyPerWeek, lang, 1)}/
                      {lang === 'th' ? 'สัปดาห์' : 'wk'})
                    </strong>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* สรุปจุดรวมจากเพื่อนบ้าน (ถ้ามีการนำเข้า) */}
          {includeCommunity && communityPoints.length > 0 && (
            <div className="p-2.5 print:p-2 rounded-[8px] bg-canvas border border-subtle print-break-avoid flex items-start gap-2 text-left">
              <Users className="w-3.5 h-3.5 text-on-accent-soft shrink-0 mt-0.5" strokeWidth={2} />
              <div className="text-[12.5px] print:text-[9pt] leading-[1.45] text-ink">
                <strong>
                  {lang === 'th'
                    ? `หลักฐานเสริมจากชุมชน (+${communityPoints.length} จุดรายงาน จาก ${communityBatchCount} ชุดไฟล์): `
                    : `Merged community corroboration (+${communityPoints.length} points from ${communityBatchCount} packs): `}
                </strong>
                <span className="text-ink-secondary">
                  {lang === 'th'
                    ? `ยืนยันว่าผลกระทบเกิดขึ้นหลายครัวเรือนในบริเวณเดียวกัน (ส่งมอบเฉพาะพิกัด Donut Geomasking ${COMMUNITY_DONUT_MASK.rMinM}–${COMMUNITY_DONUT_MASK.rMaxM} ม. เพื่อคุ้มครองผู้แจ้ง)`
                    : `Confirms multi-household impact across the same zone (Donut Geomasking ${COMMUNITY_DONUT_MASK.rMinM}–${COMMUNITY_DONUT_MASK.rMaxM}m only).`}
                </span>
              </div>
            </div>
          )}

          {/* หัวข้อส่วนรายการเหตุการณ์ (break-after: avoid เพื่อไม่ให้หัวข้อหลุดอยู่ท้ายหน้าคนเดียว) */}
          <h2 className="text-[14.5px] print:text-[11pt] font-bold text-ink border-b border-subtle pb-1 pt-0.5 print-break-after-avoid">
            {lang === 'th'
              ? `รายการเหตุการณ์ที่บันทึกไว้ (${formatNumber(chosenLogs.length, lang)} รายการ)`
              : `Recorded Incidents (${formatNumber(chosenLogs.length, lang)} items)`}
          </h2>

          {/* รายการเหตุการณ์หลักฐานเรียงตามเวลา (ใส่ break-inside: avoid ทุกการ์ด + SHA-256 ครบ 64 ตัว 8pt) */}
          <div className="flex flex-col gap-2">
            {chosenLogs.map((log, idx) => {
              const syms = log.symptoms
                .map((id) => t(`sym_${id}` as TranslationKey))
                .join(', ');
              const durText = formatDurationMinutes(log.durationMinutes, lang);
              const recText = log.receptorType ? t(`receptor_${log.receptorType}`) : null;
              const logDonut = log.geomaskMeta || getDonutRangeForRadius(log.blurRadiusM);
              const upwindSector =
                log.airSnapshot.wind && typeof log.airSnapshot.wind.directionDeg === 'number'
                  ? classifyUpwindSector(log.airSnapshot.wind.directionDeg)
                  : null;
              const resolvedPhotos = log.photoIds
                .map((pid) => ({ pid, entry: photoMap[pid] }))
                .filter((item): item is { pid: string; entry: { url: string; record: PhotoRecord } } =>
                  Boolean(item.entry)
                );

              return (
                <div
                  key={log.id}
                  className="rounded-[8px] border border-subtle bg-card p-2.5 print:p-2 flex flex-col gap-1 print-break-avoid text-left"
                >
                  <div className="flex items-start justify-between gap-2 flex-wrap border-b border-subtle/70 pb-0.5">
                    <div className="text-[13.5px] print:text-[10pt] font-bold text-ink">
                      {idx + 1}. [{t(CATEGORY_MAP[log.category].labelKey)}]{' '}
                      <span className="report-mono-code text-[11px] print:text-[8.5pt] font-semibold text-ink-secondary">
                        #{log.shortCode}
                      </span>
                    </div>
                    <div className="text-[12px] print:text-[9pt] font-semibold text-ink-secondary tabular-nums">
                      {formatDateShort(log.createdAt, lang)} · {formatTimeShort(log.createdAt, lang)} ·{' '}
                      {t('sevShort')} {log.severity}/5
                    </div>
                  </div>

                  <p className="text-[13px] print:text-[9.5pt] leading-[1.45] text-ink text-left">
                    {log.notes}
                  </p>

                  <div className="flex flex-wrap gap-x-3.5 gap-y-0.5 text-[11.5px] print:text-[8.5pt] leading-[1.4] text-ink-secondary">
                    <span>
                      <strong>{t('symptomsTitle')}:</strong> {syms || t('noSymptoms')}
                    </span>
                    <span>
                      <strong>{lang === 'th' ? 'บริเวณ:' : 'Location:'}</strong> {log.areaLabel} (
                      <span className="report-mono-code text-[10.5px] print:text-[8pt]">
                        {formatBlurredCoords(log.blurredLat, log.blurredLng)}
                      </span>{' '}
                      · Donut {logDonut.rMinM}–{logDonut.rMaxM} {t('meterUnit')})
                    </span>
                    <span className="tabular-nums">
                      <strong>Air4Thai PM2.5:</strong> {log.airSnapshot.pm25 ?? '–'} µg/m³
                    </span>
                    {upwindSector && log.airSnapshot.wind && (
                      <span className="tabular-nums">
                        <strong>{lang === 'th' ? 'ต้นลม:' : 'Upwind:'}</strong>{' '}
                        {lang === 'th'
                          ? `${upwindSector.labelTh} (${log.airSnapshot.wind.directionDeg}° · ${log.airSnapshot.wind.speedKmh} กม./ชม.)`
                          : `${upwindSector.id} (${log.airSnapshot.wind.directionDeg}° · ${log.airSnapshot.wind.speedKmh} km/h)`}
                      </span>
                    )}
                  </div>

                  {(log.ringelmannLevel !== undefined || durText || recText) && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] print:text-[8.5pt]">
                      {log.ringelmannLevel !== undefined && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-warn-bg/70 border border-warn-dot/35 text-warn-fg font-semibold tabular-nums">
                          <RingelmannSwatchSvg level={log.ringelmannLevel} className="w-4 h-2.5" />
                          <span>{formatRingelmannShort(log.ringelmannLevel, lang)}</span>
                        </span>
                      )}
                      {durText && (
                        <span className="px-1.5 py-0.5 rounded-[4px] bg-canvas border border-subtle text-ink-secondary font-semibold tabular-nums">
                          {lang === 'th' ? `ระยะเวลา: ${durText}` : `Duration: ${durText}`}
                        </span>
                      )}
                      {recText && (
                        <span className="px-1.5 py-0.5 rounded-[4px] bg-accent-soft/65 border border-accent/25 text-on-accent-soft font-semibold">
                          {lang === 'th' ? `ประเภทพื้นที่: ${recText}` : `Receptor Type: ${recText}`}
                        </span>
                      )}
                    </div>
                  )}

                  {/* แนบรูปภาพพร้อมรหัส SHA-256 ครบ 64 ตัวอักษร (8pt IBM Plex Mono · word-break: break-all) */}
                  {includePhotos && resolvedPhotos.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-2 pt-1">
                      {resolvedPhotos.map(({ pid, entry }, pIdx) => (
                        <figure
                          key={pid}
                          className="rounded-[6px] border border-subtle bg-canvas p-1.5 flex flex-col gap-1 print-break-avoid"
                        >
                          <img
                            src={entry.url}
                            alt={`Evidence #${log.shortCode}-${pIdx + 1}`}
                            className="w-full h-[120px] print:h-[96px] object-cover rounded-[5px] media-frame"
                          />
                          {includeHash && (
                            <figcaption className="flex flex-col gap-0.5">
                              <span className="text-[10.5px] print:text-[8pt] font-semibold text-on-accent-soft leading-tight">
                                {lang === 'th'
                                  ? `รหัสยืนยันภาพ #${pIdx + 1} (SHA-256 · ครบ 64 หลัก)`
                                  : `Photo #${pIdx + 1} Integrity Digest (Full 64-char SHA-256)`}
                              </span>
                              <span className="report-mono-code text-[10px] print:text-[8pt] leading-[1.35] text-ink break-all">
                                {entry.record.sha256}
                              </span>
                            </figcaption>
                          )}
                        </figure>
                      ))}
                    </div>
                  )}

                  {/* กรณีปิดรูปภาพแต่ยังเปิดแนบรหัส SHA-256: แสดงรหัสเต็ม 64 ตัวครบทุกรูป */}
                  {!includePhotos && includeHash && resolvedPhotos.length > 0 && (
                    <div className="rounded-[6px] bg-canvas border border-subtle px-2 py-1 flex flex-col gap-0.5">
                      {resolvedPhotos.map(({ pid, entry }, pIdx) => (
                        <div key={pid} className="text-[10.5px] print:text-[8pt] text-ink-secondary">
                          <span className="font-semibold text-ink mr-1">
                            SHA-256 #{pIdx + 1}:
                          </span>
                          <span className="report-mono-code text-[10px] print:text-[8pt] text-ink break-all">
                            {entry.record.sha256}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* EPA QAPP-Aligned QA Methodology Block (break-inside: avoid · 8.5–9pt กะทัดรัด 2 คอลัมน์) */}
          <section className="rounded-[8px] bg-canvas border border-subtle p-3 print:p-2.5 print-break-avoid flex flex-col gap-1.5 text-left">
            <div className="flex items-center justify-between gap-2 border-b border-subtle pb-1 flex-wrap">
              <h2 className="text-[13px] print:text-[9.5pt] font-bold text-ink flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-on-accent-soft shrink-0" strokeWidth={2} />
                <span>{t('qaMethodologyTitle')}</span>
              </h2>
              <span className="report-mono-code text-[9.5px] print:text-[7.5pt] font-semibold text-ink-muted tracking-[0.04em]">
                EPA QAPP-ALIGNED · LOCAL-ONLY
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-x-3.5 gap-y-1.5 text-[11.5px] print:text-[8.5pt] leading-[1.42] text-ink-secondary text-left">
              <div>
                <strong className="text-ink block">
                  {lang === 'th'
                    ? '1. การตรวจสอบความแท้ของภาพ (Image Integrity)'
                    : '1. Image Integrity & Provenance'}
                </strong>
                {lang === 'th'
                  ? 'ภาพหลักฐานทุกใบถูกวาดใหม่ผ่าน HTML5 Canvas เพื่อล้างข้อมูล EXIF (พิกัด GPS/รุ่นมือถือ) 100% พร้อมสร้างรหัสแฮช SHA-256 ครบ 64 ตัวอักษรเพื่อตรวจยืนยันว่าภาพไม่ถูกตัดต่อภายหลัง'
                  : 'Every photo is redrawn on HTML5 Canvas to strip 100% of EXIF GPS/device metadata and hashed with a full 64-character SHA-256 digest for tamper verification.'}
              </div>

              <div>
                <strong className="text-ink block">
                  {lang === 'th'
                    ? '2. การคุ้มครองพิกัด (Donut Geomasking)'
                    : '2. Spatial Privacy (Donut Geomasking)'}
                </strong>
                {lang === 'th'
                  ? `ใช้เทคนิค Donut Geomasking (Hampton et al., 2010) สุ่มเลื่อนจุดศูนย์กลางออกในวงแหวน ${donutRange.rMinM}–${donutRange.rMaxM} ม. (และ ${COMMUNITY_DONUT_MASK.rMinM}–${COMMUNITY_DONUT_MASK.rMaxM} ม. สำหรับไฟล์รวมชุมชน) ไม่จัดเก็บพิกัดบ้านจริง`
                  : `Applies Hampton et al. (2010) Donut Geomasking displacing centers within ${donutRange.rMinM}–${donutRange.rMaxM}m (${COMMUNITY_DONUT_MASK.rMinM}–${COMMUNITY_DONUT_MASK.rMaxM}m for community packs); true home coordinates are never stored.`}
              </div>

              <div>
                <strong className="text-ink block">
                  {lang === 'th'
                    ? '3. ดัชนีอ้างอิงสิ่งแวดล้อมและสุขภาพ'
                    : '3. Environmental & Health Benchmarks'}
                </strong>
                {lang === 'th'
                  ? 'บันทึกค่าฝุ่นและทิศทางลมจากสถานีภาครัฐ Air4Thai / Open-Meteo ณ เวลาเกิดเหตุ เปรียบเทียบเกณฑ์เฝ้าระวังกรมอนามัย–คพ. และเกณฑ์องค์การอนามัยโลก WHO 2021 (PM2.5 เฉลี่ย 24 ชม. ≤ 15 µg/m³)'
                  : 'Cross-references Air4Thai / Open-Meteo readings at incident timestamp against Thai Dept. of Health / PCD thresholds and WHO 2021 AQG (24h PM2.5 ≤ 15 µg/m³).'}
              </div>

              <div>
                <strong className="text-ink block">
                  {lang === 'th'
                    ? '4. กรอบประเมินกลิ่น ควัน และความเชื่อมโยงทิศลม'
                    : '4. FIDOL, Ringelmann & Upwind Correlation'}
                </strong>
                {lang === 'th'
                  ? `${
                      hasAnyFidol
                        ? 'บันทึกและประเมินผลกระทบด้านกลิ่นตามกรอบ FIDOL (ความถี่ ความรุนแรง ระยะเวลา ลักษณะกลิ่น และความเปราะบางของพื้นที่)'
                        : 'รองรับการประเมินผลกระทบด้านกลิ่นตามกรอบ FIDOL (ความถี่ ความรุนแรง ระยะเวลา ลักษณะกลิ่น และความเปราะบางของพื้นที่)'
                    } ควบคู่กับการวิเคราะห์ทิศลมต้นทาง 8 ทิศ (Smell Pittsburgh)${
                      hasAnyRingelmann && ringelmannMax !== null
                        ? ` และบันทึกความทึบควันตามมาตรา Ringelmann Scale 0–5 (US EPA Visible Emissions สูงสุดเบอร์ ${ringelmannMax} หรือ ${ringelmannMax * 20}%)`
                        : ' และรองรับมาตราความทึบควัน Ringelmann Scale 0–5 (US EPA Visible Emissions)'
                    }`
                  : `${
                      hasAnyFidol
                        ? 'Assesses odor impact using the FIDOL framework (Frequency, Intensity, Duration, Offensiveness, and Location sensitivity)'
                        : 'Supports FIDOL odor assessment (Frequency, Intensity, Duration, Offensiveness, and Location sensitivity)'
                    }, paired with 8-sector upwind correlation (Smell Pittsburgh)${
                      hasAnyRingelmann && ringelmannMax !== null
                        ? ` and US EPA Ringelmann 0–5 smoke opacity observations (peak recorded #${ringelmannMax}, ${ringelmannMax * 20}%)`
                        : ' and the US EPA Ringelmann 0–5 smoke opacity scale'
                    }.`}
              </div>
            </div>
          </section>
        </section>
      </article>
    </section>
  );
}
