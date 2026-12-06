// ใช้ AudioContext ตัวเดียวทั้งแอป กันเบราว์เซอร์บล็อกเวลาสร้างหลายตัว
let audioCtx: AudioContext | null = null;
let soundEnabled = false;

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

function canPlaySound(): boolean {
  if (!soundEnabled || typeof window === 'undefined') return false;
  // เผื่อผู้ใช้เปิดลดการเคลื่อนไหวไว้ ให้ปิดเสียงอัตโนมัติตามกติกาการเข้าถึง
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return false;
  }
  return true;
}

function getOrCreateContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;

  if (!audioCtx) {
    audioCtx = new AudioCtor({ latencyHint: 'interactive' });
  }

  // บน iOS Safari หลังสลับแอปกลับมามันจะค้างที่ interrupted ไม่ใช่แค่ suspended เลยต้องเช็กทั้งคู่
  const state = audioCtx.state as string;
  if (state === 'suspended' || state === 'interrupted') {
    void audioCtx.resume();
  }
  return audioCtx;
}

// เสียงคลิกเบาๆ สำหรับแท็บหรือตัวเลือก (~24ms)
export function playTapSound(): void {
  if (!canPlaySound()) return;
  const ctx = getOrCreateContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(340, now + 0.024);

  // ต้องเริ่มจาก 0.0001 แทน 0 ไม่งั้น exponentialRamp จะโยน RangeError และเกิดเสียงป๊อป
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.12, now + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.03);
}

// เสียงสลับเปิด/ปิด (เสียงสูงขึ้นเมื่อเปิด ลดลงเมื่อปิด)
export function playToggleSound(isOn: boolean): void {
  if (!canPlaySound()) return;
  const ctx = getOrCreateContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(isOn ? 390 : 520, now);
  osc.frequency.exponentialRampToValueAtTime(isOn ? 560 : 350, now + 0.055);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.14, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.065);
}

// เสียงบันทึกข้อมูลสำเร็จ (คู่เสียงเมเจอร์เธิร์ดเบาๆ 5:4)
export function playSuccessSound(): void {
  if (!canPlaySound()) return;
  const ctx = getOrCreateContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const freqs = [440, 550];
  freqs.forEach((freq, i) => {
    const start = now + i * 0.065;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.14, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.15);
  });
}
