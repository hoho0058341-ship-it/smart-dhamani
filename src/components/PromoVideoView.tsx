import { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Film,
  Loader2,
  Play,
  PlayCircle,
  ScanLine,
  Share2,
  Subtitles,
} from 'lucide-react';
import { useLanguage } from '../i18n';

interface PromoVideoViewProps {
  onOpenScanner?: () => void;
}

interface PromoChapter {
  id: number;
  startSec: number;
  timeLabel: string;
  badgeAr: string;
  badgeEn: string;
  isBusiness?: boolean;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  transcriptAr: string;
  transcriptEn: string;
}

const PROMO_CHAPTERS: PromoChapter[] = [
  {
    id: 1,
    startSec: 0,
    timeLabel: '00:00',
    badgeAr: 'بوابة موحّدة',
    badgeEn: 'Unified Portal',
    titleAr: 'ضماني الذكي — للأفراد والشركات',
    titleEn: 'Damani Smart — Individuals & Business',
    summaryAr: 'منصة واحدة تحمي حقوق المستهلك وتدعم أعمال المنشآت',
    summaryEn: 'One platform protecting consumer rights and empowering businesses',
    transcriptAr:
      'ضماني الذكي… منصة واحدة تجمع الأفراد والشركات والمنشآت في تجربة ضمان رقمية متكاملة.',
    transcriptEn:
      'Damani Smart… one unified platform bringing individuals and businesses together in a complete digital warranty experience.',
  },
  {
    id: 2,
    startSec: 10.5,
    timeLabel: '00:10',
    badgeAr: 'للأفراد',
    badgeEn: 'Individuals',
    titleAr: 'لوحة تحكم شاملة لضماناتك',
    titleEn: 'Complete Warranty Dashboard',
    summaryAr: 'تابع النشط، القريب من الانتهاء، وقيمة مشترياتك بالريال',
    summaryEn: 'Track active, expiring soon, and total protected value in SAR',
    transcriptAr:
      'للأفراد، لوحة تحكم واضحة تتابع كل ضماناتك النشطة، واللي قربت تنتهي، وإجمالي قيمة مشترياتك بالريال.',
    transcriptEn:
      'For individuals, a clear dashboard tracking active warranties, expiring items, and total protected purchase value in SAR.',
  },
  {
    id: 3,
    startSec: 20.7,
    timeLabel: '00:20',
    badgeAr: 'للأفراد',
    badgeEn: 'Individuals',
    titleAr: 'الماسح الضوئي و ZATCA QR',
    titleEn: 'Smart Scanner & ZATCA QR',
    summaryAr: 'امسح الفاتورة واحفظ الضمان تلقائياً حتى بدون إنترنت',
    summaryEn: 'Scan tax invoices and save warranties automatically offline',
    transcriptAr:
      'وداعاً للفواتير الورقية. امسح الباركود أو رمز زاتكا الإلكتروني، والتطبيق يحفظ الضمان تلقائياً حتى بدون إنترنت.',
    transcriptEn:
      'Say goodbye to paper receipts. Scan barcodes or ZATCA e-invoice QR codes, and save warranties automatically even offline.',
  },
  {
    id: 4,
    startSec: 32.2,
    timeLabel: '00:32',
    badgeAr: 'للشركات',
    badgeEn: 'Business',
    isBusiness: true,
    titleAr: 'بوابة أعمال احترافية متكاملة',
    titleEn: 'Full-Featured Business Portal',
    summaryAr: 'إدارة الضمانات، المبيعات المضمونة، الفروع، والمطالبات',
    summaryEn: 'Manage warranties, protected sales, branches, and claims',
    transcriptAr:
      'وللشركات والمنشآت، بوابة أعمال احترافية متكاملة بسجلها التجاري ورقمها الضريبي لإدارة الضمانات والمبيعات المضمونة من مكان واحد.',
    transcriptEn:
      'For businesses, a professional portal with CR and VAT verification to manage warranties and protected sales from one place.',
  },
  {
    id: 5,
    startSec: 45.1,
    timeLabel: '00:45',
    badgeAr: 'للشركات',
    badgeEn: 'Business',
    isBusiness: true,
    titleAr: 'إصدار ضمانات رقمية للعملاء',
    titleEn: 'Issue Digital Warranties to Customers',
    summaryAr: 'اختيار الفرع، الرقم التسلسلي، التصدير CSV، ومزامنة فورية',
    summaryEn: 'Branch selection, serial lock, CSV export, and instant delivery',
    transcriptAr:
      'أصدر ضماناً رقمياً فورياً برقم جوال العميل من أي فرع، ليصل مباشرة لحسابه دون أوراق مع إمكانية التصدير والمتابعة.',
    transcriptEn:
      'Issue digital warranties instantly via customer mobile or personal QR code from any branch, completely paperless.',
  },
  {
    id: 6,
    startSec: 57.6,
    timeLabel: '00:57',
    badgeAr: 'للشركات',
    badgeEn: 'Business',
    isBusiness: true,
    titleAr: 'استوديو إرسال العروض والحملات',
    titleEn: 'Offers & Campaigns Studio',
    summaryAr: 'أكواد خصم، تمديد ضمان، واستهداف مباشر يصل لتطبيق العميل',
    summaryEn: 'Promo codes, extended warranty offers, and targeted alerts',
    transcriptAr:
      'ومن استوديو العروض والحملات، أرسل خصومات وعروض تمديد الضمان بأكواد ترويجية تصل فوراً إلى عروض المتاجر وإشعارات عملائك.',
    transcriptEn:
      'From the offers studio, send discounts and extended warranty promo codes directly to your customers’ apps.',
  },
  {
    id: 7,
    startSec: 69.5,
    timeLabel: '01:09',
    badgeAr: 'منظومة مترابطة',
    badgeEn: 'Ecosystem',
    titleAr: 'العملاء، الإعدادات، واعرف حقك',
    titleEn: 'Customers, Settings & Consumer Rights',
    summaryAr: 'ربط مباشر مع أنظمة وزارة التجارة السعودية والمطالبات',
    summaryEn: 'Direct guidance aligned with Saudi Ministry of Commerce rules',
    transcriptAr:
      'ومع سجل العملاء وإعدادات المنشأة الكاملة، إلى جانب قسم المطالبات واعرف حقك وفق أنظمة وزارة التجارة… الحق محفوظ للجميع.',
    transcriptEn:
      'With a full customer directory, business settings, claims management, and Ministry of Commerce consumer rights… everyone stays protected.',
  },
  {
    id: 8,
    startSec: 81.7,
    timeLabel: '01:21',
    badgeAr: 'ضماني الذكي',
    badgeEn: 'Damani Smart',
    titleAr: 'ضمانك في جيبك… وشريك لمنشأتك',
    titleEn: 'Your Warranty Vault… Built for Everyone',
    summaryAr: 'سجّل دخولك الآن كأفراد أو شركات',
    summaryEn: 'Sign in now as an Individual or Business',
    transcriptAr:
      'ضماني الذكي… ضمانك في جيبك، وشريك موثوق لمنشأتك. سجّل دخولك الآن كأفراد أو شركات.',
    transcriptEn:
      'Damani Smart… your warranties in your pocket, and a trusted partner for your business. Sign in now as an individual or business.',
  },
];

export const PROMO_VIDEO_URL = `${import.meta.env.BASE_URL}media/smart-dhamani-promo.mp4?v=2`;
export const PROMO_POSTER_URL = `${import.meta.env.BASE_URL}media/smart-dhamani-promo-poster.jpg?v=2`;
export const PROMO_VTT_URL = `${import.meta.env.BASE_URL}media/smart-dhamani-promo.vtt?v=2`;
export const PROMO_SRT_URL = `${import.meta.env.BASE_URL}media/smart-dhamani-promo.srt?v=2`;

export function PromoVideoView({ onOpenScanner }: PromoVideoViewProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<number>(1);
  // Transcript panel closed by default on entry (same collapsible-cards rule).
  const [showTranscript, setShowTranscript] = useState<boolean>(false);
  const [playbackError, setPlaybackError] = useState<boolean>(false);
  const [savingToGallery, setSavingToGallery] = useState<boolean>(false);
  const [saveNotice, setSaveNotice] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const cachedBlobRef = useRef<Blob | null>(null);

  const getAbsoluteVideoUrl = () => {
    try {
      return new URL(PROMO_VIDEO_URL, window.location.href).href;
    } catch {
      return PROMO_VIDEO_URL;
    }
  };

  const handleCopyVideoLink = async () => {
    const url = getAbsoluteVideoUrl();
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(url);
      } else {
        const input = document.createElement('textarea');
        input.value = url;
        input.setAttribute('readonly', 'true');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        input.remove();
      }
      setCopiedLink(true);
      setSaveNotice(
        isEn
          ? 'Video link copied — paste it in Chrome and tap (⋮) → Download.'
          : 'تم نسخ رابط الفيديو — الصقه في متصفح Chrome ثم اضغط (⋮) ← تنزيل.'
      );
      window.setTimeout(() => setCopiedLink(false), 3000);
    } catch {
      setSaveNotice(
        isEn
          ? `Could not copy automatically. Open this link in Chrome: ${url}`
          : `تعذر النسخ التلقائي. انسخ هذا الرابط وافتحه في Chrome: ${url}`
      );
    }
  };

  const handleSaveToGallery = async () => {
    setSaveNotice('');
    setSavingToGallery(true);
    try {
      let blob = cachedBlobRef.current;
      if (!blob) {
        const response = await fetch(PROMO_VIDEO_URL);
        if (!response.ok) throw new Error('fetch_failed');
        blob = await response.blob();
        cachedBlobRef.current = blob;
      }
      const file = new File([blob], 'smart-dhamani-promo.mp4', { type: 'video/mp4' });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] }) &&
        typeof navigator.share === 'function'
      ) {
        try {
          await navigator.share({
            files: [file],
            title: isEn ? 'Damani Smart — Promo Video' : 'ضماني الذكي — الفيديو التعريفي',
          });
          setSaveNotice(
            isEn
              ? 'Choose "Save Video" from the share sheet to add it to your gallery.'
              : 'اختر «حفظ الفيديو» من قائمة المشاركة لإضافته إلى الاستديو.'
          );
          return;
        } catch (shareErr) {
          if (shareErr instanceof Error && shareErr.name === 'AbortError') return;
        }
      }

      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = 'smart-dhamani-promo.mp4';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
      setSaveNotice(
        isEn
          ? 'If download did not start on Android, tap "Copy Link", paste it in Chrome, then choose (⋮) → Download.'
          : 'إذا لم يبدأ التحميل على أندرويد، اضغط زر «نسخ الرابط» والصقه في Chrome ثم اختر (⋮) ← تنزيل.'
      );
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setSaveNotice(
        isEn
          ? 'Download blocked inside preview — tap "Direct Open" or "Copy Link" and open in Chrome.'
          : 'تعذر التحميل داخل إطار المعاينة — اضغط «فتح مباشر» أو «نسخ الرابط» وافتحه في Chrome.'
      );
    } finally {
      setSavingToGallery(false);
    }
  };

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el) return;
    const t = el.currentTime;
    let current = PROMO_CHAPTERS[0];
    for (const ch of PROMO_CHAPTERS) {
      if (t >= ch.startSec) {
        current = ch;
      }
    }
    if (current.id !== activeChapterId) {
      setActiveChapterId(current.id);
    }
  };

  const jumpToChapter = (chapter: PromoChapter) => {
    const el = videoRef.current;
    setActiveChapterId(chapter.id);
    if (!el) return;
    el.currentTime = chapter.startSec;
    void el.play().catch(() => {
      // Autoplay might be blocked by browser policy
    });
  };

  return (
    <div className="space-y-5">
      {/* Main Video Player Card */}
      <section className="dhamani-card overflow-hidden border border-[#dcebe2] bg-white">
        <div className="relative overflow-hidden bg-[#0f4c2c] px-5 py-4 text-white sm:px-6">
          <div
            className="header-geo-pattern pointer-events-none absolute inset-0 opacity-[0.08]"
            aria-hidden="true"
          />
          <div className="relative flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/15 text-[#a7f3d0]">
                <Film className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-[17px] font-extrabold sm:text-[19px]">
                  {isEn
                    ? 'Promo Video — Individuals & Businesses'
                    : 'الفيديو التعريفي — للأفراد والشركات والمنشآت'}
                </h2>
                <p className="mt-0.5 flex flex-wrap items-center gap-3 text-[12px] text-[#d2ece0]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#7ce0ab]" />
                    <span className="font-mono tabular-nums">01:32</span>
                  </span>
                  <span>{isEn ? 'HD (1280×720)' : 'دقة عالية HD (1280×720)'}</span>
                  <span>{isEn ? 'Arabic Voiceover' : 'تعليق صوتي عربي'}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSaveToGallery()}
                disabled={savingToGallery}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1b6b3e] px-3.5 text-[12.5px] font-bold text-white ring-1 ring-white/25 transition-colors hover:bg-[#155a34] disabled:opacity-65"
              >
                {savingToGallery ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
                <span>{isEn ? 'Save to Gallery' : 'حفظ في الاستديو'}</span>
              </button>
              <a
                href={PROMO_VIDEO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white px-3.5 text-[12.5px] font-bold text-[#0f4c2c] transition-colors hover:bg-[#e8f5ee]"
              >
                <ExternalLink className="h-4 w-4 text-[#1b6b3e]" />
                <span>{isEn ? 'Direct Open' : 'فتح مباشر (للتنزيل)'}</span>
              </a>
              <button
                type="button"
                onClick={() => void handleCopyVideoLink()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 text-[12.5px] font-bold text-white transition-colors hover:bg-white/20"
              >
                {copiedLink ? (
                  <Check className="h-4 w-4 text-[#8fe4b8]" />
                ) : (
                  <Copy className="h-4 w-4 text-[#a7f3d0]" />
                )}
                <span>
                  {copiedLink
                    ? isEn
                      ? 'Link Copied'
                      : 'تم نسخ الرابط'
                    : isEn
                      ? 'Copy Video Link'
                      : 'نسخ رابط الفيديو'}
                </span>
              </button>
              <a
                href={PROMO_VIDEO_URL}
                download="smart-dhamani-promo.mp4"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 text-[12.5px] font-bold text-white transition-colors hover:bg-white/20"
              >
                <Download className="h-4 w-4 text-[#a7f3d0]" />
                <span>{isEn ? 'Download MP4' : 'تحميل MP4'}</span>
              </a>
              <a
                href={PROMO_SRT_URL}
                download="smart-dhamani-promo.srt"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 text-[12.5px] font-bold text-white transition-colors hover:bg-white/20"
              >
                <Subtitles className="h-4 w-4 text-[#a7f3d0]" />
                <span>SRT</span>
              </a>
            </div>
          </div>
        </div>

        <div className="bg-[#092416]">
          <div className="relative mx-auto aspect-video w-full max-w-[1120px] bg-black">
            <video
              ref={videoRef}
              controls
              playsInline
              preload="metadata"
              poster={PROMO_POSTER_URL}
              onTimeUpdate={handleTimeUpdate}
              onError={() => setPlaybackError(true)}
              className="h-full w-full object-contain"
            >
              <source src={PROMO_VIDEO_URL} type="video/mp4" />
              <track
                kind="captions"
                src={PROMO_VTT_URL}
                srcLang="ar"
                label={isEn ? 'Arabic Captions' : 'الترجمة العربية'}
              />
              {isEn
                ? 'Your browser does not support inline video playback. Use the download button above.'
                : 'متصفحك لا يدعم تشغيل الفيديو مباشرة. يمكنك تحميل المقطع من الزر أعلاه.'}
            </video>
          </div>
        </div>

        {playbackError && (
          <div className="border-t border-[#f5c2c2] bg-[#fceeee] px-5 py-3 text-[13px] font-medium text-[#b42318]">
            {isEn
              ? 'Video playback failed in this browser. Use the Download MP4 button above to watch it locally.'
              : 'تعذر تشغيل الفيديو داخل المتصفح حالياً. يمكنك استخدام زر «تحميل MP4» لمشاهدته على جهازك.'}
          </div>
        )}

        {saveNotice && (
          <div className="border-t border-[#cce3d5] bg-[#eef8f2] px-5 py-2.5 text-[12.5px] font-bold text-[#0f4c2c]">
            {saveNotice}
          </div>
        )}

        <div className="flex flex-col justify-between gap-3 border-t border-[#e5f0ea] bg-[#f7fbf8] px-5 py-3.5 sm:flex-row sm:items-center sm:px-6">
          <p className="text-[12.5px] leading-relaxed text-[#476857]">
            {isEn ? (
              <>
                <strong>Android tip:</strong> tap <strong>(⋮)</strong> in the video player then{' '}
                <strong>Download</strong>, or tap <strong>Copy Video Link</strong> and open it in Chrome.
              </>
            ) : (
              <>
                <strong>أسهل طريقة على أندرويد:</strong> اضغط زر <strong>الثلاث نقاط (⋮)</strong>{' '}
                أسفل مشغّل الفيديو ثم <strong>«تنزيل»</strong>، أو اضغط{' '}
                <strong>«نسخ رابط الفيديو»</strong> والصقه في متصفح Chrome ثم اختر (⋮) ← تنزيل.
              </>
            )}
          </p>
          {onOpenScanner && (
            <button
              type="button"
              onClick={onOpenScanner}
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1b6b3e] px-4 text-[13px] font-bold text-white transition-colors hover:bg-[#155a34]"
            >
              <ScanLine className="h-4 w-4" />
              <span>{isEn ? 'Scan First Invoice' : 'ابدأ بمسح أول فاتورة'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Interactive Chapters Grid */}
      <section className="dhamani-card border border-[#dcebe2] bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-[16px] font-extrabold text-[#0f4c2c]">
              <PlayCircle className="h-5 w-5 text-[#1b6b3e]" />
              <span>{isEn ? 'Interactive Video Chapters' : 'فصول الفيديو التفاعلية'}</span>
            </h3>
            <p className="mt-0.5 text-[12.5px] text-[#5d786a]">
              {isEn
                ? 'Tap any chapter to jump directly to that scene.'
                : 'اضغط على أي مشهد للانتقال إليه مباشرة داخل المقطع.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {PROMO_CHAPTERS.map((chapter) => {
            const isActive = activeChapterId === chapter.id;
            const isBusiness = Boolean(chapter.isBusiness);
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => jumpToChapter(chapter)}
                className={`flex items-start gap-3 rounded-2xl border p-3.5 text-start transition-all ${
                  isActive
                    ? 'border-[#1b6b3e] bg-[#eef8f2] shadow-sm'
                    : 'border-[#dcebe2] bg-white hover:border-[#b5d6c3] hover:bg-[#f7fbf8]'
                }`}
              >
                <span
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors ${
                    isActive
                      ? 'bg-[#1b6b3e] text-white'
                      : isBusiness
                        ? 'bg-[#fff7e0] text-[#9b6a0a]'
                        : 'bg-[#e8f5ee] text-[#0f4c2c]'
                  }`}
                >
                  <Play className="h-4 w-4 fill-current" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[13px] font-extrabold leading-snug text-[#0f2e20]">
                      {isEn ? chapter.titleEn : chapter.titleAr}
                    </span>
                    <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#1b6b3e] ring-1 ring-[#cce2d5] tabular-nums">
                      {chapter.timeLabel}
                    </span>
                  </div>
                  <span
                    className={`mt-1 inline-block rounded-md px-1.5 py-0.5 text-[10.5px] font-bold ${
                      isBusiness
                        ? 'bg-[#fff4d4] text-[#8a5b05]'
                        : 'bg-[#eaf5ee] text-[#155a34]'
                    }`}
                  >
                    {isEn ? chapter.badgeEn : chapter.badgeAr}
                  </span>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[#5d786a]">
                    {isEn ? chapter.summaryEn : chapter.summaryAr}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Full Transcript */}
      <section className="dhamani-card border border-[#dcebe2] bg-white">
        <button
          type="button"
          onClick={() => setShowTranscript((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-start sm:px-6"
        >
          <span className="flex items-center gap-2 text-[15px] font-extrabold text-[#0f4c2c]">
            <FileText className="h-5 w-5 text-[#1b6b3e]" />
            <span>{isEn ? 'Full Voiceover Transcript' : 'النص الكامل للتعليق الصوتي'}</span>
          </span>
          {showTranscript ? (
            <ChevronUp className="h-5 w-5 text-[#5d786a]" />
          ) : (
            <ChevronDown className="h-5 w-5 text-[#5d786a]" />
          )}
        </button>

        {showTranscript && (
          <div className="divide-y divide-[#eaf3ee] border-t border-[#e5f0ea]">
            {PROMO_CHAPTERS.map((chapter) => {
              const isActive = activeChapterId === chapter.id;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => jumpToChapter(chapter)}
                  className={`flex w-full flex-col gap-1.5 px-5 py-3.5 text-start transition-colors sm:flex-row sm:items-start sm:gap-4 sm:px-6 ${
                    isActive ? 'bg-[#eef8f2]' : 'hover:bg-[#f7fbf8]'
                  }`}
                >
                  <span className="w-16 shrink-0 font-mono text-[12px] font-bold text-[#1b6b3e] tabular-nums">
                    {chapter.timeLabel}
                  </span>
                  <span className="text-[13.5px] leading-relaxed text-[#254435]">
                    {isEn ? chapter.transcriptEn : chapter.transcriptAr}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
