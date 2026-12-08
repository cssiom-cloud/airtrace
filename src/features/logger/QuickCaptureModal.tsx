import { useRef, useState } from 'react';
import { Camera, Zap, ShieldCheck } from 'lucide-react';
import {
  POLLUTION_CATEGORIES,
  type AirSnapshot,
  type BlurRadiusM,
  type IncidentRecord,
  type PhotoRecord,
  type PollutionCategory,
} from '../../types/incident';
import { Modal } from '../../components/ui/Modal';
import { CATEGORY_MAP } from '../../lib/categories';
import { stripExifAndCompress } from '../../lib/media';
import { blurCoordinates } from '../../lib/geo';
import { getCurrentCoords } from '../../platform';
import { db } from '../../db/database';
import { playSuccessSound, playTapSound } from '../../lib/sound';
import { useI18n } from '../../i18n';

interface QuickCaptureModalProps {
  open: boolean;
  onClose: () => void;
  blurRadiusM: BlurRadiusM;
  currentAirSnapshot: AirSnapshot;
  defaultCenter: { lat: number; lng: number };
  onSaved: (record: IncidentRecord) => void;
}

export function QuickCaptureModal({
  open,
  onClose,
  blurRadiusM,
  currentAirSnapshot,
  defaultCenter,
  onSaved,
}: QuickCaptureModalProps) {
  const { t, lang } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);

  const [category, setCategory] = useState<PollutionCategory>('factory');
  const [quickNote, setQuickNote] = useState('');
  const [photo, setPhoto] = useState<{ record: PhotoRecord; previewUrl: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const draftIdRef = useRef<string>(`draft-${Date.now()}`);

  const resetAndClose = () => {
    if (photo) URL.revokeObjectURL(photo.previewUrl);
    setPhoto(null);
    setQuickNote('');
    draftIdRef.current = `draft-${Date.now()}`;
    onClose();
  };

  const handlePhotoPick = async (files: FileList | null) => {
    if (!files || !files[0]) return;
    setBusy(true);
    try {
      const processed = await stripExifAndCompress(files[0], draftIdRef.current);
      if (photo) URL.revokeObjectURL(photo.previewUrl);
      setPhoto({ record: processed, previewUrl: URL.createObjectURL(processed.blob) });
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleQuickSave = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const id = draftIdRef.current;
      let rawCoords = defaultCenter;
      let source: 'gps' | 'default' = 'default';

      // ลองดึง GPS แบบไม่บล็อกนาน (ถ้าไม่ตอบใน 4 วิ ให้ใช้พื้นที่อ้างอิงก่อน)
      try {
        const gps = await Promise.race([
          getCurrentCoords(),
          new Promise<never>((_, rej) => setTimeout(() => rej(new Error('FAST_TIMEOUT')), 4000)),
        ]);
        rawCoords = { lat: gps.lat, lng: gps.lng };
        source = 'gps';
      } catch {
        // ใช้พื้นที่อ้างอิงไปก่อน ผู้ใช้กลับมาแก้ตำแหน่งภายหลังได้
      }

      const blurred = blurCoordinates(rawCoords.lat, rawCoords.lng, blurRadiusM, id);
      const nowIso = new Date().toISOString();
      const catLabel = t(CATEGORY_MAP[category].shortKey);

      const record: IncidentRecord = {
        id,
        shortCode: Math.random().toString(16).slice(2, 6).toUpperCase().padEnd(4, '0'),
        createdAt: nowIso,
        updatedAt: nowIso,
        category,
        severity: 3,
        symptoms: [],
        notes:
          quickNote.trim() ||
          (lang === 'th'
            ? `[บันทึกด่วน] ${catLabel} — รอเติมรายละเอียด`
            : `[Quick Save] ${catLabel} — details pending`),
        areaLabel: lang === 'th' ? 'จับเวลาและพิกัดเบลออัตโนมัติ' : 'Auto timestamp & blurred zone',
        blurredLat: blurred.lat,
        blurredLng: blurred.lng,
        blurRadiusM,
        geomaskMeta: blurred.meta,
        locationSource: source,
        photoIds: photo ? [photo.record.id] : [],
        airSnapshot: currentAirSnapshot,
        isDraft: true,
        isDemo: false,
      };

      await db.transaction('rw', db.incidents, db.photos, async () => {
        await db.incidents.put(record);
        if (photo) {
          await db.photos.put(photo.record);
        }
      });

      playSuccessSound();
      onSaved(record);
      resetAndClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title={t('logModalTitleQuick')}
      subtitle={t('quickCaptureHint')}
      maxWidthClass="lg:max-w-[460px]"
      footer={
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleQuickSave()}
          className="w-full min-h-[48px] px-4 py-2.5 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover active:scale-[0.98] disabled:opacity-50 text-[15px] font-semibold flex items-center justify-center gap-2"
        >
          <Zap className="w-4 h-4" strokeWidth={2.2} />
          <span>{t('logSaveDraftBtn')}</span>
        </button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1.5">
          {POLLUTION_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  playTapSound();
                  setCategory(cat);
                }}
                className={`min-h-[40px] px-3 py-1.5 rounded-[8px] border text-[13px] font-semibold ${
                  active
                    ? 'bg-ink text-canvas border-ink'
                    : 'bg-card text-ink border-subtle hover:bg-muted'
                }`}
              >
                {t(CATEGORY_MAP[cat].shortKey)}
              </button>
            );
          })}
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => void handlePhotoPick(e.target.files)}
          className="hidden"
        />

        {photo ? (
          <div className="relative rounded-[12px] overflow-hidden border border-subtle bg-card p-2">
            <img
              src={photo.previewUrl}
              alt="Quick evidence"
              className="w-full h-[180px] object-cover rounded-[8px] media-frame"
            />
            <div className="mt-2 flex items-center justify-between text-[12px] text-on-accent-soft">
              <span className="inline-flex items-center gap-1 font-medium">
                <ShieldCheck className="w-4 h-4" strokeWidth={2} />
                {lang === 'th' ? 'ลบตำแหน่งจริงออกจากรูปแล้ว' : 'GPS stripped from photo'}
              </span>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="underline font-semibold text-ink"
              >
                {lang === 'th' ? 'ถ่ายใหม่' : 'Retake'}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="w-full min-h-[120px] rounded-[12px] border border-dashed border-strong bg-card hover:bg-muted flex flex-col items-center justify-center gap-2 text-ink"
          >
            <Camera className="w-7 h-7 text-accent" strokeWidth={1.75} />
            <span className="text-[14px] font-semibold">{t('logPhotoAdd')}</span>
          </button>
        )}

        <input
          type="text"
          value={quickNote}
          onChange={(e) => setQuickNote(e.target.value)}
          placeholder={
            lang === 'th'
              ? 'โน้ตสั้นๆ (ไม่บังคับ) เช่น ควันดำท้ายซอย...'
              : 'Short note (optional)...'
          }
          className="w-full min-h-[44px] px-3 py-2 rounded-[8px] bg-card border border-subtle text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
        />
      </div>
    </Modal>
  );
}
