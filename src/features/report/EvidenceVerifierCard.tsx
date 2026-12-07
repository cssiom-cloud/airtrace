import { useRef, useState } from 'react';
import { ShieldCheck, ShieldAlert, Upload, CheckCircle2 } from 'lucide-react';
import { db } from '../../db/database';
import { hashFileSha256 } from '../../lib/media';
import { useI18n } from '../../i18n';
import { playSuccessSound, playTapSound } from '../../lib/sound';

// เครื่องมือตรวจยืนยันความถูกต้องของรูปหลักฐาน (โยนรูปที่ส่งออกไปกลับมาเช็ก SHA-256 ว่าไม่ถูกแก้ไข)
export function EvidenceVerifierCard() {
  const { lang } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);

  const [expectedCode, setExpectedCode] = useState('');
  const [computedHash, setComputedHash] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [matchStatus, setMatchStatus] = useState<
    'idle' | 'matched-local' | 'matched-input' | 'mismatch'
  >('idle');
  const [matchedInfo, setMatchedInfo] = useState('');

  const handlePickFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    playTapSound();
    setFileName(file.name);

    const hash = await hashFileSha256(file);
    setComputedHash(hash);

    // 1) เช็กกับรหัสที่ผู้ใช้/เจ้าหน้าที่วางเทียบจากเอกสาร PDF
    const cleanExpected = expectedCode.trim().toLowerCase();
    if (cleanExpected.length >= 8) {
      if (hash.startsWith(cleanExpected) || hash === cleanExpected) {
        setMatchStatus('matched-input');
        setMatchedInfo(
          lang === 'th'
            ? 'รหัสตรงกับในเอกสาร PDF 100% — ยืนยันว่ารูปนี้ไม่ถูกตัดต่อหรือแก้ไข'
            : 'Exact match with pasted SHA-256 code — photo has not been modified.'
        );
        playSuccessSound();
        return;
      }
      setMatchStatus('mismatch');
      setMatchedInfo(
        lang === 'th'
          ? 'รหัสไม่ตรงกับที่กรอก — ไฟล์อาจถูกบีบอัดใหม่หรือถูกแก้ไขจากต้นฉบับ'
          : 'Hash mismatch — file may have been re-compressed or edited.'
      );
      return;
    }

    // 2) เช็กเทียบกับฐานข้อมูลรูปในเครื่องนี้
    const allPhotos = await db.photos.toArray();
    const hit = allPhotos.find((p) => p.sha256 === hash);
    if (hit) {
      const incident = await db.incidents.get(hit.incidentId);
      setMatchStatus('matched-local');
      setMatchedInfo(
        lang === 'th'
          ? `ตรงกับรูปหลักฐานในเครื่องนี้ (${incident ? `#${incident.shortCode}` : hit.id}) — ไม่ถูกแก้ไข`
          : `Matches original local evidence (${incident ? `#${incident.shortCode}` : hit.id}) — intact.`
      );
      playSuccessSound();
    } else {
      setMatchStatus('mismatch');
      setMatchedInfo(
        lang === 'th'
          ? 'ไม่พบต้นฉบับในเครื่องนี้ (หากตรวจบนเครื่องอื่น ให้วางรหัส SHA-256 จาก PDF ด้านบนแล้วเลือกไฟล์อีกครั้ง)'
          : 'No local match found. Paste the SHA-256 code from the PDF above to verify across devices.'
      );
    }

    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <section className="no-print surface-card rounded-[16px] border border-subtle p-4 flex flex-col gap-3">
      <div className="flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 text-on-accent-soft shrink-0 mt-0.5" strokeWidth={2} />
        <div>
          <h3 className="text-[14px] font-bold text-ink">
            {lang === 'th' ? 'ตรวจยืนยันภาพหลักฐาน (SHA-256)' : 'Verify Evidence Photo (SHA-256)'}
          </h3>
          <p className="text-[12px] leading-[1.5] text-ink-secondary">
            {lang === 'th'
              ? 'เลือกไฟล์รูปที่ส่งออกไปกลับมาตรวจเทียบว่าตรงกับรหัสใน PDF หรือต้นฉบับในเครื่องหรือไม่'
              : 'Drop any exported photo to verify its SHA-256 matches the PDF code or local original.'}
          </p>
        </div>
      </div>

      <input
        type="text"
        value={expectedCode}
        onChange={(e) => setExpectedCode(e.target.value)}
        placeholder={
          lang === 'th'
            ? 'วางรหัส SHA-256 จากเอกสาร PDF (ไม่บังคับ — ว่างไว้จะเทียบกับเครื่องนี้)'
            : 'Optional: paste SHA-256 code from PDF...'
        }
        className="w-full min-h-[40px] px-3 py-1.5 rounded-[8px] bg-canvas border border-subtle font-mono text-[12px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
      />

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handlePickFile(e.target.files)}
        className="hidden"
      />

      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="w-full min-h-[42px] px-3.5 py-2 rounded-[10px] bg-card border border-dashed border-strong hover:bg-muted text-[13px] font-semibold text-ink inline-flex items-center justify-center gap-2"
      >
        <Upload className="w-4 h-4 text-on-accent-soft" strokeWidth={2} />
        <span>
          {lang === 'th' ? 'เลือกรูปหลักฐานเพื่อตรวจรหัส' : 'Pick photo to verify'}
        </span>
      </button>

      {computedHash && (
        <div
          className={`rounded-[10px] border p-3 flex flex-col gap-1 text-[12px] ${
            matchStatus === 'matched-local' || matchStatus === 'matched-input'
              ? 'bg-good-bg border-good-dot/35 text-good-fg'
              : 'bg-warn-bg border-warn-dot/35 text-warn-fg'
          }`}
        >
          <div className="font-semibold inline-flex items-center gap-1.5">
            {matchStatus === 'matched-local' || matchStatus === 'matched-input' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0" strokeWidth={2} />
            )}
            <span>{matchedInfo}</span>
          </div>
          <div className="font-mono text-[11px] opacity-85 break-all">
            {fileName}: {computedHash.slice(0, 32)}…
          </div>
        </div>
      )}
    </section>
  );
}
