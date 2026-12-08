import { useRef, useState } from 'react';
import { Users, Upload, Share2, Trash2 } from 'lucide-react';
import type { CommunityPointRecord, IncidentRecord } from '../../types/incident';
import {
  clearCommunityPacks,
  exportCommunityPack,
  importCommunityPacks,
} from '../../lib/community';
import { useI18n } from '../../i18n';
import { playSuccessSound, playTapSound } from '../../lib/sound';

interface CommunityMergeBarProps {
  realLogs: IncidentRecord[];
  communityPoints: CommunityPointRecord[];
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

// โหมดรวมไฟล์จากหลายบ้าน (ส่งไฟล์ .json ผ่านกลุ่ม LINE แล้วนำมารวมบนแผนที่และรายงานโดยไม่ต้องมีเซิร์ฟเวอร์)
export function CommunityMergeBar({
  realLogs,
  communityPoints,
  onToast,
}: CommunityMergeBarProps) {
  const { lang } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const uniqueBatches = new Set(communityPoints.map((p) => p.batchId)).size;

  const handleExportPack = async () => {
    if (realLogs.length === 0 || busy) return;
    playTapSound();
    setBusy(true);
    try {
      await exportCommunityPack(
        realLogs,
        lang === 'th' ? 'จุดชุมชนจากเครื่องนี้' : 'Community pack from this device'
      );
      playSuccessSound();
      onToast(
        lang === 'th'
          ? 'สร้างชุดข้อมูลชุมชนแบบไม่ระบุตัวตนแล้ว ส่งเข้ากลุ่ม LINE ให้เพื่อนบ้านรวมได้ทันที'
          : 'Anonymized community pack ready to share in LINE groups'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleImportPacks = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const res = await importCommunityPacks(files);
      if (res.importedCount > 0) {
        playSuccessSound();
        onToast(
          lang === 'th'
            ? `รวมข้อมูลจากเพื่อนบ้านเพิ่ม ${res.importedCount} จุด (${res.batchCount} ไฟล์) เรียบร้อยแล้ว`
            : `Merged ${res.importedCount} neighbor points from ${res.batchCount} file(s)`
        );
      } else {
        onToast(
          lang === 'th'
            ? 'ไม่พบข้อมูลจุดชุมชนในไฟล์ที่เลือก'
            : 'No valid AIRTRACE community points found in selected file',
          'error'
        );
      }
    } catch {
      onToast(
        lang === 'th' ? 'อ่านไฟล์ชุดข้อมูลชุมชนไม่สำเร็จ' : 'Failed to parse community pack file',
        'error'
      );
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleClear = async () => {
    playTapSound();
    await clearCommunityPacks();
    onToast(
      lang === 'th' ? 'ล้างจุดที่นำเข้าจากเพื่อนบ้านแล้ว' : 'Cleared imported community points',
      'info'
    );
  };

  return (
    <div className="surface-card rounded-[14px] border border-subtle p-3.5 flex flex-col gap-2.5">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="flex items-start gap-2">
          <Users className="w-4 h-4 text-on-accent-soft shrink-0 mt-0.5" strokeWidth={2} />
          <div>
            <div className="text-[13px] font-bold text-ink">
              {lang === 'th'
                ? 'รวมหลักฐานหลายบ้าน (ไม่ต้องมีเซิร์ฟเวอร์)'
                : 'Multi-Household Community Merge (Serverless)'}
            </div>
            <p className="text-[12px] leading-[1.5] text-ink-secondary">
              {lang === 'th'
                ? 'ส่งออกไฟล์เฉพาะจุด Donut Geomasking 200–500 ม. (Hampton et al., 2010 — ไม่มีพิกัดจริง รูป หรือที่อยู่) แชร์เข้ากลุ่ม LINE แล้วนำไฟล์หลายบ้านมารวมกันบนแผนที่ได้'
                : 'Share Donut-masked 200–500m packs via LINE (Hampton et al., 2010 — no raw GPS, photos, or addresses) and merge multiple neighbors here.'}
            </p>
          </div>
        </div>

        {communityPoints.length > 0 && (
          <span className="font-mono text-[12px] px-2 py-0.5 rounded-[6px] bg-accent-soft text-on-accent-soft font-semibold shrink-0">
            +{communityPoints.length} {lang === 'th' ? `จุด (${uniqueBatches} ชุด)` : `pts (${uniqueBatches})`}
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        multiple
        onChange={(e) => void handleImportPacks(e.target.files)}
        className="hidden"
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={realLogs.length === 0 || busy}
          onClick={() => void handleExportPack()}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[8px] bg-accent text-on-accent hover:bg-accent-hover disabled:opacity-45 text-[12px] font-semibold"
        >
          <Share2 className="w-3.5 h-3.5" strokeWidth={2} />
          <span>{lang === 'th' ? 'ส่งออกไฟล์ชุมชนของฉัน' : 'Export My Anonymized Pack'}</span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[8px] bg-card border border-subtle hover:bg-muted text-[12px] font-semibold text-ink"
        >
          <Upload className="w-3.5 h-3.5 text-on-accent-soft" strokeWidth={2} />
          <span>{lang === 'th' ? 'นำเข้าไฟล์จากเพื่อนบ้าน' : 'Import Neighbor Packs'}</span>
        </button>

        {communityPoints.length > 0 && (
          <button
            type="button"
            onClick={() => void handleClear()}
            className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1.5 rounded-[8px] bg-muted text-ink-secondary hover:bg-danger-bg hover:text-danger-fg text-[12px] font-semibold"
          >
            <Trash2 className="w-3.5 h-3.5" strokeWidth={2} />
            <span>{lang === 'th' ? 'ล้างจุดชุมชน' : 'Clear'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
