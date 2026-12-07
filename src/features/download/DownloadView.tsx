import { Smartphone, Download, Globe, CheckCircle2, Share2, WifiOff, Camera } from 'lucide-react';
import { useI18n } from '../../i18n';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { playSuccessSound, playTapSound } from '../../lib/sound';

// หา URL หน้า GitHub Releases อัตโนมัติเมื่อเปิดจาก GitHub Pages (*.github.io/<repo>/)
function resolveReleasesUrl(): string {
  const envRepo = import.meta.env.VITE_GITHUB_REPO as string | undefined;
  if (envRepo && envRepo.includes('/')) {
    return `https://github.com/${envRepo}/releases/latest`;
  }
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io')) {
    const owner = window.location.hostname.replace('.github.io', '');
    const firstSeg = window.location.pathname.split('/').filter(Boolean)[0];
    if (owner && firstSeg) {
      return `https://github.com/${owner}/${firstSeg}/releases/latest`;
    }
  }
  return 'https://github.com/releases';
}

export function DownloadView({ onToast }: { onToast: (msg: string) => void }) {
  const { t, lang } = useI18n();
  const { canInstallPrompt, isInstalled, promptInstall } = usePwaInstall();
  const releasesUrl = resolveReleasesUrl();

  const handleInstallPwa = async () => {
    playTapSound();
    const ok = await promptInstall();
    if (ok) {
      playSuccessSound();
      onToast(t('downloadPwaInstalled'));
    }
  };

  return (
    <section className="panel-enter flex flex-col gap-5">
      {/* Header Banner */}
      <div className="surface-card rounded-[16px] border border-subtle p-5 lg:p-6 flex flex-col gap-2">
        <div className="inline-flex items-center gap-2 text-on-accent-soft text-[12px] font-semibold">
          <Smartphone className="w-4 h-4" strokeWidth={2} />
          <span>AIRTRACE Mobile · Android &amp; iPhone</span>
        </div>
        <h2 className="text-[17px] font-bold text-ink leading-[1.4]">{t('downloadHeroTitle')}</h2>
        <p className="text-[12.5px] leading-[1.65] text-ink-secondary max-w-2xl">
          {t('downloadHeroDesc')}
        </p>
      </div>

      {/* 2 Main Install Options */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Android APK (Capacitor via GitHub Releases) */}
        <article className="surface-card rounded-[16px] border border-subtle p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2.5">
            <div className="w-11 h-11 rounded-[12px] bg-accent-soft flex items-center justify-center text-on-accent-soft">
              <Download className="w-5 h-5" strokeWidth={2} />
            </div>
            <h3 className="text-[14px] font-bold text-ink">{t('downloadAndroidTitle')}</h3>
            <p className="text-[12.5px] leading-[1.6] text-ink-secondary">
              {t('downloadAndroidDesc')}
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <a
              href={releasesUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playTapSound()}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-[10px] bg-accent text-on-accent hover:bg-accent-hover text-[12.5px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" strokeWidth={2} />
              <span>{t('downloadApkBtn')}</span>
            </a>

            <div className="rounded-[10px] bg-canvas border border-subtle p-3.5 text-[12px] leading-[1.65] text-ink-secondary flex flex-col gap-1">
              <div className="font-semibold text-ink">{t('downloadAndroidGuideTitle')}</div>
              <span>{t('downloadAndroidStep1')}</span>
              <span>{t('downloadAndroidStep2')}</span>
              <span>{t('downloadAndroidStep3')}</span>
            </div>
          </div>
        </article>

        {/* Browser PWA Install (Android + iPhone) */}
        <article className="surface-card rounded-[16px] border border-subtle p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2.5">
            <div className="w-11 h-11 rounded-[12px] bg-muted flex items-center justify-center text-ink">
              <Globe className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <h3 className="text-[14px] font-bold text-ink">{t('downloadPwaTitle')}</h3>
            <p className="text-[12.5px] leading-[1.6] text-ink-secondary">{t('downloadPwaDesc')}</p>
          </div>

          <div className="flex flex-col gap-3">
            {isInstalled ? (
              <div className="min-h-[48px] px-4 py-2.5 rounded-[10px] bg-good-bg text-good-fg text-[12.5px] font-semibold inline-flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4" strokeWidth={2} />
                <span>{t('downloadPwaInstalled')}</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={!canInstallPrompt}
                onClick={() => void handleInstallPwa()}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-[10px] bg-ink text-canvas hover:opacity-90 disabled:opacity-50 text-[12.5px] font-semibold inline-flex items-center justify-center gap-2"
              >
                <Smartphone className="w-4 h-4" strokeWidth={2} />
                <span>
                  {canInstallPrompt
                    ? t('downloadPwaBtn')
                    : lang === 'th'
                      ? 'ทำตามขั้นตอนด้านล่างเพื่อเพิ่มลงหน้าจอ'
                      : 'Follow the steps below to add to home screen'}
                </span>
              </button>
            )}

            <div className="rounded-[10px] bg-canvas border border-subtle p-3.5 text-[12px] leading-[1.65] text-ink-secondary flex flex-col gap-1">
              <div className="font-semibold text-ink">{t('downloadIosGuideTitle')}</div>
              <span>{t('downloadIosStep1')}</span>
              <span>{t('downloadIosStep2')}</span>
              <span>{t('downloadIosStep3')}</span>
            </div>
          </div>
        </article>
      </div>

      {/* Feature Comparison Table */}
      <div className="surface-card rounded-[16px] border border-subtle p-5 flex flex-col gap-3">
        <h3 className="text-[13.5px] font-bold text-ink">{t('downloadCompareTitle')}</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-subtle text-ink-secondary">
                <th className="py-2.5 pr-4 font-semibold">
                  {lang === 'th' ? 'ความสามารถ' : 'Capability'}
                </th>
                <th className="py-2.5 px-3 font-semibold">Web (GitHub Pages)</th>
                <th className="py-2.5 pl-3 font-semibold text-on-accent-soft">
                  App (Android / PWA)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle text-ink">
              <tr>
                <td className="py-2.5 pr-4 inline-flex items-center gap-2">
                  <WifiOff className="w-4 h-4 text-ink-secondary shrink-0" />
                  {lang === 'th' ? 'จดเหตุการณ์ตอนไม่มีเน็ต' : 'Offline incident logging'}
                </td>
                <td className="py-2.5 px-3 text-ink-secondary">
                  {lang === 'th' ? 'ได้ (หลังเปิดครั้งแรก)' : 'Yes (after first load)'}
                </td>
                <td className="py-2.5 pl-3 font-semibold text-good-fg">
                  {lang === 'th' ? 'ได้เต็มรูปแบบ' : 'Full offline'}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 inline-flex items-center gap-2">
                  <Camera className="w-4 h-4 text-ink-secondary shrink-0" />
                  {lang === 'th' ? 'ถ่ายรูปและลบตำแหน่งจริงอัตโนมัติ' : 'Photo + auto GPS strip'}
                </td>
                <td className="py-2.5 px-3">{lang === 'th' ? 'รองรับ' : 'Supported'}</td>
                <td className="py-2.5 pl-3 font-semibold text-good-fg">
                  {lang === 'th' ? 'รองรับ + เปิดกล้องไวกว่า' : 'Faster camera access'}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 inline-flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-ink-secondary shrink-0" />
                  {lang === 'th' ? 'ดึงค่าฝุ่น Air4Thai & แชร์เข้า LINE' : 'Air4Thai sync & LINE share'}
                </td>
                <td className="py-2.5 px-3 text-ink-secondary">
                  {lang === 'th' ? 'อัปเดตทุก 30 นาที + โหลดรูปแชร์' : '30-min sync + download PNG'}
                </td>
                <td className="py-2.5 pl-3 font-semibold text-good-fg">
                  {lang === 'th' ? 'ดึงสด + กดแชร์เข้า LINE ตรง' : 'Live fetch + native share'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
