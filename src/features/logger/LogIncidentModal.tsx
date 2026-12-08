import { useEffect, useRef, useState } from 'react';
import { Camera, Crosshair, MapPin, ShieldCheck, Trash2, AlertTriangle } from 'lucide-react';
import {
  DEFAULT_SYMPTOM_IDS,
  FIDOL_DURATION_PRESETS,
  POLLUTION_CATEGORIES,
  RECEPTOR_TYPES,
  SMOKE_CATEGORIES,
  type AirSnapshot,
  type BlurRadiusM,
  type GeomaskMeta,
  type IncidentRecord,
  type PhotoRecord,
  type PollutionCategory,
  type ReceptorType,
  type RingelmannLevel,
  type SeverityLevel,
} from '../../types/incident';
import { Modal } from '../../components/ui/Modal';
import { HealthGuideCard } from '../../components/ui/HealthGuideCard';
import { AnimatedCheck } from '../../components/ui/AnimatedCheck';
import { RingelmannScalePicker } from '../../components/ui/RingelmannScalePicker';
import { CATEGORY_MAP, getSeverityColorVar, getSeverityLabelKey } from '../../lib/categories';
import { blurCoordinates, formatBlurredCoords, getDonutRangeForRadius } from '../../lib/geo';
import { stripExifAndCompress } from '../../lib/media';
import { formatBytes, formatDateShort, formatTimeShort } from '../../lib/format';
import { getCurrentCoords } from '../../platform';
import { db } from '../../db/database';
import { playSuccessSound, playTapSound } from '../../lib/sound';
import { useI18n } from '../../i18n';

interface LogIncidentModalProps {
  open: boolean;
  onClose: () => void;
  editingIncident: IncidentRecord | null;
  preselectedSymptom?: string | null;
  blurRadiusM: BlurRadiusM;
  defaultWatermark: boolean;
  currentAirSnapshot: AirSnapshot;
  defaultCenter: { lat: number; lng: number };
  onSaved: (record: IncidentRecord, isEdit: boolean) => void;
  onRequestMapPick?: () => void;
  pickedCoords?: { lat: number; lng: number } | null;
}

interface PendingPhoto {
  record: PhotoRecord;
  previewUrl: string;
  isExisting: boolean;
}

function makeShortCode(): string {
  return Math.random().toString(16).slice(2, 6).toUpperCase().padEnd(4, '0');
}

export function LogIncidentModal({
  open,
  onClose,
  editingIncident,
  preselectedSymptom,
  blurRadiusM,
  defaultWatermark,
  currentAirSnapshot,
  defaultCenter,
  onSaved,
  onRequestMapPick,
  pickedCoords,
}: LogIncidentModalProps) {
  const { t, lang } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [incidentId, setIncidentId] = useState<string>('');
  const [category, setCategory] = useState<PollutionCategory>('factory');
  const [severity, setSeverity] = useState<SeverityLevel>(3);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [areaLabel, setAreaLabel] = useState('');
  const [durationMinutes, setDurationMinutes] = useState<number | undefined>(undefined);
  const [receptorType, setReceptorType] = useState<ReceptorType | undefined>(undefined);
  const [ringelmannLevel, setRingelmannLevel] = useState<RingelmannLevel | undefined>(undefined);
  const [geomaskMeta, setGeomaskMeta] = useState<GeomaskMeta>(() => ({
    method: 'donut-hampton-2010',
    ...getDonutRangeForRadius(blurRadiusM),
  }));
  const [blurredCoords, setBlurredCoords] = useState<{ lat: number; lng: number }>(defaultCenter);
  const [locationSource, setLocationSource] = useState<'gps' | 'manual' | 'default'>('default');
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'denied'>('idle');
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([]);
  const [processingPhotos, setProcessingPhotos] = useState(false);
  const [watermarkOn, setWatermarkOn] = useState(defaultWatermark);
  const [shortCodeRef, setShortCodeRef] = useState(makeShortCode);
  const [saving, setSaving] = useState(false);

  // ตั้งค่าเริ่มต้นทุกครั้งที่เปิดหน้าต่าง (แยกโหมดเพิ่มใหม่กับแก้ไข)
  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    const targetId =
      editingIncident?.id ||
      `inc-${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${makeShortCode()}`}`;

    setIncidentId(targetId);
    setShortCodeRef(editingIncident?.shortCode || makeShortCode());
    setWatermarkOn(defaultWatermark);
    setCategory(editingIncident?.category || 'factory');
    setSeverity(editingIncident?.severity || 3);
    setSymptoms(
      editingIncident?.symptoms || (preselectedSymptom ? [preselectedSymptom] : [])
    );
    setNotes(editingIncident?.notes || '');
    setAreaLabel(editingIncident?.areaLabel || '');
    setDurationMinutes(editingIncident?.durationMinutes);
    setReceptorType(editingIncident?.receptorType);
    setRingelmannLevel(editingIncident?.ringelmannLevel);
    setLocationSource(editingIncident?.locationSource || 'default');
    setGpsStatus('idle');
    setRemovedPhotoIds([]);

    if (editingIncident) {
      setBlurredCoords({
        lat: editingIncident.blurredLat,
        lng: editingIncident.blurredLng,
      });
      setGeomaskMeta(
        editingIncident.geomaskMeta || {
          method: 'donut-hampton-2010',
          ...getDonutRangeForRadius(editingIncident.blurRadiusM),
        }
      );
    } else {
      const initialBlur = blurCoordinates(
        defaultCenter.lat,
        defaultCenter.lng,
        blurRadiusM,
        targetId
      );
      setBlurredCoords({ lat: initialBlur.lat, lng: initialBlur.lng });
      setGeomaskMeta(initialBlur.meta);
    }

    // โหลดรูปเดิมถ้าอยู่ในโหมดแก้ไข
    if (editingIncident && editingIncident.photoIds.length > 0) {
      db.photos
        .bulkGet(editingIncident.photoIds)
        .then((records) => {
          if (cancelled) return;
          const loaded: PendingPhoto[] = records
            .filter((r): r is PhotoRecord => Boolean(r))
            .map((r) => ({
              record: r,
              previewUrl: URL.createObjectURL(r.blob),
              isExisting: true,
            }));
          setPhotos(loaded);
        })
        .catch(() => {
          if (!cancelled) setPhotos([]);
        });
    } else {
      setPhotos([]);
    }

    return () => {
      cancelled = true;
    };
  }, [open, editingIncident, preselectedSymptom, blurRadiusM, defaultCenter.lat, defaultCenter.lng]);

  // ล้าง objectURL ตอนปิดเพื่อไม่ให้เปลืองหน่วยความจำ
  useEffect(() => {
    return () => {
      photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, [photos]);

  // รับพิกัดที่ผู้ใช้จิ้มเลือกเองจากหน้าแผนที่
  useEffect(() => {
    if (!open || !pickedCoords || !incidentId) return;
    const blurred = blurCoordinates(pickedCoords.lat, pickedCoords.lng, blurRadiusM, incidentId);
    setBlurredCoords({ lat: blurred.lat, lng: blurred.lng });
    setGeomaskMeta(blurred.meta);
    setLocationSource('manual');
    setGpsStatus('idle');
  }, [pickedCoords, open, blurRadiusM, incidentId]);

  const handleGetGps = async () => {
    playTapSound();
    setGpsStatus('loading');
    try {
      const raw = await getCurrentCoords();
      const blurred = blurCoordinates(raw.lat, raw.lng, blurRadiusM, incidentId || 'gps');
      setBlurredCoords({ lat: blurred.lat, lng: blurred.lng });
      setGeomaskMeta(blurred.meta);
      setLocationSource('gps');
      setGpsStatus('idle');
    } catch {
      setGpsStatus('denied');
    }
  };

  const handleAddPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setProcessingPhotos(true);
    try {
      const incoming = Array.from(files).slice(0, 4 - photos.length);
      const processed: PendingPhoto[] = [];
      const stampTime = `${formatDateShort(new Date().toISOString(), lang)} ${formatTimeShort(
        new Date().toISOString(),
        lang
      )}`;
      for (const file of incoming) {
        const record = await stripExifAndCompress(file, incidentId, 1440, 0.82, {
          enabled: watermarkOn,
          shortCode: shortCodeRef,
          dateTimeLabel: stampTime,
          areaLabel: areaLabel.trim() || (lang === 'th' ? 'พื้นที่ที่บันทึก' : 'Recorded zone'),
          blurRadiusM,
          pm25: currentAirSnapshot.pm25,
        });
        processed.push({
          record,
          previewUrl: URL.createObjectURL(record.blob),
          isExisting: false,
        });
      }
      setPhotos((prev) => [...prev, ...processed]);
    } finally {
      setProcessingPhotos(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = (photoId: string, isExisting: boolean) => {
    playTapSound();
    setPhotos((prev) => {
      const target = prev.find((p) => p.record.id === photoId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.record.id !== photoId);
    });
    if (isExisting) {
      setRemovedPhotoIds((prev) => [...prev, photoId]);
    }
  };

  const toggleSymptom = (id: string) => {
    playTapSound();
    setSymptoms((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const catLabel = t(CATEGORY_MAP[category].shortKey);
      const record: IncidentRecord = {
        id: incidentId,
        shortCode: editingIncident?.shortCode || shortCodeRef,
        createdAt: editingIncident?.createdAt || nowIso,
        updatedAt: nowIso,
        category,
        severity,
        symptoms,
        notes:
          notes.trim() ||
          (lang === 'th' ? `พบเหตุ${catLabel}` : `${catLabel} incident reported`),
        areaLabel:
          areaLabel.trim() ||
          (lang === 'th' ? 'บริเวณพื้นที่ที่บันทึก' : 'Recorded general area'),
        blurredLat: blurredCoords.lat,
        blurredLng: blurredCoords.lng,
        blurRadiusM: editingIncident?.blurRadiusM || blurRadiusM,
        geomaskMeta,
        locationSource,
        ...(durationMinutes !== undefined ? { durationMinutes } : {}),
        ...(receptorType !== undefined ? { receptorType } : {}),
        ...(SMOKE_CATEGORIES.includes(category) && ringelmannLevel !== undefined
          ? { ringelmannLevel }
          : {}),
        photoIds: photos.map((p) => p.record.id),
        airSnapshot: editingIncident?.airSnapshot || currentAirSnapshot,
        isDraft: false,
        isDemo: false,
      };

      const newPhotos = photos.filter((p) => !p.isExisting).map((p) => p.record);

      await db.transaction('rw', db.incidents, db.photos, async () => {
        await db.incidents.put(record);
        if (newPhotos.length > 0) {
          await db.photos.bulkPut(newPhotos);
        }
        if (removedPhotoIds.length > 0) {
          await db.photos.bulkDelete(removedPhotoIds);
        }
      });

      playSuccessSound();
      onSaved(record, Boolean(editingIncident));
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const nowIso = editingIncident?.createdAt || new Date().toISOString();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingIncident ? t('logModalTitleEdit') : t('logModalTitleNew')}
      subtitle={`${formatDateShort(nowIso, lang)} · ${formatTimeShort(nowIso, lang)} | Donut ${geomaskMeta.rMinM}–${geomaskMeta.rMaxM} ${t('meterUnit')} | Air4Thai: ${
        currentAirSnapshot.pm25 !== null ? `${currentAirSnapshot.pm25} µg/m³` : '-'
      }`}
      footer={
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            disabled={saving || processingPhotos}
            onClick={handleSubmit}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover active:scale-[0.98] disabled:opacity-50 text-[15px] font-semibold transition-transform duration-100"
          >
            {editingIncident ? t('logUpdateBtn') : t('logSaveBtn')}
          </button>
          <p className="text-[12px] leading-[1.5] text-ink-secondary text-center">
            {t('logSaveFooter')}
          </p>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {/* 1. หมวดมลพิษ */}
        <section className="flex flex-col gap-2">
          <span className="text-[14px] font-semibold text-ink">{t('logTypeTitle')}</span>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('logTypeTitle')}>
            {POLLUTION_CATEGORIES.map((cat) => {
              const selected = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    playTapSound();
                    setCategory(cat);
                  }}
                  className={`min-h-[42px] px-3 py-1.5 rounded-[8px] border text-[13px] font-semibold transition-colors duration-100 ${
                    selected
                      ? 'bg-ink text-canvas border-ink'
                      : 'bg-card text-ink border-subtle hover:bg-muted'
                  }`}
                >
                  {t(CATEGORY_MAP[cat].labelKey)}
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. ความรุนแรง 1-5 (ตัวเลื่อนตรงคอลัมน์ 5 ช่องเป๊ะ + สีเปลี่ยนตามระดับ) */}
        <section className="flex flex-col gap-2">
          <span className="text-[14px] font-semibold text-ink">{t('sevLabel')}</span>
          <div
            className="relative bg-card rounded-[10px] border border-subtle p-1"
            role="radiogroup"
            aria-label={t('sevLabel')}
          >
            <div className="relative grid grid-cols-5">
              <span
                aria-hidden="true"
                className="sliding-pill absolute inset-y-0 left-0 w-1/5 rounded-[6px] pointer-events-none"
                style={{
                  transform: `translateX(${(severity - 1) * 100}%)`,
                  backgroundColor: getSeverityColorVar(severity),
                }}
              />
              {([1, 2, 3, 4, 5] as SeverityLevel[]).map((level) => {
                const active = severity === level;
                return (
                  <button
                    key={level}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      playTapSound();
                      setSeverity(level);
                    }}
                    className={`relative z-10 min-h-[44px] font-mono text-[14px] font-semibold tabular-nums transition-colors duration-100 ${
                      active ? 'text-white' : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>
          <p
            className="text-[13px] font-medium leading-[1.5]"
            style={{ color: getSeverityColorVar(severity) }}
          >
            {t(getSeverityLabelKey(severity))}
          </p>
        </section>

        {/* 2.5 มาตราความทึบควัน Ringelmann 0–5 (แสดงอัตโนมัติเมื่อเลือกหมวดควัน: โรงงาน / เผาขยะ-ไฟป่า) */}
        {SMOKE_CATEGORIES.includes(category) && (
          <RingelmannScalePicker value={ringelmannLevel} onChange={setRingelmannLevel} />
        )}

        {/* 2.6 ข้อมูลเสริมตามมาตรฐานกลิ่น FIDOL (ไม่บังคับ: Duration & Receptor Sensitivity) */}
        <section className="rounded-[12px] bg-canvas/75 border border-subtle p-3 flex flex-col gap-3">
          <div>
            <span className="text-[13px] font-semibold text-ink">{t('fidolSectionTitle')}</span>
            <p className="text-[11.5px] leading-[1.45] text-ink-secondary mt-0.5">
              {t('fidolSectionHint')}
            </p>
          </div>

          {/* FIDOL Duration */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-ink-secondary">
              {t('fidolDurationLabel')}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {FIDOL_DURATION_PRESETS.map((preset) => {
                const active = durationMinutes === preset.minutes;
                return (
                  <button
                    key={preset.minutes}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      playTapSound();
                      setDurationMinutes(active ? undefined : preset.minutes);
                    }}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-[8px] border font-mono text-[12px] font-semibold tabular-nums transition-colors duration-100 ${
                      active
                        ? 'bg-accent-soft text-on-accent-soft border-accent/50'
                        : 'bg-card text-ink border-subtle hover:bg-muted'
                    }`}
                  >
                    {lang === 'th' ? preset.labelTh : preset.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          {/* FIDOL Location / Receptor Sensitivity (Inline SVG icons) */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-ink-secondary">
              {t('fidolReceptorLabel')}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {RECEPTOR_TYPES.map((rt) => {
                const active = receptorType === rt;
                const labelKey = `receptor_${rt}` as const;
                return (
                  <button
                    key={rt}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      playTapSound();
                      setReceptorType(active ? undefined : rt);
                    }}
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-[8px] border text-[12px] font-semibold inline-flex items-center gap-2 text-left transition-colors duration-100 ${
                      active
                        ? 'bg-accent-soft text-on-accent-soft border-accent/50'
                        : 'bg-card text-ink border-subtle hover:bg-muted'
                    }`}
                  >
                    <svg
                      viewBox="0 0 18 18"
                      className="w-4 h-4 shrink-0"
                      fill="none"
                      aria-hidden="true"
                    >
                      {rt === 'residential' && (
                        <path
                          d="M2.5 8.5L9 3l6.5 5.5M4.5 7.5V15h9V7.5"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      {rt === 'school' && (
                        <path
                          d="M2.5 7.5L9 4l6.5 3.5L9 11 2.5 7.5ZM5 9.2V13.5c0 .8 1.8 1.5 4 1.5s4-.7 4-1.5V9.2"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      {rt === 'hospital' && (
                        <path
                          d="M3.5 4.5h11a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1ZM9 7v6M6 10h6"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      {rt === 'vulnerable_home' && (
                        <path
                          d="M9 2.5L3.5 5v4.3c0 3.3 2.3 5.4 5.5 6.2 3.2-.8 5.5-2.9 5.5-6.2V5L9 2.5ZM9 6.5v4M7 8.5h4"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                    </svg>
                    <span className="truncate">{t(labelKey)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. อาการที่พบ + คำแนะนำสุขภาพ */}
        <section className="flex flex-col gap-2">
          <span className="text-[14px] font-semibold text-ink">{t('symptomsTitle')}</span>
          <div className="flex flex-wrap gap-2">
            {DEFAULT_SYMPTOM_IDS.map((id) => {
              const active = symptoms.includes(id);
              const labelKey = `sym_${id}` as const;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleSymptom(id)}
                  className={`inline-flex items-center gap-2 min-h-[42px] px-3 py-1.5 rounded-[8px] border text-[13px] font-semibold transition-colors duration-100 active:scale-[0.97] ${
                    active
                      ? 'bg-accent-soft text-on-accent-soft border-accent/45'
                      : 'bg-card text-ink border-subtle hover:bg-muted'
                  }`}
                >
                  <AnimatedCheck checked={active} size="sm" />
                  <span>{t(labelKey)}</span>
                </button>
              );
            })}
          </div>
          <HealthGuideCard
            symptoms={symptoms}
            pm25={currentAirSnapshot.pm25}
          />
        </section>

        {/* 4. รูปภาพหลักฐาน + ล้าง EXIF อัตโนมัติ */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[14px] font-semibold text-ink">{t('logPhotoTitle')}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                role="checkbox"
                aria-checked={watermarkOn}
                onClick={() => {
                  playTapSound();
                  setWatermarkOn((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-secondary hover:text-ink"
              >
                <AnimatedCheck checked={watermarkOn} size="sm" />
                <span>{lang === 'th' ? 'ประทับลายน้ำเวลา/PM2.5' : 'Stamp time/PM2.5'}</span>
              </button>
              <span className="font-mono text-[12px] text-ink-secondary tabular-nums">
                {photos.length}/4
              </span>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => void handleAddPhotos(e.target.files)}
            className="hidden"
          />

          <div className="flex flex-wrap gap-2.5">
            {photos.map((item) => (
              <div
                key={item.record.id}
                className="relative w-[96px] rounded-[10px] bg-card border border-subtle p-1.5 flex flex-col gap-1"
              >
                <img
                  src={item.previewUrl}
                  alt="Evidence preview"
                  className="w-full h-[76px] rounded-[6px] object-cover media-frame"
                />
                <div className="font-mono text-[10px] text-ink-secondary truncate tabular-nums">
                  {formatBytes(item.record.sizeBytes)} · {item.record.sha256.slice(0, 6)}
                </div>
                <button
                  type="button"
                  onClick={() => handleRemovePhoto(item.record.id, item.isExisting)}
                  aria-label={t('detailDelete')}
                  className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-danger-solid text-on-danger flex items-center justify-center shadow-xs"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
              </div>
            ))}

            {photos.length < 4 && (
              <button
                type="button"
                disabled={processingPhotos}
                onClick={() => fileInputRef.current?.click()}
                className="min-w-[132px] min-h-[108px] px-3 py-2 rounded-[10px] border border-dashed border-strong bg-card hover:bg-muted text-ink flex flex-col items-center justify-center gap-1.5 text-[13px] font-semibold"
              >
                <Camera className="w-5 h-5 text-accent" strokeWidth={1.75} />
                <span className="text-center leading-[1.4]">
                  {processingPhotos ? t('logPhotoProcessing') : t('logPhotoAdd')}
                </span>
              </button>
            )}
          </div>

          <div className="rounded-[8px] bg-accent-soft/70 border border-subtle px-3 py-2 flex flex-col gap-1">
            <div className="flex items-start gap-1.5 text-[12px] leading-[1.5] text-on-accent-soft">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} />
              <span>{t('logPhotoStripNote')}</span>
            </div>
            <div className="flex items-start gap-1.5 text-[12px] leading-[1.5] text-ink-secondary">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>{t('logPhotoPrivacyWarn')}</span>
            </div>
          </div>
        </section>

        {/* 5. ตำแหน่ง GPS + เบลอเป็นวงกว้าง */}
        <section className="flex flex-col gap-2">
          <span className="text-[14px] font-semibold text-ink">{t('logLocationTitle')}</span>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleGetGps()}
              disabled={gpsStatus === 'loading'}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[13px] font-semibold text-ink"
            >
              <Crosshair className="w-4 h-4 text-accent" strokeWidth={2} />
              <span>{gpsStatus === 'loading' ? t('logGpsLoading') : t('logUseGps')}</span>
            </button>

            {onRequestMapPick && (
              <button
                type="button"
                onClick={onRequestMapPick}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[13px] font-semibold text-ink"
              >
                <MapPin className="w-4 h-4 text-ink-secondary" strokeWidth={1.75} />
                <span>{lang === 'th' ? 'เลือกจุดคร่าวๆ บนแผนที่' : 'Pick on map'}</span>
              </button>
            )}
          </div>

          <div className="px-3 py-2 rounded-[8px] bg-muted border border-subtle font-mono text-[12px] text-ink-secondary tabular-nums flex items-center justify-between gap-2 flex-wrap">
            <span>
              {formatBlurredCoords(blurredCoords.lat, blurredCoords.lng)} · Donut {geomaskMeta.rMinM}–{geomaskMeta.rMaxM}{' '}
              {t('meterUnit')}
            </span>
            <span className="font-sans text-[12px] text-on-accent-soft font-semibold">
              {locationSource === 'gps'
                ? lang === 'th'
                  ? 'เบลอแบบ Donut จาก GPS แล้ว'
                  : 'Donut-masked from GPS'
                : locationSource === 'manual'
                  ? lang === 'th'
                    ? 'เลือกบนแผนที่แล้ว'
                    : 'Picked on map'
                  : lang === 'th'
                    ? 'พื้นที่เริ่มต้น'
                    : 'Default area'}
            </span>
          </div>

          {gpsStatus === 'denied' && (
            <p className="text-[12px] leading-[1.5] text-warn-fg">{t('logGpsDenied')}</p>
          )}

          <input
            type="text"
            value={areaLabel}
            onChange={(e) => setAreaLabel(e.target.value)}
            placeholder={t('logAreaPlaceholder')}
            className="w-full min-h-[44px] px-3 py-2 rounded-[8px] bg-card border border-subtle text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
          />
        </section>

        {/* 6. รายละเอียดเพิ่มเติม */}
        <section className="flex flex-col gap-1.5">
          <label htmlFor="incident-notes" className="text-[14px] font-semibold text-ink">
            {t('logNotesTitle')}
          </label>
          <textarea
            id="incident-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('logNotesPlaceholder')}
            className="w-full px-3 py-2.5 rounded-[8px] bg-card border border-subtle text-[14px] leading-[1.6] text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent resize-y"
          />
        </section>
      </div>
    </Modal>
  );
}
