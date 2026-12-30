import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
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
  ShieldAlert,
  ShieldCheck,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  MinistryReportContext,
  ReceiptAttachment,
  SecurityAlertEvent,
  Warranty,
  WarrantyCategory,
} from '../types/warranty';
import { WARRANTY_CATEGORIES, formatFileSize } from '../utils/warrantyLogic';
import { parseIssuedClaimFromUrl, parseIssuedCodeFromUrl } from '../utils/transferLink';
import { compressImageFile, readFileAsDataUrl, validateReceiptFile } from '../utils/receiptDb';
import {
  buildDraftFromBarcode,
  buildDraftFromZatca,
  buildEmptyInvoiceDraft,
  decodeTransferQRPayload,
  decodeZatcaTLV,
  findDuplicateInvoice,
  findDuplicateSerial,
  verifyZatcaInvoice,
  type DecodedTransferQR,
  type ExtractedWarrantyDraft,
} from '../utils/zatcaDecoder';
import {
  decodeIssuedWarrantyBackupQR,
  type IssuedWarrantyBackupQRPayload,
} from '../services/warrantyTransferService';
import { useLanguage } from '../i18n';
import {
  decodeAllBarcodesFromImage,
  supportsMultiBarcode,
  type CropRegion,
} from '../utils/imageDecode';
import { selectInvoiceAndSerials } from '../utils/multiBarcode';
import { CropRegionEditor } from './CropRegionEditor';
import { formatAmountEn } from '../utils/ocrFields';
import { runOnDeviceOcr } from '../services/onDeviceOcr';
import { isBlacklistedOcrLine } from '../utils/ocrLineItems';
import { findExactDuplicateInvoice, hasWarrantiesFromVat } from '../utils/storeGrouping';
import { decodeSmartWarrantyQr, buildDraftFromSmartQr } from '../utils/smartWarrantyQr';
import { QuickChips } from './QuickChips';
import { CustomerQRScannerModal } from './CustomerQRScannerModal';
import {
  applyOptionalDefaults,
  isSameInvoiceDuplicate,
  OPTIONAL_PLACEHOLDER_AR,
  OPTIONAL_PLACEHOLDER_EN,
  UNSPECIFIED_AR,
  UNSPECIFIED_EN,
} from '../utils/quickChips';

type ScanMode = 'barcode' | 'invoice' | 'manual';

interface BarcodeDetectorResult {
  rawValue: string;
  format?: string;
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

// 720p-class preview is plenty for QR/barcode decoding. Asking for the
// camera's maximum resolution makes every decode pass process megapixels.
const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  video: {
    facingMode: { ideal: 'environment' },
    width: { ideal: 1280, max: 1280 },
    height: { ideal: 720, max: 720 },
    frameRate: { ideal: 30, max: 30 },
  },
  audio: false,
};

// Longest edge of the frame handed to the decoder.
const DECODE_MAX_DIMENSION = 800;

function drawVideoFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  maxDimension = DECODE_MAX_DIMENSION
): boolean {
  const scale = Math.min(1, maxDimension / Math.max(video.videoWidth, video.videoHeight));
  const width = Math.max(1, Math.round(video.videoWidth * scale));
  const height = Math.max(1, Math.round(video.videoHeight * scale));
  // Resizing a canvas resets it, so only touch the size when it changes.
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;
  ctx.drawImage(video, 0, 0, width, height);
  return true;
}

interface ScanInvoiceViewProps {
  existingWarranties: Warranty[];
  onConfirmSave: (payload: {
    draft: ExtractedWarrantyDraft;
    extraDrafts?: ExtractedWarrantyDraft[];
    returnReminderEnabled: boolean;
    receipt?: ReceiptAttachment;
  }) => void;
  onClaimTransfer: (code: string) => void;
  onClaimIssuedWarranty?: (rawPayload: string) => void;
  onOpenMinistryReport: (context: MinistryReportContext) => void;
  onLogSecurityAlert: (alert: Omit<SecurityAlertEvent, 'id' | 'createdAt'>) => void;
  onSwitchToManual: () => void;
  /** Manual claim-code entry (camera denied fallback). */
  onOpenManualCode?: () => void;
  /** Open an already-saved warranty (exact duplicate invoice guard). */
  onOpenExistingWarranty?: (warranty: Warranty) => void;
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
  existingWarranties,
  onConfirmSave,
  onClaimTransfer,
  onClaimIssuedWarranty,
  onOpenMinistryReport,
  onLogSecurityAlert,
  onSwitchToManual,
  onOpenManualCode,
  onOpenExistingWarranty,
  onNotify,
}: ScanInvoiceViewProps) {
  const { t, lang, formatCategory } = useLanguage();
  const [scanMode, setScanMode] = useState<ScanMode>('barcode');
  const [cameraDenied, setCameraDenied] = useState(false);
  const [cameraState, setCameraState] = useState<'initializing' | 'live' | 'fallback'>(
    'initializing'
  );
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);

  const [scanningStatus, setScanningStatus] = useState<'idle' | 'verifying' | 'detected'>('idle');
  const [draft, setDraft] = useState<ExtractedWarrantyDraft | null>(null);
  const [detectedTransfer, setDetectedTransfer] = useState<DecodedTransferQR | null>(null);
  const [detectedIssuedClaim, setDetectedIssuedClaim] = useState<{
    raw: string;
    payload: IssuedWarrantyBackupQRPayload;
  } | null>(null);
  const [returnReminderEnabled, setReturnReminderEnabled] = useState(true);
  const [receipt, setReceipt] = useState<ReceiptAttachment | undefined>(undefined);
  const [validationError, setValidationError] = useState<string | null>(null);
  // Extra products on the same invoice: each becomes its own warranty card
  // with its own serial, linked to the same store/invoice, transferable alone.
  const [extraProducts, setExtraProducts] = useState<
    Array<{ product: string; brand: string; serialNumber: string; partNumber: string; price?: string; extracted?: boolean }>
  >([]);
  const draftRef = useRef<ExtractedWarrantyDraft | null>(null);
  const extraProductsRef = useRef(extraProducts);
  draftRef.current = draft;
  extraProductsRef.current = extraProducts;
  const [serialScanTarget, setSerialScanTarget] = useState<'main' | number | null>(null);
  const [cropImage, setCropImage] = useState<{
    dataUrl: string;
    receipt: ReceiptAttachment;
  } | null>(null);
  const [cropBusy, setCropBusy] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const paperGalleryRef = useRef<HTMLInputElement | null>(null);
  const paperCameraRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewRef = useRef<HTMLElement | null>(null);
  const productInputRef = useRef<HTMLInputElement | null>(null);
  const brandInputRef = useRef<HTMLInputElement | null>(null);
  const extraProductRefs = useRef<Array<HTMLInputElement | null>>([]);
  const extraBrandRefs = useRef<Array<HTMLInputElement | null>>([]);
  const monthsInputRef = useRef<HTMLInputElement | null>(null);
  const [ocrState, setOcrState] = useState<'idle' | 'preparing' | 'reading' | 'done' | 'empty' | 'failed'>('idle');
  const [ocrFilledCount, setOcrFilledCount] = useState(0);
  const mountedRef = useRef(true);
  const detectedLockRef = useRef(false);
  const startingCameraRef = useRef(false);

  const liveVerification = useMemo(() => {
    if (!draft) return null;
    return verifyZatcaInvoice(
      {
        sellerName: draft.store,
        vatNumber: draft.vatNumber,
        purchaseDate: draft.purchase,
        timestamp: draft.purchase,
        totalAmount: draft.price,
        vatAmount: draft.vatAmount,
        hasDigitalSignature: draft.zatcaSignaturePresent,
      },
      lang
    );
  }, [draft, lang]);

  const duplicateInvoiceMatch = useMemo(() => {
    if (!draft) return undefined;
    const match = findDuplicateInvoice(existingWarranties, {
      vatNumber: draft.vatNumber,
      store: draft.store,
      invoice: draft.invoice,
      purchase: draft.purchase,
    });
    // Same invoice with a different product/serial is another item on the
    // invoice, not a duplicate.
    return match && isSameInvoiceDuplicate(match, draft) ? match : undefined;
  }, [draft, existingWarranties]);

  const duplicateSerialMatch = useMemo(() => {
    if (!draft?.serialNumber) return undefined;
    return findDuplicateSerial(existingWarranties, draft.serialNumber);
  }, [draft?.serialNumber, existingWarranties]);

  // Exact duplicate guard: same VAT + QR date/time + total. It blocks
  // only when the main product is the same one (or still empty); typing
  // a different device from the same invoice still adds it to the
  // store folder instead of merging or duplicating the invoice.
  const exactDuplicateMatch = useMemo(() => {
    if (!draft || draft.source !== 'zatca_qr') return undefined;
    const match = findExactDuplicateInvoice(existingWarranties, {
      vatNumber: draft.vatNumber,
      purchase: draft.purchase,
      invoiceTime: draft.invoiceTime,
      price: draft.price,
    });
    if (!match) return undefined;
    return !draft.product.trim() || isSameInvoiceDuplicate(match, draft) ? match : undefined;
  }, [draft, existingWarranties]);

  const hasPreviousFromStore = useMemo(
    () => Boolean(draft && !exactDuplicateMatch && hasWarrantiesFromVat(existingWarranties, draft.vatNumber)),
    [draft, exactDuplicateMatch, existingWarranties]
  );

  // On-device OCR (free, no Blaze): runs automatically on the captured
  // invoice photo right after scanning/uploading, and again from the
  // manual button. Fills empty fields only, never replaces verified
  // ZATCA QR data or invents a value. The photo stays on the phone.
  const ocrRunForRef = useRef<string>('');
  const runOcr = useCallback(async (imageDataUrl?: string) => {
    const dataUrl = imageDataUrl || (receipt?.mimeType.startsWith('image/') ? receipt.dataUrl : '');
    if (!dataUrl) return;
    if (ocrRunForRef.current === dataUrl) return;
    ocrRunForRef.current = dataUrl;
    setOcrState('preparing');
    setOcrFilledCount(0);
    try {
      const { fields, items, textLength } = await runOnDeviceOcr(dataUrl, (stage) => {
        if (mountedRef.current) setOcrState(stage);
      });
      if (!mountedRef.current) return;
      let filled = 0;
      setDraft((prev) => {
        if (!prev) return prev;
        const next = { ...prev };
        const extracted = new Set(next.extractedFields ?? []);
        const fill = (key: 'store' | 'product' | 'brand' | 'serialNumber' | 'invoice' | 'months' | 'price' | 'vatAmount' | 'purchase', value?: string) => {
          if (!next[key] && value) {
            next[key] = value;
            extracted.add(key);
            if (key === 'months') next.monthsFromInvoice = true;
            filled += 1;
          }
        };
        fill('store', fields.store);
        // Product/brand from OCR are a suggestion the user confirms or
        // corrects — never locked, and never a footer/blacklist line.
        if (!next.product && fields.product && !isBlacklistedOcrLine(fields.product)) {
          next.product = fields.product;
          filled += 1;
        }
        if (!next.brand && fields.brand && !isBlacklistedOcrLine(fields.brand)) {
          next.brand = fields.brand;
          filled += 1;
        }
        fill('serialNumber', fields.serialNumber);
        fill('invoice', fields.invoice);
        fill('months', fields.months);
        fill('price', fields.totalAmount);
        fill('vatAmount', fields.vatAmount);
        fill('purchase', fields.date);
        if (!next.vatNumber && fields.vatNumber) {
          next.vatNumber = fields.vatNumber;
          extracted.add('vatNumber');
          filled += 1;
        }
        next.extractedFields = [...extracted];
        return next;
      });
      // No random extra products from OCR: footer/totals/payment lines
      // are blacklisted in the parser, and even clear device lines do
      // not auto-create extra cards. At most the first clear device
      // line fills the main product name for the user to confirm;
      // other devices are added manually or by scanning their serial
      // barcode with «+ إضافة منتج آخر لنفس الفاتورة».
      const cards = items;
      const currentDraft = draftRef.current;
      if (cards.length && currentDraft && currentDraft.source !== 'smart_qr') {
        const [first] = cards;
        setDraft((prev) => {
          if (!prev) return prev;
          const next = { ...prev };
          if (!next.product.trim() && !isBlacklistedOcrLine(first.product)) {
            next.product = first.product;
            filled += 1;
          }
          if (!next.brand.trim() && first.brand) next.brand = first.brand;
          return next;
        });
        if (cards.length > 1) {
          onNotify(
            lang === 'ar'
              ? `قرأنا ${cards.length} أسطر أجهزة محتملة — عبّينا أول منتج فقط حتى لا تتولد منتجات وهمية. أضف باقي الأجهزة يدوياً أو بمسح باركودها.`
              : `Read ${cards.length} possible device lines — filled only the first product so no phantom products are created. Add the rest manually or by scanning their barcodes.`
          );
        }
      }
      setOcrFilledCount(filled);
      setOcrState(filled > 0 || cards.length > 0 ? 'done' : 'empty');
      void textLength;
    } catch {
      if (mountedRef.current) setOcrState('failed');
    }
  }, [receipt, lang, onNotify]);

  const handleDecodedPayload = useCallback(
    (
      rawValue: string,
      capturedReceipt?: ReceiptAttachment,
      hint = '',
      detectedSerials: string[] = []
    ) => {
      void hint;
      if (!mountedRef.current) return;
      detectedLockRef.current = true;
      if (rawValue) {
        stopMediaStream(streamRef.current);
        streamRef.current = null;
        setCameraState('fallback');
        setTorchOn(false);
      }
      setScanningStatus('verifying');
      setDetectedTransfer(null);
      setDetectedIssuedClaim(null);

      // Check for merchant backup issued warranty QR code (`DHM-CLAIM:...`),
      // raw or inside the accept link (?c=DHM-CLAIM:...) like individuals.
      const issuedLinkCode = rawValue ? parseIssuedCodeFromUrl(rawValue.split('?')[1] || '') : null;
      if (issuedLinkCode) {
        setDraft(null);
        onClaimIssuedWarranty?.(issuedLinkCode);
        setScanningStatus('detected');
        return;
      }
      const issuedRaw = rawValue ? (parseIssuedClaimFromUrl(rawValue.split('?')[1] || '') || rawValue) : rawValue;
      const issuedClaimQr = issuedRaw ? decodeIssuedWarrantyBackupQR(issuedRaw) : null;
      if (issuedClaimQr) {
        setDraft(null);
        setDetectedIssuedClaim({ raw: issuedRaw, payload: issuedClaimQr });
        setScanningStatus('detected');
        return;
      }

      // Check for official warranty transfer QR code (`DHM-TR:...`)
      const transferQr = rawValue ? decodeTransferQRPayload(rawValue) : null;
      if (transferQr) {
        setDraft(null);
        setDetectedTransfer(transferQr);
        setScanningStatus('detected');
        return;
      }

      const smartQr = rawValue ? decodeSmartWarrantyQr(rawValue) : null;
      const zatca = !smartQr && rawValue ? decodeZatcaTLV(rawValue) : null;
      const nextDraft = smartQr
        ? buildDraftFromSmartQr(smartQr)
        : zatca
          ? buildDraftFromZatca(zatca, undefined, lang)
          : rawValue
            ? buildDraftFromBarcode(rawValue, undefined, lang)
            : buildEmptyInvoiceDraft(lang);

      if (capturedReceipt) {
        setReceipt(capturedReceipt);
      }

      {
        // Multi-barcode photo: invoice data above came from the QR only;
        // each linear serial barcode becomes its own product card on the
        // same invoice (first in the main card, the rest as extras).
        const serials = detectedSerials.filter(
          (s) => s.trim().toLowerCase() !== rawValue.trim().toLowerCase()
        );
        if (serials.length && !nextDraft.serialNumber.trim()) {
          nextDraft.serialNumber = serials[0];
          nextDraft.extractedFields = [...(nextDraft.extractedFields ?? []), 'serialNumber'];
        }
        const extraSerials = nextDraft.serialNumber.trim()
          ? serials.filter(
              (s) => s.trim().toLowerCase() !== nextDraft.serialNumber.trim().toLowerCase()
            )
          : serials;
        setDraft(nextDraft);
        setExtraProducts(
          extraSerials.map((serialNumber) => ({
            product: '',
            brand: '',
            serialNumber,
            partNumber: '',
            extracted: true,
          }))
        );
        if (serials.length > 1) {
          onNotify(
            lang === 'ar'
              ? `وجدنا ${serials.length} أرقام تسلسلية في الصورة — أنشأنا بطاقة منتج لكل رقم على نفس الفاتورة.`
              : `Found ${serials.length} serial numbers in the photo — one product card per serial on the same invoice.`
          );
        } else if (serials.length === 1 && capturedReceipt && !supportsMultiBarcode()) {
          onNotify(
            lang === 'ar'
              ? 'جهازك يقرأ باركوداً واحداً من الصورة — أضف باقي الأجهزة بزر «مسح باركود».'
              : 'Your device reads one barcode per photo — add the other devices with the scan button.'
          );
        }
        setScanningStatus('detected');
        setValidationError(null);

        if (nextDraft.verificationStatus === 'warning') {
          onLogSecurityAlert({
            kind: 'suspicious_invoice',
            store: nextDraft.store,
            invoice: nextDraft.invoice,
            vatNumber: nextDraft.vatNumber,
            message: t.verification.warning,
          });
        }

        const dupInv = findDuplicateInvoice(existingWarranties, {
          vatNumber: nextDraft.vatNumber,
          store: nextDraft.store,
          invoice: nextDraft.invoice,
          purchase: nextDraft.purchase,
        });
        if (dupInv) {
          onLogSecurityAlert({
            kind: 'duplicate_invoice',
            store: nextDraft.store,
            invoice: nextDraft.invoice,
            vatNumber: nextDraft.vatNumber,
            message: t.antiFraud.duplicateInvoiceAlert,
          });
        }

        // Read the invoice text automatically from the same photo so
        // product/brand/invoice-number/warranty fields fill themselves;
        // QR-verified values are never replaced. Manual button re-reads.
        setOcrState('idle');
        if (nextDraft.source !== 'smart_qr' && capturedReceipt?.mimeType.startsWith('image/')) {
          void runOcr(capturedReceipt.dataUrl);
        }
        window.setTimeout(() => {
          previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          // Land the user on the first field still needing their input.
          if (!nextDraft.product.trim()) productInputRef.current?.focus({ preventScroll: true });
          else if (!nextDraft.months.trim()) monthsInputRef.current?.focus({ preventScroll: true });
        }, 120);
      }
    },
    [existingWarranties, lang, onLogSecurityAlert, onNotify, runOcr, t.antiFraud.duplicateInvoiceAlert, t.verification.warning]
  );

  const startCamera = useCallback(async () => {
    if (startingCameraRef.current || streamRef.current) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      if (mountedRef.current) setCameraState('fallback');
      return;
    }

    startingCameraRef.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
      if (!mountedRef.current) {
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
    } catch (error) {
      if (!mountedRef.current) return;
      setCameraState('fallback');
      if ((error as { name?: string })?.name === 'NotAllowedError') {
        setCameraDenied(true);
        onNotify(
          lang === 'ar'
            ? 'تم رفض إذن الكاميرا. اسمح بالكاميرا من إعدادات المتصفح، أو أدخل كود الضمان يدوياً، أو ارفع صورة الفاتورة من الاستوديو.'
            : 'Camera permission was denied. Allow the camera in browser settings, enter the warranty code manually, or upload the invoice image.',
          'error'
        );
      }
    } finally {
      startingCameraRef.current = false;
    }
  }, [lang, onNotify]);

  useEffect(() => {
    mountedRef.current = true;
    void startCamera();
    return () => {
      mountedRef.current = false;
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    };
    // Camera starts once on mount; restarting is explicit via mode switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (cameraState !== 'live') return;

    const DetectorCtor = (
      globalThis as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
    ).BarcodeDetector;
    let detector: BarcodeDetectorInstance | null = null;
    try {
      detector = DetectorCtor
        ? new DetectorCtor({ formats: ['qr_code', 'ean_13', 'code_128', 'code_39', 'ean_8'] })
        : null;
    } catch {
      detector = null;
    }

    let cancelled = false;
    let timer: number | undefined;

    const schedule = () => {
      if (!cancelled) {
        // Native detection is hardware-accelerated; jsQR needs a slower cadence.
        timer = window.setTimeout(() => void tick(), detector ? 90 : 200);
      }
    };

    const tick = async () => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (
        detectedLockRef.current ||
        !video ||
        !canvas ||
        video.readyState < 2 ||
        !video.videoWidth ||
        !video.videoHeight
      ) {
        schedule();
        return;
      }

      try {
        if (detector) {
          // Detect straight from the video element: copying every frame to a
          // canvas first was the main per-tick cost on the phone.
          const results = await detector.detect(video);
          if (!cancelled && results.length > 0 && results[0].rawValue) {
            drawVideoFrame(video, canvas);
            const snapshotUrl = canvas.toDataURL('image/jpeg', 0.78);
            // Multi-barcode frame: QR carries the invoice, every linear
            // serial in the same frame becomes its own product card.
            // Re-scan the snapshot too, tiles catch serials the live
            // frame pass may have missed; fall back to the live hits.
            let selection = selectInvoiceAndSerials(results);
            try {
              const fromSnapshot = selectInvoiceAndSerials(
                await decodeAllBarcodesFromImage(snapshotUrl)
              );
              if (fromSnapshot.qrText || fromSnapshot.serials.length > selection.serials.length) {
                selection = {
                  qrText: fromSnapshot.qrText || selection.qrText,
                  serials: [...new Set([...selection.serials, ...fromSnapshot.serials])],
                };
              }
            } catch {
              // Live hits alone are enough.
            }
            if (cancelled || detectedLockRef.current) return;
            handleDecodedPayload(
              selection.qrText || results[0].rawValue,
              {
                name: `scan-${Date.now()}.jpg`,
                mimeType: 'image/jpeg',
                sizeBytes: Math.round((snapshotUrl.length * 3) / 4),
                dataUrl: snapshotUrl,
              },
              '',
              selection.serials
            );
            return;
          }
        } else {
          if (!drawVideoFrame(video, canvas)) {
            schedule();
            return;
          }
          const jsQR = await loadJsQR();
          if (cancelled || detectedLockRef.current) return;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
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
              return;
            }
          }
        }
      } catch {
        // Native detector failed on this device: fall back to jsQR for good.
        detector = null;
      }
      schedule();
    };

    void tick();

    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [cameraState, handleDecodedPayload]);

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) {
      onNotify(
        lang === 'ar'
          ? 'الفلاش غير مدعوم على هذا الجهاز أو الكاميرا غير متصلة.'
          : 'Torch is not supported on this device.',
        'error'
      );
      return;
    }
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      onNotify(lang === 'ar' ? 'تعذر تشغيل الفلاش.' : 'Could not toggle torch.', 'error');
    }
  };


  const handleCaptureNow = async () => {
    if (cameraState === 'live' && videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      // Full-invoice capture keeps more resolution so the small linear
      // serial barcodes stay readable next to the QR.
      if (video.videoWidth && video.videoHeight && drawVideoFrame(video, canvas, 1600)) {
        const snapshotUrl = canvas.toDataURL('image/jpeg', 0.85);
        const attachment: ReceiptAttachment = {
          name: `invoice-${Date.now()}.jpg`,
          mimeType: 'image/jpeg',
          sizeBytes: Math.round((snapshotUrl.length * 3) / 4),
          dataUrl: snapshotUrl,
        };
        const selection = selectInvoiceAndSerials(
          await decodeAllBarcodesFromImage(snapshotUrl)
        );
        if (selection.qrText || selection.serials.length) {
          handleDecodedPayload(selection.qrText, attachment, '', selection.serials);
        } else {
          // Nothing decoded: let the user crop the QR/barcode area.
          stopMediaStream(streamRef.current);
          streamRef.current = null;
          setCameraState('fallback');
          setReceipt(attachment);
          setCropImage({ dataUrl: snapshotUrl, receipt: attachment });
        }
        return;
      }
    }
    handleDecodedPayload('', receipt);
  };

  const handleUploadFromStudio = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const kind = await validateReceiptFile(file);
    const isImage = kind === 'image';
    if (!kind) {
      onNotify(
        lang === 'ar'
          ? 'يرجى اختيار صورة فاتورة (JPG/PNG) أو ملف PDF.'
          : 'Please select an invoice image (JPG/PNG) or PDF.',
        'error'
      );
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
      // Decode from the original file at full resolution: the stored
      // receipt is compressed, and small serial barcodes blur in it.
      const selection = isImage
        ? selectInvoiceAndSerials(
            await decodeAllBarcodesFromImage(await readFileAsDataUrl(file))
          )
        : { qrText: '', serials: [] as string[] };
      if (isImage && !selection.qrText && !selection.serials.length) {
        // No QR/barcode found automatically: manual crop before giving up.
        setReceipt(attachment);
        setCropImage({ dataUrl, receipt: attachment });
        return;
      }
      handleDecodedPayload(selection.qrText, attachment, file.name, selection.serials);
    } catch {
      onNotify(lang === 'ar' ? 'تعذرت قراءة الملف المختار.' : 'Failed to read selected file.', 'error');
    }
  };

  // Attach the paper invoice photo in the preview without touching the
  // QR-extracted draft: the photo is the official reference kept with the
  // warranty record (on this device until Blaze), fields stay editable.
  const handleAttachPaperInvoice = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const kind = await validateReceiptFile(file);
    if (!kind) {
      onNotify(
        lang === 'ar'
          ? 'يرجى اختيار صورة فاتورة ورقية (JPG/PNG) أو ملف PDF.'
          : 'Please select a paper invoice image (JPG/PNG) or PDF.',
        'error'
      );
      return;
    }
    try {
      const isImage = kind === 'image';
      const dataUrl = isImage ? await compressImageFile(file) : await readFileAsDataUrl(file);
      setReceipt({
        name: file.name,
        mimeType: isImage ? 'image/jpeg' : 'application/pdf',
        sizeBytes: file.size,
        dataUrl,
      });
      ocrRunForRef.current = '';
      onNotify(
        lang === 'ar'
          ? 'تم إرفاق صورة الفاتورة الورقية — ستُحفظ مع الضمان على هذا الجهاز.'
          : 'Paper invoice photo attached — it will be saved with the warranty on this device.'
      );
      // Direct flow: photographing the full invoice after a QR scan
      // reads its device lines immediately, one card per device.
      if (isImage) void runOcr(dataUrl);
    } catch {
      onNotify(lang === 'ar' ? 'تعذرت قراءة الصورة المختارة.' : 'Failed to read selected image.', 'error');
    }
  };

  const handleCropConfirm = async (crop: CropRegion) => {
    if (!cropImage || cropBusy) return;
    setCropBusy(true);
    try {
      const selection = selectInvoiceAndSerials(
        await decodeAllBarcodesFromImage(cropImage.dataUrl, crop)
      );
      const attachment = cropImage.receipt;
      setCropImage(null);
      if (selection.qrText || selection.serials.length) {
        handleDecodedPayload(selection.qrText, attachment, '', selection.serials);
      } else {
        onNotify(
          lang === 'ar'
            ? 'لم نجد رمزاً صالحاً في المنطقة المحددة — عبّئ البيانات يدوياً.'
            : 'No valid code found in the selected area — fill in the details manually.',
          'error'
        );
        handleDecodedPayload('', attachment);
      }
    } finally {
      setCropBusy(false);
    }
  };

  const handleCropManual = () => {
    if (!cropImage) return;
    const attachment = cropImage.receipt;
    setCropImage(null);
    handleDecodedPayload('', attachment);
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
    setScanningStatus('idle');
    setDetectedTransfer(null);
    setDetectedIssuedClaim(null);
    // Camera stops after a successful decode; switching mode scans again.
    if (!streamRef.current) {
      setCameraState('initializing');
      void startCamera();
    }
  };

  const handleConfirm = () => {
    if (!draft) return;
    // Every non-extracted field is optional: empty fields never block
    // saving and never raise an error; organized defaults apply instead.
    const allSerials = [draft.serialNumber, ...extraProducts.map((x) => x.serialNumber)]
      .map((v) => v.trim().toLowerCase())
      .filter(Boolean);
    const serialDup =
      duplicateSerialMatch ||
      extraProducts.some((x) => x.serialNumber.trim() && findDuplicateSerial(existingWarranties, x.serialNumber)) ||
      new Set(allSerials).size !== allSerials.length;
    if (serialDup) {
      setValidationError(t.antiFraud.duplicateSerialAlert);
      onLogSecurityAlert({
        kind: 'duplicate_serial',
        store: draft.store,
        invoice: draft.invoice,
        serialNumber: draft.serialNumber,
        message: t.antiFraud.duplicateSerialAlert,
      });
      return;
    }
    if (exactDuplicateMatch) {
      setValidationError(lang === 'ar' ? 'هذه الفاتورة محفوظة مسبقاً' : 'This invoice is already saved');
      return;
    }
    if (duplicateInvoiceMatch) {
      setValidationError(t.antiFraud.duplicateInvoiceAlert);
      onLogSecurityAlert({
        kind: 'duplicate_invoice',
        store: draft.store,
        invoice: draft.invoice,
        vatNumber: draft.vatNumber,
        message: t.antiFraud.duplicateInvoiceAlert,
      });
      return;
    }

    const finalVerification = liveVerification ?? verifyZatcaInvoice({
      sellerName: draft.store,
      vatNumber: draft.vatNumber,
      purchaseDate: draft.purchase,
      timestamp: draft.purchase,
      totalAmount: draft.price,
      vatAmount: draft.vatAmount,
      hasDigitalSignature: draft.zatcaSignaturePresent,
    }, lang);

    const buildFinalDraft = (
      base: ExtractedWarrantyDraft
    ): ExtractedWarrantyDraft => {
      const { fields, usedDefault } = applyOptionalDefaults(base, lang === 'ar' ? 'ar' : 'en');
      const isQr = base.source === 'zatca_qr';
      // Anti-tamper: QR core always restored from the decoded payload,
      // and duration is automatic — from the printed invoice when OCR
      // found it, otherwise the declared 12-month default. The customer
      // never chooses it in the QR path.
      const months = isQr
        ? base.monthsFromInvoice && Number(base.months) >= 1
          ? base.months
          : '12'
        : fields.warrantyDays && fields.warrantyDays > 0
          ? fields.months
          : Number.isInteger(Number(fields.months)) && Number(fields.months) >= 1
            ? fields.months
            : '12';
      const qr = isQr ? draft.zatcaData : undefined;
      return {
        ...fields,
        ...(qr
          ? {
              store: qr.sellerName || fields.store,
              vatNumber: qr.vatNumber || fields.vatNumber,
              purchase: qr.purchaseDate || fields.purchase,
              invoiceTime: qr.invoiceTime || fields.invoiceTime,
              price: base === draft ? formatAmountEn(qr.totalAmount) || fields.price : fields.price,
              vatAmount: base === draft ? formatAmountEn(qr.vatAmount) || fields.vatAmount : fields.vatAmount,
              warrantyDays: undefined,
            }
          : {}),
        store: (qr?.sellerName || fields.store).trim() || (lang === 'ar' ? UNSPECIFIED_AR : UNSPECIFIED_EN),
        months,
        // Defaults are not extracted data: never present them as verified
        // or locked; the record stays editable until completed later.
        verifiedStore:
          !usedDefault && base.source === 'zatca_qr' && finalVerification.status === 'verified',
        verificationStatus: usedDefault ? undefined : finalVerification.status,
        verificationIssues: usedDefault ? undefined : finalVerification.issues,
      };
    };

    stopMediaStream(streamRef.current);
    streamRef.current = null;
    onConfirmSave({
      draft: buildFinalDraft(draft),
      extraDrafts: extraProducts.map((x) =>
        buildFinalDraft({
          ...draft,
          product: x.product,
          brand: x.brand,
          serialNumber: x.serialNumber,
          partNumber: x.partNumber,
          price: x.price || '',
          vatAmount: '',
        })
      ),
      returnReminderEnabled,
      receipt,
    });
  };

  const isQrDraft = draft?.source === 'zatca_qr';
  const QR_CORE_FIELDS = ['store', 'vatNumber', 'price', 'vatAmount', 'purchase'];
  const fieldLocked = (f: string) =>
    Boolean(isQrDraft && (QR_CORE_FIELDS.includes(f) || draft?.extractedFields?.includes(f)));
  const lockNote = lang === 'ar' ? 'مقفل من الفاتورة' : 'Locked from invoice';
  const lockedCls = 'bg-[#eef4f0] text-[#3f5c4d] cursor-not-allowed';

  return (
    <div className="mx-auto max-w-[840px] space-y-5">
      {/* Intro Header Card */}
      <section className="glass-card p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex items-start gap-3.5">
            <span className="icon-3d grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#2d8f56] to-[#0f4c2c] text-[#f0cb6c]">
              <ScanLine className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-[18px] font-bold text-[#0f4c2c] sm:text-[20px]">
                {t.scanner.title}
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-[#3f5c4d]">
                {t.scanner.subtitle}
              </p>
            </div>
          </div>
        </div>

      </section>

      {/* Camera / Fallback Viewport */}
      <section className="overflow-hidden rounded-2xl border border-[#dcebe2] bg-white p-4 shadow-xs sm:p-5">
        <div className="relative aspect-[4/3] max-h-[360px] w-full overflow-hidden rounded-2xl bg-[#0b291a] sm:aspect-[16/9]">
          <canvas ref={canvasRef} className="hidden" />
          <video
            ref={videoRef}
            playsInline
            muted
            className={`h-full w-full object-cover ${cameraState === 'live' ? 'block' : 'hidden'}`}
          />

          {cameraState !== 'live' && (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#0d3521] via-[#0b2a1b] to-[#082015] px-6 text-center text-white">
              {cameraState === 'initializing' ? (
                <>
                  <Loader2 className="mb-3 h-8 w-8 animate-spin text-[#5ee09e]" />
                  <p className="text-[14px] font-semibold">
                    {lang === 'ar' ? 'جاري تشغيل الكاميرا...' : 'Starting camera...'}
                  </p>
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
                      ? lang === 'ar'
                        ? 'تم إرفاق الفاتورة بنجاح'
                        : 'Invoice image attached'
                      : cameraDenied
                        ? lang === 'ar'
                          ? 'تم رفض إذن الكاميرا — اسمح بها من إعدادات المتصفح أو أدخل الكود يدوياً'
                          : 'Camera permission denied — allow it in browser settings or enter the code manually'
                        : t.scanner.cameraUnavailable}
                  </p>
                  {cameraDenied && onOpenManualCode && (
                    <button
                      type="button"
                      onClick={onOpenManualCode}
                      className="pointer-events-auto relative z-20 mt-4 min-h-[48px] rounded-xl bg-[#1b6b3e] px-5 text-[13.5px] font-extrabold text-white shadow-lg hover:bg-[#155a34]"
                    >
                      {lang === 'ar' ? 'إدخال كود الضمان يدوياً' : 'Enter warranty code manually'}
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {/* Corners + laser */}
          <div className="pointer-events-none absolute inset-6 z-10 sm:inset-10">
            <span className="absolute top-0 right-0 h-8 w-8 rounded-tr-xl border-t-4 border-r-4 border-[#d4a63a]" />
            <span className="absolute top-0 left-0 h-8 w-8 rounded-tl-xl border-t-4 border-l-4 border-[#d4a63a]" />
            <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-xl border-b-4 border-r-4 border-[#d4a63a]" />
            <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-xl border-b-4 border-l-4 border-[#d4a63a]" />
            <div className="absolute inset-x-2 inset-y-2 overflow-hidden">
              <div className="animate-scan-laser h-0.5 w-full bg-gradient-to-l from-transparent via-[#34d399] to-transparent shadow-[0_0_8px_1px_rgba(25,135,84,0.7)]" />
            </div>
          </div>

          {(scanningStatus === 'verifying' || scanningStatus === 'detected') && (
            <div className="absolute inset-x-4 bottom-3.5 z-20 mx-auto flex max-w-md items-center justify-center gap-2 rounded-xl bg-[#09291a]/88 px-3.5 py-2 text-center text-[12px] font-semibold text-white ">
              {scanningStatus === 'verifying' ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#4ade80]" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4ade80]" />
              )}
              <span>
                {scanningStatus === 'verifying'
                  ? t.scanner.processing
                  : draft?.source === 'smart_qr'
                    ? lang === 'ar' ? 'ضمان كامل من التاجر — اضغط حفظ الضمان' : 'Full merchant warranty — press Save'
                    : draft && draft.source !== 'zatca_qr'
                    ? lang === 'ar'
                      ? 'لم نجد رمز ZATCA صالحاً — عبّئ البيانات يدوياً'
                      : 'No valid ZATCA QR found — fill in the details manually'
                    : lang === 'ar'
                      ? 'تمت قراءة رمز ZATCA — راجع التفاصيل بالأسفل'
                      : 'ZATCA QR decoded — review details below'}
              </span>
            </div>
          )}
        </div>

        {/* Camera Controls */}
        <div className="mt-5 flex items-center justify-center gap-3 min-[431px]:gap-6 sm:gap-10">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleUploadFromStudio}
            className="hidden"
            aria-label={t.scanner.uploadImage}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[48px] min-w-0 flex-1 flex-col max-w-[110px] items-center justify-center gap-1 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2 text-[12px] font-semibold text-[#0f4c2c] transition-colors hover:bg-[#e8f5ee]"
          >
            <ImagePlus className="h-5 w-5 text-[#1b6b3e]" />
            <span>{lang === 'ar' ? 'من الاستوديو' : 'Upload'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCaptureNow()}
            aria-label={t.scanner.startCamera}
            className="grid h-[64px] w-[64px] shrink-0 min-[431px]:h-[72px] min-[431px]:w-[72px] place-items-center rounded-full border-4 border-[#e8f5ee] bg-[#1b6b3e] text-white shadow-lg transition-transform hover:bg-[#155a34] active:scale-95"
          >
            <ScanLine className="h-8 w-8" />
          </button>

          <button
            type="button"
            onClick={() => void handleToggleTorch()}
            aria-pressed={torchOn}
            className={`flex min-h-[48px] min-w-0 flex-1 flex-col max-w-[110px] items-center justify-center gap-1 rounded-xl border px-3 py-2 text-[12px] font-semibold transition-colors ${
              torchOn
                ? 'border-[#1b6b3e] bg-[#e8f5ee] text-[#0f4c2c]'
                : 'border-[#dcebe2] bg-[#f7fbf8] text-[#3f5c4d] hover:bg-[#e8f5ee]'
            }`}
          >
            {torchOn ? (
              <Flashlight className="h-5 w-5 text-[#1b6b3e]" />
            ) : (
              <FlashlightOff className="h-5 w-5 text-[#5d786a]" />
            )}
            <span>{lang === 'ar' ? (torchOn ? 'إيقاف الفلاش' : 'الفلاش') : 'Flash'}</span>
          </button>
        </div>

        <div
          role="tablist"
          className="mx-auto mt-5 flex max-w-md flex-wrap gap-1.5 rounded-xl bg-[#e8f5ee] p-1.5"
        >
          {(
            [
              { id: 'barcode', label: lang === 'ar' ? 'مسح باركود' : 'QR / Barcode' },
              { id: 'invoice', label: lang === 'ar' ? 'تصوير الفاتورة' : 'Photo Invoice' },
              { id: 'manual', label: lang === 'ar' ? 'إدخال يدوي' : 'Manual Entry' },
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
                className={`min-h-[44px] flex-1 basis-[30%] whitespace-nowrap rounded-lg px-1.5 text-[11.5px] font-semibold transition-colors min-[400px]:text-[12.5px] ${
                  active
                    ? 'bg-white text-[#0f4c2c] shadow-xs'
                    : 'text-[#3f5c4d] hover:text-[#0f4c2c]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Issued Backup Warranty Pickup QR Detected Card */}
      {detectedIssuedClaim && (
        <section className="animate-modal-in rounded-2xl border-2 border-[#1b6b3e] bg-[#edf8f1] p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#0f4c2c] text-white">
                <BadgeCheck className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-[16px] font-extrabold text-[#0f4c2c]">
                  {lang === 'ar'
                    ? 'تم رصد ضمان رقمي صادر من المتجر'
                    : 'Store-Issued Digital Warranty Detected'}
                </h3>
                <p className="mt-1 text-[12.5px] text-[#3f5c4d]">
                  {detectedIssuedClaim.payload.product} · {detectedIssuedClaim.payload.store}
                </p>
                <p className="mt-1.5 font-mono text-[12.5px] font-bold text-[#0f4c2c]" dir="ltr">
                  {detectedIssuedClaim.payload.claimCode} · {detectedIssuedClaim.payload.invoice}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onClaimIssuedWarranty?.(detectedIssuedClaim.raw)}
              className="rounded-xl bg-[#1b6b3e] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#155a34]"
            >
              {lang === 'ar' ? 'مراجعة الفاتورة والقبول أو الرفض' : 'Review Invoice: Accept or Reject'}
            </button>
          </div>
        </section>
      )}

      {/* Transfer QR Detected Card */}
      {detectedTransfer && (
        <section className="animate-modal-in rounded-2xl border-2 border-[#1b6b3e] bg-[#edf8f1] p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#0f4c2c] text-white">
                <ArrowLeftRight className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-[16px] font-extrabold text-[#0f4c2c]">
                  {t.scanner.transferDetectedTitle}
                </h3>
                <p className="mt-1 text-[12.5px] text-[#3f5c4d]">
                  {t.scanner.transferDetectedDesc}
                </p>
                <p className="mt-2 font-mono text-[13px] font-bold text-[#0f4c2c]" dir="ltr">
                  {detectedTransfer.code}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onClaimTransfer(detectedTransfer.code)}
              className="rounded-xl bg-[#1b6b3e] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#155a34]"
            >
              {t.scanner.claimTransferNow}
            </button>
          </div>
        </section>
      )}

      {cropImage && (
        <CropRegionEditor
          imageUrl={cropImage.dataUrl}
          lang={lang}
          busy={cropBusy}
          onConfirm={(crop) => void handleCropConfirm(crop)}
          onManual={handleCropManual}
          onCancel={() => setCropImage(null)}
        />
      )}

      {/* Extracted Draft + ZATCA TLV Breakdown + Fraud Alerts */}
      {draft && liveVerification && (
        <section
          ref={previewRef}
          className={`animate-modal-in rounded-2xl border-2 bg-white p-5 shadow-sm sm:p-6 ${
            (draft.source === 'smart_qr' || (draft.source === 'zatca_qr' && liveVerification.status === 'verified')) ? 'border-[#1b6b3e]/50' : 'border-[#e88b32]'
          }`}
        >
          {/* Prominent Verification Badge */}
          <div
            className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
              (draft.source === 'smart_qr' || (draft.source === 'zatca_qr' && liveVerification.status === 'verified'))
                ? 'border-[#b7dcc6] bg-[#e8f5ee] text-[#0f4c2c]'
                : 'border-[#f5c2c7] bg-[#fff4e6] text-[#a5560e]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {draft.source === 'smart_qr' || (draft.source === 'zatca_qr' && liveVerification.status === 'verified') ? (
                <ShieldCheck className="h-6 w-6 shrink-0 text-[#1b6b3e]" />
              ) : (
                <ShieldAlert className="h-6 w-6 shrink-0 text-[#c84b4b]" />
              )}
              <div>
                <p className="text-[14px] font-extrabold">
                  {draft.source === 'smart_qr'
                    ? (lang === 'ar' ? 'ضمان كامل من التاجر' : 'Full merchant warranty')
                    : draft.source === 'zatca_qr' && liveVerification.status === 'verified'
                      ? t.verification.verified
                    : draft.source === 'barcode'
                      ? lang === 'ar'
                        ? 'باركود منتج فقط — عبّئ بيانات الفاتورة يدوياً'
                        : 'Product barcode only — fill in the invoice details manually'
                      : draft.source === 'manual'
                        ? lang === 'ar'
                          ? 'لم نجد رمز ZATCA صالحاً — عبّئ البيانات يدوياً'
                          : 'No valid ZATCA QR found — fill in the details manually'
                        : t.verification.warning}
                </p>
                {draft.source !== 'smart_qr' && (draft.verificationIssues?.length || liveVerification.issues.length > 0) && (
                  <p className="mt-0.5 text-[11.5px] font-medium text-[#7c2d2d]">
                    {(draft.source === 'zatca_qr'
                      ? liveVerification.issues
                      : (draft.verificationIssues ?? liveVerification.issues)
                    ).join(' · ')}
                  </p>
                )}
              </div>
            </div>

            {draft.source !== 'smart_qr' && liveVerification.status === 'warning' && (
              <button
                type="button"
                onClick={() =>
                  onOpenMinistryReport({
                    store: draft.store,
                    product: draft.product,
                    vatNumber: draft.vatNumber,
                    invoice: draft.invoice,
                    serialNumber: draft.serialNumber,
                    purchaseDate: draft.purchase,
                    violationType: 'suspicious_invoice',
                    details: liveVerification.issues.join(' - '),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#c84b4b] px-3.5 py-2 text-[12px] font-bold text-white transition hover:bg-[#a93b3b]"
              >
                <ShieldAlert className="h-4 w-4" />
                <span>{t.ministry.button}</span>
              </button>
            )}
          </div>

          {exactDuplicateMatch && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f5c2c7] bg-[#fceeee] p-3.5 text-[#c84b4b]">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="text-[13px] font-extrabold">{lang === 'ar' ? 'هذه الفاتورة محفوظة مسبقاً' : 'This invoice is already saved'}</p>
                  <p className="text-[11.5px] text-[#7c2d2d]">
                    {exactDuplicateMatch.store} — {exactDuplicateMatch.product}
                    {exactDuplicateMatch.invoice ? ` (${exactDuplicateMatch.invoice})` : ''}
                  </p>
                </div>
              </div>
              {onOpenExistingWarranty && (
                <button
                  type="button"
                  onClick={() => onOpenExistingWarranty(exactDuplicateMatch)}
                  className="min-h-[40px] rounded-lg bg-[#0f4c2c] px-3.5 text-[12px] font-extrabold text-white hover:bg-[#0b3e26]"
                >
                  {lang === 'ar' ? 'فتح الفاتورة المحفوظة' : 'Open saved invoice'}
                </button>
              )}
            </div>
          )}

          {hasPreviousFromStore && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#b7dcc6] bg-[#eef7f1] p-3.5 text-[#0f4c2c]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1b6b3e]" />
              <p className="text-[12.5px] font-bold leading-relaxed">
                {lang === 'ar'
                  ? 'لديك ضمانات سابقة من هذا المتجر، ستُضاف هذه الفاتورة تلقائياً داخل ملف المتجر'
                  : 'You already have warranties from this store; this invoice will be added to the store folder automatically'}
              </p>
            </div>
          )}

          {/* Duplicate Invoice Alert */}
          {duplicateInvoiceMatch && !exactDuplicateMatch && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f5c2c7] bg-[#fceeee] p-3.5 text-[#c84b4b]">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="text-[13px] font-extrabold">{t.antiFraud.duplicateInvoiceAlert}</p>
                  <p className="text-[11.5px] text-[#7c2d2d]">
                    {t.antiFraud.duplicateInvoiceDesc} {duplicateInvoiceMatch.product} ({duplicateInvoiceMatch.invoice})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenMinistryReport({
                    store: draft.store,
                    product: draft.product,
                    vatNumber: draft.vatNumber,
                    invoice: draft.invoice,
                    violationType: 'duplicate_invoice',
                  })
                }
                className="rounded-lg bg-[#c84b4b] px-3 py-1.5 text-[11.5px] font-bold text-white"
              >
                {t.ministry.button}
              </button>
            </div>
          )}

          {/* Duplicate Serial Number Lock Alert */}
          {duplicateSerialMatch && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#f5c2c7] bg-[#fceeee] p-3.5 text-[#c84b4b]">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="text-[13px] font-extrabold">{t.antiFraud.duplicateSerialAlert}</p>
                <p className="text-[11.5px] text-[#7c2d2d]">
                  {t.antiFraud.duplicateSerialDesc} {duplicateSerialMatch.product} ({duplicateSerialMatch.serialNumber})
                </p>
              </div>
            </div>
          )}


          {/* On-device OCR: free, photo stays on the phone. */}
          {draft.source !== 'zatca_qr' && receipt?.mimeType.startsWith('image/') && (
            <button
              type="button"
              onClick={() => setCropImage({ dataUrl: receipt.dataUrl, receipt })}
              className="mb-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#1b6b3e]/40 bg-[#e8f5ee] px-4 text-[13px] font-bold text-[#0f4c2c] transition-colors hover:bg-[#d8efe1]"
            >
              <ScanLine className="h-4 w-4" />
              <span>{lang === 'ar' ? 'قصّ منطقة الرمز وإعادة المحاولة' : 'Crop the code area & retry'}</span>
            </button>
          )}
          {draft.source === 'zatca_qr' && !receipt?.mimeType.startsWith('image/') && (
            <div className="mb-3 rounded-xl border border-[#b7dcc6] bg-[#f7fbf8] p-3.5">
              <p className="text-[12.5px] font-bold leading-relaxed text-[#0f4c2c]">
                {lang === 'ar'
                  ? 'باركود الفاتورة يعطينا بيانات المتجر والإجمالي فقط، والأجهزة مكتوبة في الفاتورة نفسها.'
                  : 'The invoice QR gives store and total only; the devices are printed on the invoice itself.'}
              </p>
              <button
                type="button"
                onClick={() => paperCameraRef.current?.click()}
                className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f4c2c] px-4 text-[14px] font-extrabold text-white transition-colors hover:bg-[#155a34]"
              >
                <Camera className="h-5 w-5" />
                <span>{lang === 'ar' ? 'صوّر الفاتورة كاملة لإضافة الأجهزة تلقائياً' : 'Photograph the full invoice to add devices automatically'}</span>
              </button>
              <button
                type="button"
                onClick={() => paperGalleryRef.current?.click()}
                className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#1b6b3e]/40 bg-white px-4 text-[13px] font-bold text-[#0f4c2c] transition-colors hover:bg-[#e8f5ee]"
              >
                <ImagePlus className="h-4 w-4" />
                <span>{lang === 'ar' ? 'أو ارفع صورة الفاتورة من الاستوديو' : 'Or upload the invoice photo'}</span>
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => { ocrRunForRef.current = ''; void runOcr(); }}
            disabled={!receipt?.mimeType.startsWith('image/') || ocrState === 'preparing' || ocrState === 'reading'}
            className="mb-1.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#1b6b3e]/40 bg-[#e8f5ee] px-4 text-[13px] font-bold text-[#0f4c2c] transition-colors hover:bg-[#d8efe1] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {ocrState === 'preparing' || ocrState === 'reading' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            <span>{lang === 'ar' ? 'قراءة نص الفاتورة من الصورة' : 'Read invoice text from photo'}</span>
          </button>
          <p className="mb-4 text-center text-[11.5px] leading-relaxed text-[#5d786a]" aria-live="polite">
            {ocrState === 'preparing'
              ? lang === 'ar'
                ? 'جارٍ تجهيز القراءة… أول مرة فقط ينزّل ملف اللغة، وبعدها يبقى محفوظاً في جوالك.'
                : 'Preparing reader… first time only downloads the language file, then it stays on your phone.'
              : ocrState === 'reading'
                ? lang === 'ar'
                  ? 'جارٍ قراءة نص الفاتورة…'
                  : 'Reading invoice text…'
                : ocrState === 'done'
                  ? lang === 'ar'
                    ? `تمت القراءة وتعبئة ${ocrFilledCount} من الحقول الفارغة — راجعها قبل الحفظ.`
                    : `Done — filled ${ocrFilledCount} empty field(s); review before saving.`
                  : ocrState === 'empty'
                    ? lang === 'ar'
                      ? 'قرأنا الصورة لكن ما وجدنا بيانات واضحة — عبّئ الحقول يدوياً أو صوّر الفاتورة أوضح.'
                      : 'We read the photo but found no clear data — fill fields manually or retake a clearer photo.'
                    : ocrState === 'failed'
                      ? lang === 'ar'
                        ? 'تعذّرت القراءة — تأكد من الاتصال أول مرة، أو عبّئ الحقول يدوياً.'
                        : 'Reading failed — check your connection on first use, or fill fields manually.'
                      : !receipt?.mimeType.startsWith('image/')
                        ? lang === 'ar'
                          ? 'صوّر الفاتورة أو ارفع صورتها أولاً، ثم اضغط القراءة. الصورة تبقى في جوالك.'
                          : 'Photograph or upload the invoice first, then press read. The photo stays on your phone.'
                        : lang === 'ar'
                          ? 'القراءة تصير داخل جوالك مجاناً، والصورة ما تطلع منه.'
                          : 'Reading happens on your phone for free; the photo never leaves it.'}
          </p>
          {/* Full ZATCA TLV Breakdown Panel */}
          {draft.zatcaData && (
            <div className="mb-5 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-[12.5px] font-extrabold text-[#0f4c2c]">
                  {t.verification.tlvTitle}
                </h4>
                <span className="font-mono text-[10.5px] font-bold text-[#5d786a]">
                  {t.verification.decodedTags}: [{draft.zatcaData.decodedTags.join(', ')}]
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-2.5 text-[11.5px] sm:grid-cols-3">
                <div className="rounded-lg bg-white p-2.5 border border-[#e3efe8]">
                  <dt className="text-[#5d786a]">{t.verification.sellerName}</dt>
                  <dd className="mt-0.5 font-bold text-[#0f2e20]">
                    {draft.zatcaData.sellerName || t.verification.notProvided}
                  </dd>
                </div>
                <div className="rounded-lg bg-white p-2.5 border border-[#e3efe8]">
                  <dt className="text-[#5d786a]">{t.verification.vatNumber}</dt>
                  <dd className="mt-0.5 font-mono font-bold text-[#0f2e20]" dir="ltr">
                    {draft.zatcaData.vatNumber || t.verification.notProvided}
                  </dd>
                </div>
                <div className="rounded-lg bg-white p-2.5 border border-[#e3efe8]">
                  <dt className="text-[#5d786a]">{t.verification.dateTime}</dt>
                  <dd className="mt-0.5 font-mono font-bold text-[#0f2e20]" dir="ltr">
                    {draft.zatcaData.purchaseDate || t.verification.notProvided}{' '}
                    {draft.zatcaData.invoiceTime || ''}
                  </dd>
                </div>
                <div className="rounded-lg bg-white p-2.5 border border-[#e3efe8]">
                  <dt className="text-[#5d786a]">{t.verification.totalAmount}</dt>
                  <dd className="mt-0.5 font-mono font-bold text-[#0f2e20]">
                    {formatAmountEn(draft.zatcaData.totalAmount) || t.verification.notProvided}
                  </dd>
                </div>
                <div className="rounded-lg bg-white p-2.5 border border-[#e3efe8]">
                  <dt className="text-[#5d786a]">{t.verification.vatAmount}</dt>
                  <dd className="mt-0.5 font-mono font-bold text-[#0f2e20]">
                    {formatAmountEn(draft.zatcaData.vatAmount) || t.verification.notProvided}
                  </dd>
                </div>
                <div className="rounded-lg bg-white p-2.5 border border-[#e3efe8]">
                  <dt className="text-[#5d786a]">{t.verification.digitalSignature}</dt>
                  <dd
                    className={`mt-0.5 font-bold ${
                      draft.zatcaData.hasDigitalSignature ? 'text-[#1b6b3e]' : 'text-[#a5560e]'
                    }`}
                  >
                    {draft.zatcaData.hasDigitalSignature
                      ? t.verification.signaturePresent
                      : t.verification.signatureMissing}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {/* Paper invoice photo: official reference kept with the record */}
          <div className="mb-5 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] p-4">
            <input ref={paperGalleryRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => void handleAttachPaperInvoice(e)} />
            <input ref={paperCameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void handleAttachPaperInvoice(e)} />
            <button
              type="button"
              onClick={() => paperGalleryRef.current?.click()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f4c2c] px-4 text-[14px] font-bold text-white transition-colors hover:bg-[#155a34]"
            >
              <ImagePlus className="h-5 w-5" />
              <span>{lang === 'ar' ? 'إرفاق صورة الفاتورة الورقية' : 'Attach paper invoice photo'}</span>
            </button>
            <button
              type="button"
              onClick={() => paperCameraRef.current?.click()}
              className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#1b6b3e]/40 bg-white px-4 text-[13px] font-bold text-[#0f4c2c] transition-colors hover:bg-[#e8f5ee]"
            >
              <Camera className="h-4 w-4" />
              <span>{lang === 'ar' ? 'تصويرها بالكاميرا الآن' : 'Photograph it now'}</span>
            </button>
            <p className="mt-2 text-center text-[11.5px] leading-relaxed text-[#5d786a]">
              {receipt
                ? lang === 'ar'
                  ? 'الصورة مرفقة وتظهر أسفل المعاينة، وستُحفظ كاملة مع سجل الضمان على هذا الجهاز.'
                  : 'Photo attached below; it will be saved in full with the warranty on this device.'
                : lang === 'ar'
                  ? 'من المعرض أو الكاميرا، لتكون مرجعاً رسمياً داخل بطاقة الضمان. الصورة تبقى على هذا الجهاز.'
                  : 'From gallery or camera, as the official reference in the warranty card. The photo stays on this device.'}
            </p>
          </div>

          {/* Editable Draft Fields */}
          <div className="mb-4 flex items-center justify-between border-b border-[#dcebe2] pb-3">
            <h3 className="text-[16px] font-bold text-[#0f4c2c]">{t.scanner.draftTitle}</h3>
            {draft.source === 'zatca_qr' && liveVerification.status === 'verified' && (
              <span className="inline-flex items-center gap-1 text-[12px] font-bold text-[#1b6b3e]">
                <BadgeCheck className="h-4 w-4" />
                <span>{t.warranties.verifiedStoreBadge}</span>
              </span>
            )}
          </div>

          {isQrDraft && (
            <p className="mb-4 rounded-xl border border-[#b7dcc6] bg-[#e8f5ee] px-4 py-2.5 text-[12.5px] font-bold leading-relaxed text-[#0f4c2c]">
              {lang === 'ar'
                ? 'بيانات الفاتورة المستخرجة من الباركود مقفلة ولا يمكن تعديلها — المتجر والرقم الضريبي والتاريخ والسعر وقيمة الضريبة ومدة الضمان. يمكنك فقط إضافة الحقول الفارغة الاختيارية.'
                : 'Invoice data extracted from the barcode is locked — store, VAT number, date, price, VAT amount and warranty duration. You can only add empty optional fields.'}
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">
                {t.scanner.storeField}
              </label>
              <input
                type="text"
                value={draft.store}
                readOnly={fieldLocked('store')}
                placeholder={lang === 'ar' ? 'عبّئه يدوياً' : 'Fill in manually'}
                onChange={(e) => setDraft({ ...draft, store: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[14px] text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">
                {t.scanner.productField}
              </label>
              <input
                ref={productInputRef}
                type="text"
                value={draft.product}
                readOnly={fieldLocked('product')}
                placeholder={lang === 'ar' ? OPTIONAL_PLACEHOLDER_AR : OPTIONAL_PLACEHOLDER_EN}
                onChange={(e) => setDraft({ ...draft, product: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[14px] text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
              />
              {!fieldLocked('product') && <QuickChips storeName={draft.store} field="product" value={draft.product} isEn={lang === 'en'} inputRef={productInputRef} onPick={(v) => setDraft({ ...draft, product: v })} />}
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">
                {t.scanner.brandField}
              </label>
              <input
                ref={brandInputRef}
                type="text"
                value={draft.brand}
                readOnly={fieldLocked('brand')}
                placeholder={lang === 'ar' ? OPTIONAL_PLACEHOLDER_AR : OPTIONAL_PLACEHOLDER_EN}
                onChange={(e) => setDraft({ ...draft, brand: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[14px] text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
              />
              {!fieldLocked('brand') && <QuickChips storeName={draft.store} field="brand" value={draft.brand} isEn={lang === 'en'} inputRef={brandInputRef} onPick={(v) => setDraft({ ...draft, brand: v })} />}
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">
                {t.scanner.vatField}
              </label>
              <input
                type="text"
                dir="ltr"
                value={draft.vatNumber || ''}
                readOnly={fieldLocked('vatNumber')}
                onChange={(e) => setDraft({ ...draft, vatNumber: e.target.value })}
                placeholder={lang === 'ar' ? 'عبّئه يدوياً' : 'Fill in manually'}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-start font-mono text-[13px] text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">
                {t.scanner.invoiceField}
              </label>
              <input
                type="text"
                dir="ltr"
                value={draft.invoice}
                readOnly={fieldLocked('invoice')}
                placeholder={lang === 'ar' ? OPTIONAL_PLACEHOLDER_AR : OPTIONAL_PLACEHOLDER_EN}
                onChange={(e) => setDraft({ ...draft, invoice: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-start font-mono text-[13px] text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">
                {t.scanner.serialField}
              </label>
              <div className="flex gap-2">
              <input
                type="text"
                dir="ltr"
                value={draft.serialNumber}
                readOnly={fieldLocked('serialNumber')}
                onChange={(e) => setDraft({ ...draft, serialNumber: e.target.value })}
                placeholder={lang === 'ar' ? OPTIONAL_PLACEHOLDER_AR : OPTIONAL_PLACEHOLDER_EN}
                className={`min-h-[44px] w-full min-w-0 flex-1 rounded-xl border bg-[#f7fbf8] px-3 text-start font-mono text-[13px] text-[#0f2e20] focus:bg-white ${
                  duplicateSerialMatch ? 'border-[#c84b4b]' : 'border-[#dcebe2] focus:border-[#1b6b3e]'
                }`}
              />
              {!fieldLocked('serialNumber') && <button type="button" aria-label={lang === 'ar' ? 'مسح باركود الرقم التسلسلي' : 'Scan serial barcode'} onClick={() => setSerialScanTarget('main')} className="grid min-h-[44px] w-[48px] shrink-0 place-items-center rounded-xl border border-[#b7dcc6] bg-[#e8f5ee] text-[#0f4c2c] hover:bg-[#d8efe1]">
                <ScanLine className="h-5 w-5" />
              </button>}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">
                {lang === 'ar' ? 'رقم القطعة / الصنف (Part Number)' : 'Part Number'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={draft.partNumber}
                onChange={(e) => setDraft({ ...draft, partNumber: e.target.value })}
                placeholder={lang === 'ar' ? OPTIONAL_PLACEHOLDER_AR : OPTIONAL_PLACEHOLDER_EN}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-start font-mono text-[13px] text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">
                {lang === 'ar' ? 'رقم تواصل المتجر' : 'Store contact number'}
              </label>
              <input
                type="tel"
                dir="ltr"
                inputMode="tel"
                value={draft.storePhone}
                onChange={(e) => setDraft({ ...draft, storePhone: e.target.value })}
                placeholder={lang === 'ar' ? OPTIONAL_PLACEHOLDER_AR : OPTIONAL_PLACEHOLDER_EN}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-start font-mono text-[13px] text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">
                {t.scanner.priceField}
              </label>
              <input
                type="number" lang="en"
                dir="ltr"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={draft.price}
                readOnly={fieldLocked('price')}
                placeholder={lang === 'ar' ? 'عبّئه يدوياً' : 'Fill in manually'}
                onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[14px] tabular-nums text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">
                {lang === 'ar' ? 'قيمة الضريبة (ر.س)' : 'VAT amount (SAR)'}
              </label>
              <input
                type="number" lang="en"
                dir="ltr"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={draft.vatAmount || ''}
                readOnly={fieldLocked('vatAmount')}
                placeholder="0.00"
                onChange={(e) => setDraft({ ...draft, vatAmount: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-start text-[14px] tabular-nums text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">
                {t.scanner.purchaseField}
              </label>
              {fieldLocked('purchase') ? (
                <input type="text" lang="en" dir="ltr" readOnly value={draft.purchase} aria-label={lockNote} className={`min-h-[44px] w-full rounded-xl border border-[#dcebe2] px-3 text-[14px] tabular-nums ${lockedCls}`} />
              ) : (
              <input
                type="date" lang="en"
                value={draft.purchase}
                onChange={(e) => setDraft({ ...draft, purchase: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[14px] tabular-nums text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
              />
              )}
              {draft.purchase && (
                <p className="mt-1 text-[11.5px] tabular-nums text-[#5d786a]" dir="ltr">
                  {draft.purchase}
                  {draft.invoiceTime ? ` • ${draft.invoiceTime}` : ''}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">
                {t.scanner.monthsField}
              </label>
              {isQrDraft ? (
                <div className={`rounded-xl border border-[#dcebe2] px-3 py-2.5 ${lockedCls}`}>
                  <p className="text-[14px] font-bold tabular-nums" dir="auto">
                    {draft.monthsFromInvoice && Number(draft.months) >= 1
                      ? lang === 'ar' ? `${draft.months} شهراً — من الفاتورة` : `${draft.months} months — from invoice`
                      : lang === 'ar' ? '12 شهراً — مدة افتراضية تلقائية' : '12 months — automatic default'}
                  </p>
                  <p className="mt-1 text-[11.5px] leading-relaxed">
                    {draft.monthsFromInvoice && Number(draft.months) >= 1
                      ? lang === 'ar' ? 'استُخرجت من نص الفاتورة ولا يمكن تعديلها.' : 'Extracted from the invoice text; cannot be changed.'
                      : lang === 'ar' ? 'غير مذكورة في الفاتورة، فطُبّقت مدة افتراضية غير موثقة من المتجر ولا يمكن تعديلها.' : 'Not stated on the invoice; an unverified default applies and cannot be changed.'}
                  </p>
                </div>
              ) : (
              <>

              <input
                ref={monthsInputRef}
                type="number" lang="en"
                min={1}
                max={240}
                value={draft.months}
                placeholder={lang === 'ar' ? OPTIONAL_PLACEHOLDER_AR : OPTIONAL_PLACEHOLDER_EN}
                onChange={(e) => setDraft({ ...draft, months: e.target.value, warrantyDays: undefined })}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[14px] tabular-nums text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  { label: lang === 'ar' ? 'يوم واحد' : '1 day', days: 1, months: '' },
                  { label: lang === 'ar' ? '7 أيام' : '7 days', days: 7, months: '' },
                  { label: lang === 'ar' ? '30 يوم' : '30 days', days: 30, months: '' },
                  { label: lang === 'ar' ? '6 أشهر' : '6 months', days: 0, months: '6' },
                  { label: lang === 'ar' ? 'سنة' : '1 year', days: 0, months: '12' },
                  { label: lang === 'ar' ? 'سنتان' : '2 years', days: 0, months: '24' },
                  { label: lang === 'ar' ? 'مخصص' : 'Custom', days: 0, months: draft.months },
                ].map((opt) => {
                  const active = opt.days > 0
                    ? draft.warrantyDays === opt.days
                    : !draft.warrantyDays && opt.months !== '' && draft.months === opt.months;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        if (opt.label === (lang === 'ar' ? 'مخصص' : 'Custom')) {
                          setDraft({ ...draft, warrantyDays: undefined });
                          monthsInputRef.current?.focus();
                        } else {
                          setDraft({ ...draft, warrantyDays: opt.days > 0 ? opt.days : undefined, months: opt.months });
                        }
                      }}
                      className={`min-h-[36px] rounded-full border px-3 text-[12px] font-bold transition-colors ${
                        active
                          ? 'border-[#1b6b3e] bg-[#1b6b3e] text-white'
                          : 'border-[#dcebe2] bg-white text-[#0f4c2c] hover:bg-[#e8f5ee]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <label className="text-[11.5px] font-semibold text-[#0f4c2c]">{lang === 'ar' ? 'أو أيام مخصصة:' : 'Or custom days:'}</label>
                <input type="number" lang="en" min={1} max={3650} value={draft.warrantyDays ?? ''} placeholder="1" onChange={(e) => { const v = Math.trunc(Number(e.target.value)); setDraft({ ...draft, warrantyDays: v >= 1 ? Math.min(3650, v) : undefined, months: v >= 1 ? '' : draft.months }); }} className="min-h-[36px] w-24 rounded-lg border border-[#dcebe2] bg-[#f7fbf8] px-2 text-[13px] tabular-nums text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white" />
                <span className="text-[11.5px] text-[#5d786a]">{lang === 'ar' ? 'يوم من تاريخ الشراء' : 'days from purchase'}</span>
              </div>
              {draft.warrantyDays ? (
                <p className="mt-1.5 text-[11.5px] font-semibold text-[#1b6b3e]">
                  {lang === 'ar' ? `مدة الضمان: ${draft.warrantyDays === 1 ? 'يوم واحد' : `${draft.warrantyDays} يوم`} من تاريخ الشراء` : `Warranty: ${draft.warrantyDays} day(s) from purchase`}
                </p>
              ) : null}
                          </>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">
                {t.scanner.categoryField}
              </label>
              <div className="relative">
                <select
                  value={draft.category}
                  onChange={(e) =>
                    setDraft({ ...draft, category: e.target.value as WarrantyCategory })
                  }
                  className="min-h-[44px] w-full appearance-none rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 pe-9 text-[14px] text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
                >
                  {WARRANTY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {formatCategory(cat)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 end-3 h-4 w-4 -translate-y-1/2 text-[#5d786a]" />
              </div>
            </div>
          </div>

          {extraProducts.length > 0 && (
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setExtraProducts([])}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#f2c6c6] bg-white px-3.5 text-[12.5px] font-extrabold text-[#c84b4b] hover:bg-[#fceeee]"
              >
                <Trash2 className="h-4 w-4" />
                <span>{lang === 'ar' ? 'مسح / حذف المنتجات الإضافية' : 'Clear extra products'}</span>
              </button>
            </div>
          )}

          {extraProducts.map((extra, idx) => (
            <div key={idx} className="mt-4 rounded-2xl border border-[#cfe6d8] bg-[#f7fbf8] p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h4 className="text-[14px] font-extrabold text-[#0f4c2c]">
                  {lang === 'ar' ? `منتج إضافي ${idx + 2} — نفس الفاتورة` : `Extra product ${idx + 2} — same invoice`}
                </h4>
                <button type="button" onClick={() => setExtraProducts(extraProducts.filter((_, i) => i !== idx))} className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-[12px] font-bold text-[#c84b4b] hover:bg-[#fceeee]">
                  <Trash2 className="h-4 w-4" />
                  <span>{lang === 'ar' ? 'حذف' : 'Remove'}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">{t.scanner.productField}</label>
                  <input ref={(el) => { extraProductRefs.current[idx] = el; }} type="text" value={extra.product}
 readOnly={Boolean(extra.extracted)} placeholder={lang === 'ar' ? OPTIONAL_PLACEHOLDER_AR : OPTIONAL_PLACEHOLDER_EN} onChange={(e) => setExtraProducts(extraProducts.map((x, i) => i === idx ? { ...x, product: e.target.value } : x))} className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-white px-3 text-[14px] text-[#0f2e20] focus:border-[#d4a63a]" />
                  {!extra.extracted && <QuickChips storeName={draft.store} field="product" value={extra.product} isEn={lang === 'en'} inputRef={{ current: extraProductRefs.current[idx] ?? null }} onPick={(v) => setExtraProducts(extraProducts.map((x, i) => i === idx ? { ...x, product: v } : x))} />}
                </div>
                <div>
                  <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">{t.scanner.brandField}</label>
                  <input ref={(el) => { extraBrandRefs.current[idx] = el; }} type="text" value={extra.brand}
 readOnly={Boolean(extra.extracted)} placeholder={lang === 'ar' ? OPTIONAL_PLACEHOLDER_AR : OPTIONAL_PLACEHOLDER_EN} onChange={(e) => setExtraProducts(extraProducts.map((x, i) => i === idx ? { ...x, brand: e.target.value } : x))} className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-white px-3 text-[14px] text-[#0f2e20] focus:border-[#d4a63a]" />
                  {!extra.extracted && <QuickChips storeName={draft.store} field="brand" value={extra.brand} isEn={lang === 'en'} inputRef={{ current: extraBrandRefs.current[idx] ?? null }} onPick={(v) => setExtraProducts(extraProducts.map((x, i) => i === idx ? { ...x, brand: v } : x))} />}
                </div>
                <div>
                  <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">{t.scanner.serialField}</label>
                  <div className="flex gap-2">
                    <input type="text" dir="ltr" value={extra.serialNumber}
 readOnly={Boolean(extra.extracted)} placeholder={lang === 'ar' ? OPTIONAL_PLACEHOLDER_AR : OPTIONAL_PLACEHOLDER_EN} onChange={(e) => setExtraProducts(extraProducts.map((x, i) => i === idx ? { ...x, serialNumber: e.target.value } : x))} className="min-h-[44px] w-full min-w-0 flex-1 rounded-xl border border-[#dcebe2] bg-white px-3 text-start font-mono text-[13px] text-[#0f2e20] focus:border-[#d4a63a]" />
                    <button type="button" aria-label={lang === 'ar' ? 'مسح باركود الرقم التسلسلي' : 'Scan serial barcode'} onClick={() => setSerialScanTarget(idx)} className="grid min-h-[44px] w-[48px] shrink-0 place-items-center rounded-xl border border-[#b7dcc6] bg-[#e8f5ee] text-[#0f4c2c] hover:bg-[#d8efe1]">
                      <ScanLine className="h-5 w-5" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-[12px] font-semibold text-[#0f4c2c]">{lang === 'ar' ? 'رقم القطعة / الصنف (Part Number)' : 'Part Number'}</label>
                  <input type="text" dir="ltr" value={extra.partNumber} placeholder={lang === 'ar' ? OPTIONAL_PLACEHOLDER_AR : OPTIONAL_PLACEHOLDER_EN} onChange={(e) => setExtraProducts(extraProducts.map((x, i) => i === idx ? { ...x, partNumber: e.target.value } : x))} className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-white px-3 text-start font-mono text-[13px] text-[#0f2e20] focus:border-[#d4a63a]" />
                </div>
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-[#5d786a]">
                {lang === 'ar' ? 'يُحفظ كبطاقة ضمان مستقلة برقمه التسلسلي، مرتبطة بنفس المتجر ورقم الفاتورة، ويمكن نقل ضمانه وحده عند بيعه.' : 'Saved as its own warranty card with its own serial, linked to the same store and invoice, transferable on its own when sold.'}
              </p>
            </div>
          ))}

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={() => setExtraProducts([...extraProducts, { product: '', brand: '', serialNumber: '', partNumber: '' }])} className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-[#1b6b3e]/60 bg-[#f7fbf8] px-4 text-[14px] font-extrabold text-[#0f4c2c] hover:bg-[#e8f5ee]">
              <Plus className="h-5 w-5 shrink-0" />
              <span>{lang === 'ar' ? '+ إضافة منتج آخر لنفس الفاتورة' : '+ Add another product to this invoice'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const idx = extraProducts.length;
                setExtraProducts([...extraProducts, { product: '', brand: '', serialNumber: '', partNumber: '' }]);
                setSerialScanTarget(idx);
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#1b6b3e] bg-[#e8f5ee] px-4 text-[14px] font-extrabold text-[#0f4c2c] hover:bg-[#d8efe1]"
            >
              <ScanLine className="h-5 w-5 shrink-0" />
              <span>{lang === 'ar' ? 'مسح باركود' : 'Scan barcode'}</span>
            </button>
          </div>

          <label className="mt-4 flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-4 py-2.5">
            <span className="text-[13px] font-semibold text-[#0f4c2c]">
              {t.scanner.returnReminder}
            </span>
            <input
              type="checkbox"
              checked={returnReminderEnabled}
              onChange={(e) => setReturnReminderEnabled(e.target.checked)}
              className="h-5 w-5 rounded accent-[#1b6b3e]"
            />
          </label>

          {receipt && (
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] p-3">
              {receipt.mimeType.startsWith('image/') ? (
                <img
                  src={receipt.dataUrl}
                  alt={receipt.name}
                  className="h-14 w-14 shrink-0 rounded-lg border border-[#dcebe2] object-cover"
                />
              ) : (
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-[#e8f5ee] text-[#1b6b3e]">
                  <FileText className="h-5 w-5" />
                </span>
              )}
              <div className="min-w-0 flex-1 text-[12px]">
                <span className="block truncate font-semibold text-[#0f2e20]">{receipt.name}</span>
                <span className="text-[#5d786a] tabular-nums">
                  {formatFileSize(receipt.sizeBytes)}
                </span>
              </div>
            </div>
          )}

          {validationError && (
            <p className="mt-3 text-[13px] font-bold text-[#c84b4b]">{validationError}</p>
          )}

          <button
            type="button"
            onClick={handleConfirm}
            disabled={Boolean(exactDuplicateMatch || duplicateInvoiceMatch || duplicateSerialMatch)}
            className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1b6b3e] px-6 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#155a34] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle2 className="h-5 w-5" />
            <span>{t.scanner.confirmSave}</span>
          </button>
        </section>
      )}

      <CustomerQRScannerModal
        isOpen={serialScanTarget !== null}
        onDetected={() => undefined}
        serialMode
        onRawValue={(value) => {
          if (serialScanTarget === 'main') {
            setDraft((prev) => (prev ? { ...prev, serialNumber: value } : prev));
          } else if (typeof serialScanTarget === 'number') {
            const idx = serialScanTarget;
            setExtraProducts((prev) => prev.map((x, i) => (i === idx ? { ...x, serialNumber: value } : x)));
          }
          onNotify(lang === 'ar' ? 'تمت قراءة الرقم التسلسلي بنجاح' : 'Serial number read successfully');
        }}
        onClose={() => setSerialScanTarget(null)}
        title={lang === 'ar' ? 'مسح باركود الرقم التسلسلي / IMEI' : 'Scan serial / IMEI barcode'}
        subtitle={lang === 'ar' ? 'وجّه الكاميرا لباركود الجهاز أو الكرتون' : 'Point the camera at the device or box barcode'}
      />

    </div>
  );
}
