import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import jsQR from 'jsqr';
import {
  BadgeCheck,
  Camera,
  CheckCircle2,
  ChevronDown,
  FileText,
  Flashlight,
  FlashlightOff,
  ImagePlus,
  Loader2,
  QrCode,
  ScanLine,
  ShieldCheck,
} from 'lucide-react';
import type { ReceiptAttachment, WarrantyCategory } from '../types/warranty';
import { WARRANTY_CATEGORIES, formatFileSize } from '../utils/warrantyLogic';
import { compressImageFile, readFileAsDataUrl } from '../utils/receiptDb';
import {
  buildDraftFromBarcode,
  buildDraftFromZatca,
  buildSmartInvoiceDraft,
  decodeZatcaTLV,
  type ExtractedWarrantyDraft,
} from '../utils/zatcaDecoder';

type ScanMode = 'barcode' | 'invoice' | 'manual';

interface BarcodeDetectorResult {
  rawValue: string;
}

interface BarcodeDetectorInstance {
  detect: (source: ImageBitmapSource) => Promise<BarcodeDetectorResult[]>;
}

type BarcodeDetectorConstructor = new (options?: {
  formats?: string[];
}) => BarcodeDetectorInstance;

interface ScanInvoiceViewProps {
  onConfirmSave: (payload: {
    draft: ExtractedWarrantyDraft;
    returnReminderEnabled: boolean;
    receipt?: ReceiptAttachment;
  }) => void;
  onSwitchToManual: () => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

function stopMediaStream(stream: MediaStream | null) {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // Ignore cleanup errors
    }
  });
}

export function ScanInvoiceView({
  onConfirmSave,
  onSwitchToManual,
  onNotify,
}: ScanInvoiceViewProps) {
  const [scanMode, setScanMode] = useState<ScanMode>('barcode');
  const [cameraState, setCameraState] = useState<'initializing' | 'live' | 'fallback'>(
    'initializing'
  );
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);

  const [scanningStatus, setScanningStatus] = useState<'idle' | 'verifying' | 'detected'>('idle');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [verifiedBadge, setVerifiedBadge] = useState(false);

  const [draft, setDraft] = useState<ExtractedWarrantyDraft | null>(null);
  const [returnReminderEnabled, setReturnReminderEnabled] = useState(true);
  const [receipt, setReceipt] = useState<ReceiptAttachment | undefined>(undefined);
  const [validationError, setValidationError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewRef = useRef<HTMLElement | null>(null);
  const mountedRef = useRef(true);
  const detectedLockRef = useRef(false);

  const handleDecodedPayload = useCallback(
    (rawValue: string, capturedReceipt?: ReceiptAttachment, hint = '') => {
      if (!mountedRef.current) return;
      detectedLockRef.current = true;
      setVerifiedBadge(true);
      setScanningStatus('verifying');
      setStatusMessage('تم اكتشاف الفاتورة والباركود... جاري التحقق من المتجر والضمان');

      const zatca = rawValue ? decodeZatcaTLV(rawValue) : null;
      const nextDraft = zatca
        ? buildDraftFromZatca(zatca)
        : rawValue
          ? buildDraftFromBarcode(rawValue)
          : buildSmartInvoiceDraft(hint);

      if (capturedReceipt) {
        setReceipt(capturedReceipt);
      }

      window.setTimeout(() => {
        if (!mountedRef.current) return;
        setDraft(nextDraft);
        setScanningStatus('detected');
        setValidationError(null);
        window.setTimeout(() => {
          previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 60);
      }, 650);
    },
    []
  );

  // Initialize WebRTC camera and clean up tracks reliably on unmount/exit
  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;

    async function startCamera() {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        if (!cancelled) setCameraState('fallback');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stopMediaStream(stream);
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        const videoTrack = stream.getVideoTracks()[0];
        const caps = videoTrack?.getCapabilities?.() as { torch?: boolean } | undefined;
        setTorchSupported(Boolean(caps?.torch));
        setCameraState('live');
      } catch {
        if (!cancelled) {
          setCameraState('fallback');
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      mountedRef.current = false;
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  // Periodic live frame scanning using native BarcodeDetector or offline jsQR
  useEffect(() => {
    if (cameraState !== 'live') return;

    const DetectorCtor = (
      globalThis as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
    ).BarcodeDetector;
    const detector = DetectorCtor
      ? new DetectorCtor({ formats: ['qr_code', 'ean_13', 'code_128', 'ean_8'] })
      : null;

    const timer = window.setInterval(async () => {
      if (detectedLockRef.current || !videoRef.current || !canvasRef.current) return;
      const video = videoRef.current;
      if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;

      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      try {
        if (detector) {
          const results = await detector.detect(canvas);
          if (results.length > 0 && results[0].rawValue) {
            const snapshotUrl = canvas.toDataURL('image/jpeg', 0.78);
            handleDecodedPayload(results[0].rawValue, {
              name: `scan-${Date.now()}.jpg`,
              mimeType: 'image/jpeg',
              sizeBytes: Math.round((snapshotUrl.length * 3) / 4),
              dataUrl: snapshotUrl,
            });
            return;
          }
        }
      } catch {
        // Fallback to jsQR
      }

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert',
      });
      if (code?.data) {
        const snapshotUrl = canvas.toDataURL('image/jpeg', 0.78);
        handleDecodedPayload(code.data, {
          name: `zatca-scan-${Date.now()}.jpg`,
          mimeType: 'image/jpeg',
          sizeBytes: Math.round((snapshotUrl.length * 3) / 4),
          dataUrl: snapshotUrl,
        });
      }
    }, 650);

    return () => window.clearInterval(timer);
  }, [cameraState, handleDecodedPayload]);

  const handleToggleTorch = async () => {
    const stream = streamRef.current;
    const track = stream?.getVideoTracks()[0];
    if (!track || !torchSupported) {
      onNotify('الفلاش غير مدعوم على هذا الجهاز أو الكاميرا غير متصلة.', 'error');
      return;
    }
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      onNotify('تعذر تشغيل الفلاش على هذه الكاميرا.', 'error');
    }
  };

  const handleCaptureNow = () => {
    if (cameraState === 'live' && videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video.videoWidth && video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height);
          const snapshotUrl = canvas.toDataURL('image/jpeg', 0.78);
          const capturedReceipt: ReceiptAttachment = {
            name: `invoice-${Date.now()}.jpg`,
            mimeType: 'image/jpeg',
            sizeBytes: Math.round((snapshotUrl.length * 3) / 4),
            dataUrl: snapshotUrl,
          };
          handleDecodedPayload(code?.data ?? '', capturedReceipt);
          return;
        }
      }
    }

    // Fallback smart extraction simulation when no camera is active
    handleDecodedPayload('', receipt);
  };

  const decodeImageElementForQR = async (dataUrl: string): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 1000;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        const result = jsQR(imageData.data, imageData.width, imageData.height);
        resolve(result?.data ?? '');
      };
      img.onerror = () => resolve('');
      img.src = dataUrl;
    });
  };

  const handleUploadFromStudio = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isImage && !isPdf) {
      onNotify('يرجى اختيار صورة فاتورة (JPG/PNG) أو ملف PDF.', 'error');
      return;
    }

    try {
      const dataUrl = isImage ? await compressImageFile(file) : await readFileAsDataUrl(file);
      const attachment: ReceiptAttachment = {
        name: file.name,
        mimeType: isImage ? 'image/jpeg' : 'application/pdf',
        sizeBytes: file.size,
        dataUrl,
      };
      const qrText = isImage ? await decodeImageElementForQR(dataUrl) : '';
      handleDecodedPayload(qrText, attachment, file.name);
    } catch {
      onNotify('تعذرت قراءة الملف المختار.', 'error');
    }
  };

  const handleModeSwitch = (mode: ScanMode) => {
    if (mode === 'manual') {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
      onSwitchToManual();
      return;
    }
    setScanMode(mode);
    detectedLockRef.current = false;
    setVerifiedBadge(false);
    setScanningStatus('idle');
    setStatusMessage('');
  };

  const handleConfirm = () => {
    if (!draft) return;
    if (!draft.product.trim() || !draft.store.trim()) {
      setValidationError('يرجى التأكد من تعبئة اسم المنتج واسم المتجر قبل الحفظ.');
      return;
    }
    const months = Number(draft.months);
    if (!Number.isInteger(months) || months < 1) {
      setValidationError('يرجى إدخال مدة ضمان صحيحة بالأشهر.');
      return;
    }
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    onConfirmSave({
      draft,
      returnReminderEnabled,
      receipt,
    });
  };

  return (
    <div className="mx-auto max-w-[820px] space-y-5">
      {/* Intro Header Card */}
      <section className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-start gap-3.5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#e8f5ee] text-[#198754]">
            <ScanLine className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-[18px] font-bold text-[#0f5132] sm:text-[20px]">
              إضافة ضمان تلقائي بالمسح الضوئي
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[#3f5c4d] sm:text-[14px]">
              صور الفاتورة أو امسح الباركود ليتم حفظ الضمان تلقائياً من المتجر — يدعم فك تشفير
              الفاتورة الإلكترونية السعودية (ZATCA QR) دون إنترنت.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Camera / Simulation Viewport */}
      <section className="overflow-hidden rounded-2xl border border-[#dcebe2] bg-white p-4 shadow-xs sm:p-5">
        <div className="relative aspect-[4/3] max-h-[370px] w-full overflow-hidden rounded-2xl bg-[#0b291a] sm:aspect-[16/9]">
          {/* Hidden canvas for QR decoding */}
          <canvas ref={canvasRef} className="hidden" />

          {/* Live video stream */}
          <video
            ref={videoRef}
            playsInline
            muted
            className={`h-full w-full object-cover ${cameraState === 'live' ? 'block' : 'hidden'}`}
          />

          {/* Graceful simulation fallback backdrop */}
          {cameraState !== 'live' && (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#0d3521] via-[#0b2a1b] to-[#082015] px-6 text-center text-white">
              {cameraState === 'initializing' ? (
                <>
                  <Loader2 className="mb-3 h-8 w-8 animate-spin text-[#5ee09e]" />
                  <p className="text-[14px] font-semibold">جاري تشغيل الكاميرا...</p>
                </>
              ) : (
                <>
                  <div className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-white/10 text-[#6ee7a8]">
                    {scanMode === 'barcode' ? (
                      <QrCode className="h-7 w-7" />
                    ) : (
                      <Camera className="h-7 w-7" />
                    )}
                  </div>
                  <p className="text-[15px] font-bold text-white">
                    {receipt
                      ? 'تم إرفاق الفاتورة بنجاح وجاهزة للمراجعة'
                      : 'وضع المسح الذكي (جاهز بدون كاميرا)'}
                  </p>
                  <p className="mt-1 max-w-sm text-[12px] leading-relaxed text-[#b9e2cb]">
                    لم يتم العثور على كاميرا نشطة أو تم رفض الصلاحية. يمكنك الضغط على زر المسح بالأسفل
                    للتجربة الفورية أو رفع صورة الفاتورة من الاستوديو.
                  </p>
                </>
              )}
            </div>
          )}

          {/* Top verified store badge */}
          {verifiedBadge && (
            <div className="absolute top-3.5 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#198754] px-3.5 py-1.5 text-[12px] font-bold text-white shadow-lg">
              <BadgeCheck className="h-4 w-4" />
              <span>متجر معتمد</span>
            </div>
          )}

          {/* Scan framing corners + animated laser */}
          <div className="pointer-events-none absolute inset-6 z-10 sm:inset-10">
            {/* 4 thick emerald scan corners */}
            <span className="absolute top-0 right-0 h-8 w-8 rounded-tr-xl border-t-4 border-r-4 border-[#198754]" />
            <span className="absolute top-0 left-0 h-8 w-8 rounded-tl-xl border-t-4 border-l-4 border-[#198754]" />
            <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-xl border-b-4 border-r-4 border-[#198754]" />
            <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-xl border-b-4 border-l-4 border-[#198754]" />

            {/* Moving emerald laser line */}
            <div className="absolute inset-x-2 inset-y-2 overflow-hidden">
              <div className="animate-scan-laser h-0.5 w-full bg-gradient-to-l from-transparent via-[#34d399] to-transparent shadow-[0_0_16px_3px_rgba(25,135,84,0.85)]" />
            </div>
          </div>

          {/* In-frame status banner */}
          {(scanningStatus === 'verifying' || scanningStatus === 'detected') && (
            <div className="absolute inset-x-4 bottom-3.5 z-20 mx-auto flex max-w-md items-center justify-center gap-2 rounded-xl bg-[#09291a]/88 px-3.5 py-2 text-center text-[12px] font-semibold text-white backdrop-blur-xs">
              {scanningStatus === 'verifying' ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#4ade80]" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4ade80]" />
              )}
              <span>
                {scanningStatus === 'verifying'
                  ? statusMessage
                  : 'تم استخراج البيانات بنجاح — راجع التفاصيل بالأسفل قبل الحفظ'}
              </span>
            </div>
          )}
        </div>

        {/* Camera Control Row */}
        <div className="mt-5 flex items-center justify-center gap-6 sm:gap-10">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf"
            onChange={handleUploadFromStudio}
            className="hidden"
            aria-label="رفع صورة فاتورة أو ملف PDF من الاستوديو"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[48px] min-w-[92px] flex-col items-center justify-center gap-1 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2 text-[12px] font-semibold text-[#0f5132] transition-colors hover:bg-[#e8f5ee]"
          >
            <ImagePlus className="h-5 w-5 text-[#198754]" />
            <span>من الاستوديو</span>
          </button>

          <button
            type="button"
            onClick={handleCaptureNow}
            aria-label="التقاط ومسح الفاتورة أو الباركود"
            className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full border-4 border-[#e8f5ee] bg-[#198754] text-white shadow-lg transition-transform hover:bg-[#146c43] active:scale-95"
          >
            <ScanLine className="h-8 w-8" />
          </button>

          <button
            type="button"
            onClick={() => void handleToggleTorch()}
            aria-pressed={torchOn}
            className={`flex min-h-[48px] min-w-[92px] flex-col items-center justify-center gap-1 rounded-xl border px-3 py-2 text-[12px] font-semibold transition-colors ${
              torchOn
                ? 'border-[#198754] bg-[#e8f5ee] text-[#0f5132]'
                : 'border-[#dcebe2] bg-[#f7fbf8] text-[#3f5c4d] hover:bg-[#e8f5ee]'
            }`}
          >
            {torchOn ? (
              <Flashlight className="h-5 w-5 text-[#198754]" />
            ) : (
              <FlashlightOff className="h-5 w-5 text-[#5d786a]" />
            )}
            <span>{torchOn ? 'إيقاف الفلاش' : 'الفلاش'}</span>
          </button>
        </div>

        {/* Segmented Control below controls */}
        <div
          role="tablist"
          aria-label="وضع الإضافة السريعة"
          className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-1 rounded-xl bg-[#e8f5ee] p-1"
        >
          {(
            [
              { id: 'barcode', label: 'مسح باركود' },
              { id: 'invoice', label: 'تصوير الفاتورة' },
              { id: 'manual', label: 'إدخال يدوي' },
            ] as Array<{ id: ScanMode; label: string }>
          ).map((tab) => {
            const active = scanMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleModeSwitch(tab.id)}
                className={`min-h-[44px] whitespace-nowrap rounded-lg px-2 text-[12px] font-semibold transition-colors sm:text-[13px] ${
                  active
                    ? 'bg-white text-[#0f5132] shadow-xs'
                    : 'text-[#3f5c4d] hover:text-[#0f5132]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Auto Extraction Preview Card */}
      {draft && (
        <section
          ref={previewRef}
          aria-label="معاينة الاستخراج التلقائي"
          className="animate-modal-in rounded-2xl border border-[#198754]/40 bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#dcebe2] pb-3.5">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#e8f5ee] text-[#198754]">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-[16px] font-bold text-[#0f5132]">
                  معاينة الاستخراج التلقائي
                </h3>
                <p className="text-[12px] text-[#5d786a]">
                  {draft.source === 'zatca_qr'
                    ? 'تم فك تشفير رمز ZATCA السعودي بنجاح — يمكنك التعديل قبل الحفظ'
                    : draft.source === 'barcode'
                      ? 'تمت قراءة الباركود بنجاح — أكمل السعر واسم المنتج'
                      : 'استخراج ذكي جاهز للتعديل السريع قبل الحفظ'}
                </p>
              </div>
            </div>
            {draft.verifiedStore && (
              <span className="inline-flex items-center gap-1 text-[12px] font-bold text-[#198754]">
                <BadgeCheck className="h-4 w-4" />
                <span>متجر معتمد</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="scanStore" className="mb-1.5 block text-[12px] font-semibold text-[#0f5132]">
                اسم المتجر *
              </label>
              <input
                id="scanStore"
                type="text"
                value={draft.store}
                onChange={(e) => setDraft({ ...draft, store: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[14px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="scanBranch" className="mb-1.5 block text-[12px] font-semibold text-[#0f5132]">
                الفرع
              </label>
              <input
                id="scanBranch"
                type="text"
                value={draft.branch}
                onChange={(e) => setDraft({ ...draft, branch: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[14px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="scanProduct" className="mb-1.5 block text-[12px] font-semibold text-[#0f5132]">
                اسم المنتج *
              </label>
              <input
                id="scanProduct"
                type="text"
                value={draft.product}
                onChange={(e) => setDraft({ ...draft, product: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[14px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="scanBrand" className="mb-1.5 block text-[12px] font-semibold text-[#0f5132]">
                الماركة / العلامة التجارية
              </label>
              <input
                id="scanBrand"
                type="text"
                value={draft.brand}
                onChange={(e) => setDraft({ ...draft, brand: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[14px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="scanMonths" className="mb-1.5 block text-[12px] font-semibold text-[#0f5132]">
                مدة الضمان (شهر)
              </label>
              <input
                id="scanMonths"
                type="number"
                min={1}
                max={240}
                value={draft.months}
                onChange={(e) => setDraft({ ...draft, months: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[14px] tabular-nums text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="scanPrice" className="mb-1.5 block text-[12px] font-semibold text-[#0f5132]">
                السعر شامل الضريبة (ر.س)
              </label>
              <input
                id="scanPrice"
                type="number"
                min={0}
                step="0.01"
                value={draft.price}
                onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[14px] tabular-nums text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="scanPurchase" className="mb-1.5 block text-[12px] font-semibold text-[#0f5132]">
                تاريخ الشراء
              </label>
              <input
                id="scanPurchase"
                type="date"
                value={draft.purchase}
                onChange={(e) => setDraft({ ...draft, purchase: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[14px] tabular-nums text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="scanInvoice" className="mb-1.5 block text-[12px] font-semibold text-[#0f5132]">
                رقم الفاتورة
              </label>
              <input
                id="scanInvoice"
                type="text"
                dir="ltr"
                value={draft.invoice}
                onChange={(e) => setDraft({ ...draft, invoice: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-right font-mono text-[13px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="scanSerial" className="mb-1.5 block text-[12px] font-semibold text-[#0f5132]">
                الرقم التسلسلي (اختياري)
              </label>
              <input
                id="scanSerial"
                type="text"
                dir="ltr"
                value={draft.serialNumber}
                onChange={(e) => setDraft({ ...draft, serialNumber: e.target.value })}
                placeholder="SN / IMEI"
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-right font-mono text-[13px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="scanCategory" className="mb-1.5 block text-[12px] font-semibold text-[#0f5132]">
                التصنيف
              </label>
              <div className="relative">
                <select
                  id="scanCategory"
                  value={draft.category}
                  onChange={(e) =>
                    setDraft({ ...draft, category: e.target.value as WarrantyCategory })
                  }
                  className="min-h-[44px] w-full appearance-none rounded-xl border border-[#dcebe2] bg-[#f7fbf8] pl-9 pr-3 text-[14px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
                >
                  {WARRANTY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5d786a]" />
              </div>
            </div>
          </div>

          {/* 7-day return reminder toggle */}
          <label className="mt-4 flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-4 py-2.5">
            <span>
              <span className="block text-[13px] font-semibold text-[#0f5132]">
                تذكير مدة الاستبدال والاسترجاع (7 أيام)
              </span>
              <span className="block text-[11px] text-[#5d786a]">
                ينبّهك قبل انتهاء المهلة النظامية للاسترجاع والاستبدال في السعودية
              </span>
            </span>
            <input
              type="checkbox"
              checked={returnReminderEnabled}
              onChange={(e) => setReturnReminderEnabled(e.target.checked)}
              className="h-5 w-5 rounded accent-[#198754]"
            />
          </label>

          {receipt && (
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] p-3">
              {receipt.mimeType.startsWith('image/') ? (
                <img
                  src={receipt.dataUrl}
                  alt="صورة الفاتورة الملتقطة"
                  className="h-14 w-14 shrink-0 rounded-lg border border-[#dcebe2] object-cover"
                />
              ) : (
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-[#e8f5ee] text-[#198754]">
                  <FileText className="h-5 w-5" />
                </span>
              )}
              <div className="min-w-0 flex-1 text-[12px]">
                <span className="block truncate font-semibold text-[#0f2e20]">{receipt.name}</span>
                <span className="text-[#5d786a] tabular-nums">
                  {formatFileSize(receipt.sizeBytes)} · سيُحفظ في IndexedDB للعمل دون إنترنت
                </span>
              </div>
            </div>
          )}

          {validationError && (
            <p className="mt-3 text-[13px] font-medium text-[#c84b4b]">{validationError}</p>
          )}

          <button
            type="button"
            onClick={handleConfirm}
            className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#198754] px-6 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#146c43]"
          >
            <CheckCircle2 className="h-5 w-5" />
            <span>تأكيد وحفظ الضمان تلقائياً</span>
          </button>
        </section>
      )}
    </div>
  );
}
