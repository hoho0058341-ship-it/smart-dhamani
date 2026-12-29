import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Camera, ImagePlus, Loader2, QrCode, X } from 'lucide-react';
import { useLanguage } from '../i18n';
import { validateReceiptFile } from '../utils/receiptDb';
import { isValidSerialBarcode } from '../utils/serialBarcode';
import {
  decodeConsumerQRPayload,
  normalizePhoneNumber,
  type ConsumerIdentityQRPayload,
} from '../services/warrantyTransferService';

interface BarcodeDetectorResult {
  rawValue: string;
}

interface BarcodeDetectorInstance {
  detect: (source: ImageBitmapSource) => Promise<BarcodeDetectorResult[]>;
}

type BarcodeDetectorConstructor = new (options?: {
  formats?: string[];
}) => BarcodeDetectorInstance;

type JsQRFunction = typeof import('jsqr').default;

let jsQRPromise: Promise<JsQRFunction> | null = null;

// jsQR is only a fallback for browsers without BarcodeDetector, so it is
// downloaded on first use instead of shipping in the initial bundle.
function loadJsQR(): Promise<JsQRFunction> {
  if (!jsQRPromise) {
    jsQRPromise = import('jsqr').then((mod) => mod.default);
  }
  return jsQRPromise;
}

function createQrDetector(rawMode = false): BarcodeDetectorInstance | null {
  const DetectorCtor = (
    globalThis as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
  ).BarcodeDetector;
  if (!DetectorCtor) return null;
  try {
    return new DetectorCtor({ formats: rawMode ? ['qr_code','code_128','code_39','ean_13','ean_8','upc_a','upc_e','itf','data_matrix'] : ['qr_code'] });
  } catch {
    return null;
  }
}

// Longest edge of the frame handed to the decoder; full camera resolution
// makes every decode pass process megapixels for no benefit.
const DECODE_MAX_DIMENSION = 720;


interface CustomerQRScannerModalProps {
  isOpen: boolean;
  onDetected: (customer: ConsumerIdentityQRPayload) => void;
  /** Raw barcode mode (product serial): any decoded value is returned. */
  onRawValue?: (value: string) => void;
  /** Serial/IMEI mode: reject invoice QR / Base64 / URL payloads and keep scanning. */
  serialMode?: boolean;
  onClose: () => void;
  /** Optional heading overrides (e.g. scanning an offer barcode). */
  title?: string;
  subtitle?: string;
  manualPlaceholder?: string;
}

export function CustomerQRScannerModal({
  isOpen,
  onDetected,
  onClose,
  onRawValue,
  serialMode,
  title,
  subtitle,
  manualPlaceholder,
}: CustomerQRScannerModalProps) {
  const { lang, dir } = useLanguage();
  const isEn = lang === 'en';
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const manualInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const startingRef = useRef(false);
  const lastDecodeRef = useRef(0);
  const decodingRef = useRef(false);
  const detectorRef = useRef<BarcodeDetectorInstance | null | undefined>(undefined);
  // Latest callbacks in refs so changing props never restarts the camera.
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [processing, setProcessing] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [scanWarning, setScanWarning] = useState('');
  const lastRejectedRef = useRef<{ value: string; at: number }>({ value: '', at: 0 });

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    startingRef.current = false;
    decodingRef.current = false;
    setCameraActive(false);
  }, []);

  const parseAndEmit = useCallback(
    (raw: string): boolean => {
      if (onRawValue && raw.trim()) {
        const value = raw.trim();
        if (serialMode && !isValidSerialBarcode(value)) {
          // Invoice QR / Base64 / URL: ignore it, warn once per code (not
          // every frame) and keep the camera scanning for the real serial.
          const now = Date.now();
          if (lastRejectedRef.current.value !== value || now - lastRejectedRef.current.at > 4000) {
            lastRejectedRef.current = { value, at: now };
            setScanWarning(
              isEn
                ? 'This is an invoice barcode. Point the camera at the serial (IMEI/SN) barcode on the device or box.'
                : 'هذا باركود فاتورة، وجّه الكاميرا نحو باركود الرقم التسلسلي (IMEI/SN) على الجهاز أو الكرتون.'
            );
          }
          return false;
        }
        setScanWarning('');
        stopCamera(); onRawValue(value); onCloseRef.current(); return true;
      }
      const decoded = decodeConsumerQRPayload(raw);
      if (decoded) {
        stopCamera();
        onDetectedRef.current(decoded);
        onCloseRef.current();
        return true;
      }
      // Fallback: plain Saudi mobile number encoded directly
      const normalized = normalizePhoneNumber(raw);
      if (/^05\d{8}$/.test(normalized)) {
        stopCamera();
        onDetectedRef.current({
          type: 'DHM_CONSUMER_ID',
          phone: normalized,
          accountId: `usr-${normalized.slice(-6)}`,
        });
        onCloseRef.current();
        return true;
      }
      return false;
    },
    [stopCamera, onRawValue, serialMode, isEn]
  );

  const scanFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2 || !video.videoWidth) {
      rafRef.current = requestAnimationFrame(scanFrame);
      return;
    }
    if (detectorRef.current === undefined) {
      detectorRef.current = createQrDetector(Boolean(onRawValue));
    }
    const now = performance.now();
    const interval = detectorRef.current ? 90 : 200;
    if (decodingRef.current || now - lastDecodeRef.current < interval) {
      rafRef.current = requestAnimationFrame(scanFrame);
      return;
    }
    lastDecodeRef.current = now;
    decodingRef.current = true;

    // Native detector reads the video directly; the canvas copy is only
    // needed for the jsQR fallback, so build it lazily there.
    const drawFrame = (): CanvasRenderingContext2D | null => {
      const scale = Math.min(
        1,
        DECODE_MAX_DIMENSION / Math.max(video.videoWidth, video.videoHeight)
      );
      const width = Math.max(1, Math.round(video.videoWidth * scale));
      const height = Math.max(1, Math.round(video.videoHeight * scale));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) ctx.drawImage(video, 0, 0, width, height);
      return ctx;
    };

    const finish = (raw: string | null) => {
      decodingRef.current = false;
      if (raw && parseAndEmit(raw)) return;
      if (streamRef.current) {
        rafRef.current = requestAnimationFrame(scanFrame);
      }
    };

    if (detectorRef.current) {
      detectorRef.current
        .detect(video)
        .then((results) => finish(results[0]?.rawValue ?? null))
        .catch(() => {
          // Native detector failed on this device: fall back to jsQR.
          detectorRef.current = null;
          finish(null);
        });
    } else {
      loadJsQR()
        .then((jsQR) => {
          const ctx = drawFrame();
          if (!ctx) return finish(null);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(img.data, img.width, img.height, {
            inversionAttempts: 'dontInvert',
          });
          finish(code?.data ?? null);
        })
        .catch(() => finish(null));
    }
  }, [parseAndEmit]);

  const startCamera = useCallback(async () => {
    if (startingRef.current || streamRef.current) return;
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        isEn
          ? 'Camera unavailable in this browser. Upload a QR image or enter the code manually.'
          : 'الكاميرا غير متاحة في هذا المتصفح. ارفع صورة الرمز أو أدخل الرمز يدوياً.'
      );
      return;
    }
    startingRef.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280, max: 1280 },
          height: { ideal: 720, max: 720 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: false,
      });
      if (!videoRef.current) {
        // Modal closed while the camera was starting: release it at once.
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setCameraActive(true);
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (error) {
      const denied = (error as { name?: string })?.name === 'NotAllowedError';
      setCameraError(
        denied
          ? isEn
            ? 'Camera permission was denied. Allow camera access in your browser settings, then reopen the scanner.'
            : 'تم رفض إذن الكاميرا. اسمح بالوصول إلى الكاميرا من إعدادات المتصفح ثم أعد فتح المسح.'
          : isEn
            ? 'Could not access the camera. Allow permission or upload a QR image.'
            : 'تعذر تشغيل الكاميرا. اسمح بالوصول أو ارفع صورة لرمز QR العميل.'
      );
    } finally {
      startingRef.current = false;
    }
  }, [isEn, scanFrame]);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setCameraError('');
      setScanWarning('');
      lastRejectedRef.current = { value: '', at: 0 };
      setManualCode('');
      return;
    }
    void startCamera();
    return () => stopCamera();
  }, [isOpen, startCamera, stopCamera]);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProcessing(true);
    setCameraError('');
    try {
      if ((await validateReceiptFile(file, false, 10 * 1024 * 1024)) !== 'image') {
        setCameraError(isEn ? 'Choose a JPG/PNG/WebP image up to 10 MB.' : 'اختر صورة JPG أو PNG أو WebP حتى 10 ميجابايت.');
        return;
      }
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      let raw: string | null = null;
      const detector = createQrDetector(Boolean(onRawValue));
      if (detector) {
        try {
          const results = await detector.detect(canvas);
          raw = results[0]?.rawValue ?? null;
        } catch {
          raw = null;
        }
      }
      if (!raw) {
        const jsQR = await loadJsQR();
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const qr = jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
        raw = qr?.data ?? null;
      }
      if (!raw || !parseAndEmit(raw)) {
        if (!(serialMode && raw && !isValidSerialBarcode(raw))) setCameraError(
          serialMode
            ? isEn
              ? 'No valid serial (IMEI/SN) barcode found in this image.'
              : 'لم يتم العثور على باركود رقم تسلسلي (IMEI/SN) صالح في الصورة.'
            : isEn
              ? 'No valid Damani Smart consumer QR found in this image.'
              : 'لم يتم العثور على رمز QR صالح لعميل ضماني الذكي في الصورة.'
        );
      }
    } catch {
      setCameraError(isEn ? 'Could not read image file.' : 'تعذر قراءة ملف الصورة.');
    } finally {
      setProcessing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Scan Customer QR' : 'مسح QR العميل'}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#062215]/75 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-[440px] overflow-hidden rounded-[24px] border border-[#dcebe2] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 bg-[#0f5132] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/15">
              <QrCode className="h-5 w-5 text-[#8fe4b8]" />
            </span>
            <div>
              <h3 className="text-[15.5px] font-extrabold">
                {title ?? (isEn ? 'Scan Customer QR' : 'مسح QR العميل')}
              </h3>
              <p className="text-[11px] text-[#bfe3d0]">
                {subtitle ??
                  (isEn
                    ? 'Point the camera at the customer’s personal ID code'
                    : 'وجّه الكاميرا نحو رمز العميل الشخصي في تطبيق ضماني الذكي')}
              </p>
              {serialMode && (
                <p dir="ltr" className="mt-0.5 text-right text-[10px] font-semibold tracking-wide text-[#8fe4b8]">
                  (Code 128 / Code 39 / QR / EAN)
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'إغلاق'}
            className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#072919]">
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className={`${serialMode ? 'h-32 w-[86%] max-w-[340px]' : 'h-44 w-44'} rounded-2xl border-2 border-[#6ee7a8] shadow-[0_0_0_9999px_rgba(6,34,21,0.42)]`} />
            </div>
            {!cameraActive && !cameraError && (
              <div className="absolute inset-0 grid place-items-center text-white">
                <Loader2 className="h-7 w-7 animate-spin text-[#8fe4b8]" />
              </div>
            )}
          </div>

          {scanWarning && (
            <div className="rounded-xl border border-[#f3dfae] bg-[#fdf6e0] px-3 py-2 text-[12px] font-medium text-[#8a6d1a]">
              {scanWarning}
            </div>
          )}

          {cameraError && (
            <div className="rounded-xl border border-[#f5c2c2] bg-[#fceeee] px-3 py-2 text-[12px] font-medium text-[#b42318]">
              <p>{cameraError}</p>
              <button
                type="button"
                onClick={() => manualInputRef.current?.focus()}
                className="mt-2 min-h-[42px] w-full rounded-xl bg-[#198754] px-4 text-[12.5px] font-extrabold text-white hover:bg-[#146c43]"
              >
                {isEn ? 'Enter code manually' : 'إدخال يدوي'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={processing}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 text-[12.5px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
            >
              {processing ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#198754]" />
              ) : (
                <ImagePlus className="h-4 w-4 text-[#198754]" />
              )}
              <span>{isEn ? 'Upload QR Image' : 'رفع صورة الرمز'}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleFileUpload(e)}
              className="hidden"
            />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!parseAndEmit(manualCode)) {
                if (!serialMode) setCameraError(
                  isEn
                    ? 'Enter a valid DHM-USER code or Saudi mobile (05XXXXXXXX).'
                    : 'أدخل رمز DHM-USER صالح أو رقم جوال يبدأ بـ 05.'
                );
              }
            }}
            className="flex items-center gap-2 border-t border-[#e8f2ec] pt-3"
          >
            <input
              ref={manualInputRef}
              type="text"
              dir={serialMode && !isEn ? 'rtl' : 'ltr'}
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder={manualPlaceholder ?? (serialMode ? (isEn ? 'Enter serial / IMEI manually' : 'أدخل الرقم التسلسلي أو IMEI يدوياً') : isEn ? 'Paste DHM-USER code or 05XXXXXXXX' : 'الصق رمز DHM-USER أو 05XXXXXXXX')}
              className={`min-h-[40px] min-w-0 flex-1 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] outline-none focus:border-[#198754] focus:bg-white ${serialMode && !isEn ? 'px-2 text-[10px] font-semibold' : 'px-3 font-mono text-[12px]'}`}
            />
            <button
              type="submit"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#0f5132] px-3.5 text-[12px] font-bold text-white hover:bg-[#0b3d26]"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>{isEn ? 'Use' : 'اعتماد'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
