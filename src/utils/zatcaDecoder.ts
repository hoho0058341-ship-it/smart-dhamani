import { formatAmountEn } from './ocrFields';
import type {
  InvoiceVerificationStatus,
  MinistryViolationType,
  ServiceRecord,
  Warranty,
  WarrantyCategory,
} from '../types/warranty';

export interface ZatcaInvoiceData {
  sellerName?: string;
  vatNumber?: string;
  timestamp?: string;
  purchaseDate?: string; // YYYY-MM-DD
  invoiceTime?: string; // HH:mm
  totalAmount?: string;
  vatAmount?: string;
  /** ZATCA Phase 2 Tags 6-9 presence flags & short hex previews */
  invoiceHashPresent?: boolean;
  invoiceHashPreview?: string;
  signaturePresent?: boolean;
  signaturePreview?: string;
  publicKeyPresent?: boolean;
  stampSignaturePresent?: boolean;
  hasDigitalSignature?: boolean;
  decodedTags: number[];
  rawText: string;
}

export interface ZatcaVerificationResult {
  status: InvoiceVerificationStatus;
  vatValid: boolean;
  hasRequiredFields: boolean;
  totalMatchesVat: boolean;
  hasDigitalSignature: boolean;
  issues: string[];
  issueCodes: Array<
    'missing_seller' | 'invalid_vat' | 'missing_date' | 'missing_total' | 'vat_mismatch' | 'no_signature'
  >;
}

export interface ExtractedWarrantyDraft {
  store: string;
  branch: string;
  product: string;
  brand: string;
  months: string;
  price: string;
  purchase: string;
  invoiceTime?: string;
  invoice: string;
  serialNumber: string;
  partNumber: string;
  storePhone: string;
  terms?: string;
  warrantyDays?: number;
  category: WarrantyCategory;
  verifiedStore: boolean;
  source: 'zatca_qr' | 'barcode' | 'manual' | 'smart_qr';
  vatNumber?: string;
  merchantCR?: string;
  merchantCity?: string;
  merchantAddress?: string;
  vatAmount?: string;
  zatcaSignaturePresent?: boolean;
  verificationStatus?: InvoiceVerificationStatus;
  verificationIssues?: string[];
  zatcaData?: ZatcaInvoiceData;
  /** Fields extracted from QR/OCR/barcodes: locked in preview, never user-editable. */
  extractedFields?: string[];
  /** Warranty months came from printed invoice text (OCR), not the user. */
  monthsFromInvoice?: boolean;
  /* Merchant declaration carried in an SD1 payload (contract fields). */
  productCondition?: 'new' | 'used_under_warranty';
  conditionNotes?: string;
  merchantDeclarationAccepted?: boolean;
  merchantDeclarationVersion?: string;
  merchantHasSerialNumber?: boolean;
  merchantDeclarationText?: string;
  merchantAcceptedAt?: string;
  merchantAcceptedByUid?: string;
  platformDisclaimerAccepted?: boolean;
}

function base64ToBytes(base64: string): Uint8Array {
  const cleaned = base64.replace(/\s+/g, '');
  if (typeof globalThis.atob === 'function') {
    const binary = globalThis.atob(cleaned);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  const buf = Buffer.from(cleaned, 'base64');
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof globalThis.btoa === 'function') {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return globalThis.btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

function bytesToShortHex(bytes: Uint8Array, maxBytes = 6): string {
  const slice = bytes.subarray(0, Math.min(bytes.length, maxBytes));
  return Array.from(slice)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

/**
 * Encodes a ZATCA Phase 1/2 TLV Base64 payload (useful for unit tests and QR generation).
 */
export function encodeZatcaTLV(fields: Array<{ tag: number; value: string | Uint8Array }>): string {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let totalLength = 0;

  for (const field of fields) {
    const valBytes = typeof field.value === 'string' ? encoder.encode(field.value) : field.value;
    if (valBytes.length > 255) continue;
    const chunk = new Uint8Array(2 + valBytes.length);
    chunk[0] = field.tag & 0xff;
    chunk[1] = valBytes.length & 0xff;
    chunk.set(valBytes, 2);
    chunks.push(chunk);
    totalLength += chunk.length;
  }

  const combined = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.length;
  }

  return bytesToBase64(combined);
}

/**
 * Decodes a Saudi ZATCA Phase 1/2 Base64 TLV QR Code payload (Tags 1–9).
 * Tag 1: Seller Name
 * Tag 2: VAT Registration Number (15 digits)
 * Tag 3: Timestamp (ISO-8601)
 * Tag 4: Invoice Total (with VAT)
 * Tag 5: VAT Amount
 * Tag 6: Hash of XML Invoice (Phase 2)
 * Tag 7: ECDSA Signature (Phase 2)
 * Tag 8: ECDSA Public Key (Phase 2)
 * Tag 9: CSID Stamp Signature (Phase 2)
 */
export function decodeZatcaTLV(qrText: string): ZatcaInvoiceData | null {
  const trimmed = qrText.trim();
  if (!trimmed || trimmed.length < 8) return null;

  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(trimmed);
  } catch {
    return null;
  }

  if (bytes.length < 4) return null;

  const decoder = new TextDecoder('utf-8', { fatal: false });
  const textTags = new Map<number, string>();
  const binaryTags = new Map<number, Uint8Array>();
  const decodedTags: number[] = [];
  let offset = 0;

  while (offset + 2 <= bytes.length) {
    const tag = bytes[offset];
    const length = bytes[offset + 1];
    offset += 2;

    if (tag < 1 || tag > 12 || offset + length > bytes.length) {
      return null;
    }

    const valueSlice = bytes.subarray(offset, offset + length);
    decodedTags.push(tag);
    if (tag >= 1 && tag <= 5) {
      textTags.set(tag, decoder.decode(valueSlice).trim());
    } else {
      binaryTags.set(tag, valueSlice);
    }
    offset += length;
  }

  const sellerName = textTags.get(1);
  const vatNumber = textTags.get(2);
  const timestamp = textTags.get(3);
  const totalAmount = textTags.get(4);
  const vatAmount = textTags.get(5);

  if (!sellerName && !vatNumber && !timestamp && !totalAmount) {
    return null;
  }

  let purchaseDate: string | undefined;
  let invoiceTime: string | undefined;
  if (timestamp) {
    const isoMatch = /^(\d{4}-\d{2}-\d{2})(?:[T\s](\d{2}:\d{2}))?/.exec(timestamp);
    if (isoMatch) {
      purchaseDate = isoMatch[1];
      invoiceTime = isoMatch[2];
    } else {
      const parsed = new Date(timestamp);
      if (!Number.isNaN(parsed.getTime())) {
        const y = parsed.getFullYear();
        const m = String(parsed.getMonth() + 1).padStart(2, '0');
        const d = String(parsed.getDate()).padStart(2, '0');
        purchaseDate = `${y}-${m}-${d}`;
        invoiceTime = `${String(parsed.getHours()).padStart(2, '0')}:${String(
          parsed.getMinutes()
        ).padStart(2, '0')}`;
      }
    }
  }

  const cleanedAmount = totalAmount ? totalAmount.replace(/[^\d.]/g, '') : undefined;
  const cleanedVat = vatAmount ? vatAmount.replace(/[^\d.]/g, '') : undefined;

  const hashBytes = binaryTags.get(6);
  const sigBytes = binaryTags.get(7);
  const keyBytes = binaryTags.get(8);
  const stampBytes = binaryTags.get(9);

  const invoiceHashPresent = Boolean(hashBytes && hashBytes.length > 0);
  const signaturePresent = Boolean(sigBytes && sigBytes.length > 0);
  const publicKeyPresent = Boolean(keyBytes && keyBytes.length > 0);
  const stampSignaturePresent = Boolean(stampBytes && stampBytes.length > 0);
  const hasDigitalSignature =
    invoiceHashPresent || signaturePresent || publicKeyPresent || stampSignaturePresent;

  return {
    sellerName,
    vatNumber,
    timestamp,
    purchaseDate,
    invoiceTime,
    totalAmount: cleanedAmount && Number.isFinite(Number(cleanedAmount)) ? cleanedAmount : undefined,
    vatAmount: cleanedVat && Number.isFinite(Number(cleanedVat)) ? cleanedVat : undefined,
    invoiceHashPresent,
    invoiceHashPreview: hashBytes ? bytesToShortHex(hashBytes) : undefined,
    signaturePresent,
    signaturePreview: sigBytes ? bytesToShortHex(sigBytes) : undefined,
    publicKeyPresent,
    stampSignaturePresent,
    hasDigitalSignature,
    decodedTags,
    rawText: trimmed,
  };
}

export function isValidSaudiVatNumber(vat?: string): boolean {
  if (!vat) return false;
  const digits = vat.replace(/\D/g, '');
  return digits.length === 15 && digits.startsWith('3') && digits.endsWith('3');
}

/**
 * Validates decoded ZATCA TLV invoice fields and returns verified vs warning status.
 */
export function verifyZatcaInvoice(
  data: Pick<
    ZatcaInvoiceData,
    'sellerName' | 'vatNumber' | 'purchaseDate' | 'timestamp' | 'totalAmount' | 'vatAmount' | 'hasDigitalSignature'
  >,
  lang: 'ar' | 'en' = 'ar'
): ZatcaVerificationResult {
  const issues: string[] = [];
  const issueCodes: ZatcaVerificationResult['issueCodes'] = [];

  const hasSeller = Boolean(data.sellerName && data.sellerName.trim().length >= 2);
  if (!hasSeller) {
    issueCodes.push('missing_seller');
    issues.push(lang === 'en' ? 'Seller name is missing' : 'اسم البائع غير موجود');
  }

  const vatValid = isValidSaudiVatNumber(data.vatNumber);
  if (!vatValid) {
    issueCodes.push('invalid_vat');
    issues.push(
      lang === 'en'
        ? 'VAT number is missing or invalid (must be 15 digits starting & ending with 3)'
        : 'الرقم الضريبي ناقص أو غير صحيح (يجب أن يتكون من 15 رقماً ويبدأ وينتهي بـ 3)'
    );
  }

  const hasDate = Boolean(data.purchaseDate || data.timestamp);
  if (!hasDate) {
    issueCodes.push('missing_date');
    issues.push(lang === 'en' ? 'Invoice date/time is missing' : 'تاريخ أو وقت الفاتورة غير موجود');
  }

  const totalNum = data.totalAmount ? Number.parseFloat(data.totalAmount) : NaN;
  const hasTotal = Number.isFinite(totalNum) && totalNum > 0;
  if (!hasTotal) {
    issueCodes.push('missing_total');
    issues.push(lang === 'en' ? 'Invoice total amount is missing or zero' : 'إجمالي الفاتورة مفقود أو غير صالح');
  }

  let totalMatchesVat = true;
  if (hasTotal && data.vatAmount !== undefined && data.vatAmount !== '') {
    const vatNum = Number.parseFloat(data.vatAmount);
    if (!Number.isFinite(vatNum) || vatNum < 0) {
      totalMatchesVat = false;
    } else if (vatNum > 0) {
      const expectedVat = totalNum - totalNum / 1.15;
      const diff = Math.abs(vatNum - expectedVat);
      // Allow rounding variance up to 1.5% of total or 1 SAR
      if (diff > Math.max(1.5, totalNum * 0.02)) {
        totalMatchesVat = false;
      }
    }
    if (!totalMatchesVat) {
      issueCodes.push('vat_mismatch');
      issues.push(
        lang === 'en'
          ? 'VAT amount does not match the 15% tax rate relative to total'
          : 'قيمة الضريبة غير متطابقة مع نسبة 15% مقارنة بإجمالي الفاتورة'
      );
    }
  }

  const hasRequiredFields = hasSeller && vatValid && hasDate && hasTotal;
  const isVerified = hasRequiredFields && totalMatchesVat;

  return {
    status: isVerified ? 'verified' : 'warning',
    vatValid,
    hasRequiredFields,
    totalMatchesVat,
    hasDigitalSignature: Boolean(data.hasDigitalSignature),
    issues,
    issueCodes,
  };
}

/**
 * Normalizes a serial/IMEI string for duplicate locking checks.
 */
export function normalizeSerial(serial?: string): string {
  if (!serial) return '';
  return serial.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Finds another active (non-refunded, non-replaced) warranty sharing the same serial number.
 */
export function findDuplicateSerial(
  warranties: Warranty[],
  serial?: string,
  excludeId?: string
): Warranty | undefined {
  const norm = normalizeSerial(serial);
  if (!norm || norm.length < 3) return undefined;
  return warranties.find((w) => {
    if (excludeId && w.id === excludeId) return false;
    if (w.invoiceStatus === 'refunded' || w.invoiceStatus === 'replaced') return false;
    return normalizeSerial(w.serialNumber) === norm;
  });
}

/**
 * Creates a unique invoice fingerprint key based on (VAT number + Invoice number + Date).
 * Falls back to normalized store name if VAT number is unavailable.
 */
export function computeInvoiceFingerprint(input: {
  vatNumber?: string;
  store?: string;
  invoice?: string;
  purchase?: string;
}): string {
  const normVat = (input.vatNumber ?? '').replace(/\D/g, '');
  const normStore = (input.store ?? '').trim().toLowerCase().replace(/\s+/g, '');
  const normInv = (input.invoice ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const normDate = (input.purchase ?? '').trim().slice(0, 10);
  if (!normInv || !normDate) return '';
  const issuer = normVat || normStore;
  if (!issuer) return '';
  return `${issuer}|${normInv}|${normDate}`;
}

/**
 * Checks whether an invoice with the same (VAT + Invoice + Date) fingerprint already exists.
 */
export function findDuplicateInvoice(
  warranties: Warranty[],
  input: {
    vatNumber?: string;
    store?: string;
    invoice?: string;
    purchase?: string;
  },
  excludeId?: string
): Warranty | undefined {
  const targetFp = computeInvoiceFingerprint(input);
  if (!targetFp) return undefined;
  return warranties.find((w) => {
    if (excludeId && w.id === excludeId) return false;
    const wFp =
      w.invoiceFingerprint ||
      computeInvoiceFingerprint({
        vatNumber: w.vatNumber,
        store: w.store,
        invoice: w.invoice,
        purchase: w.purchase,
      });
    return Boolean(wFp && wFp === targetFp);
  });
}

/**
 * Detects if the same fault description repeats more than twice (> 2 occurrences, i.e., >= 3 times).
 */
export function getRepeatedFaultSummary(serviceHistory?: ServiceRecord[]): {
  hasRepeated: boolean;
  fault: string;
  count: number;
} {
  if (!serviceHistory || serviceHistory.length < 3) {
    return { hasRepeated: false, fault: '', count: 0 };
  }
  const counts = new Map<string, { label: string; count: number }>();
  for (const rec of serviceHistory) {
    const key = rec.faultDescription.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!key) continue;
    const prev = counts.get(key);
    counts.set(key, {
      label: prev?.label ?? rec.faultDescription.trim(),
      count: (prev?.count ?? 0) + 1,
    });
  }
  let topFault = '';
  let topCount = 0;
  for (const entry of counts.values()) {
    if (entry.count > topCount) {
      topCount = entry.count;
      topFault = entry.label;
    }
  }
  return {
    hasRepeated: topCount > 2,
    fault: topFault,
    count: topCount,
  };
}

/**
 * Builds a compact QR payload for official warranty ownership transfer.
 */
export interface DecodedTransferQR {
  code: string;
  product?: string;
  store?: string;
  invoice?: string;
  vatNumber?: string;
  fp?: string;
  exp?: string;
}

export function encodeTransferQRPayload(input: DecodedTransferQR): string {
  return `DHM-TR:${JSON.stringify({
    c: input.code,
    p: input.product ?? '',
    s: input.store ?? '',
    i: input.invoice ?? '',
    v: input.vatNumber ?? '',
    f: input.fp ?? '',
    e: input.exp ?? '',
  })}`;
}

export function decodeTransferQRPayload(text: string): DecodedTransferQR | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('DHM-TR:')) {
    try {
      const obj = JSON.parse(trimmed.slice(7));
      if (!obj?.c) return null;
      return {
        code: String(obj.c),
        product: obj.p ? String(obj.p) : undefined,
        store: obj.s ? String(obj.s) : undefined,
        invoice: obj.i ? String(obj.i) : undefined,
        vatNumber: obj.v ? String(obj.v) : undefined,
        fp: obj.f ? String(obj.f) : undefined,
        exp: obj.e ? String(obj.e) : undefined,
      };
    } catch {
      return null;
    }
  }
  if (/^DHM-TR-[A-Z0-9-]+$/i.test(trimmed)) {
    return { code: trimmed.toUpperCase() };
  }
  // Accept link QR: https://.../smart-dhamani/?t=DHM-TR-...
  try {
    const url = new URL(trimmed);
    const code = (url.searchParams.get('t') || url.searchParams.get('code') || '').trim();
    if (/^DHM-TR-[A-Z0-9-]+$/i.test(code)) return { code: code.toUpperCase() };
  } catch { /* not a URL */ }
  return null;
}

function getLocalTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildDraftFromZatca(
  zatca: ZatcaInvoiceData,
  fallbackToday = getLocalTodayISO(),
  lang: 'ar' | 'en' = 'ar'
): ExtractedWarrantyDraft {
  // Only fields actually decoded from the ZATCA QR are filled. Everything
  // else (product, brand, branch, warranty months, invoice number) is not
  // in the QR, so it stays empty for the user to enter manually.
  void fallbackToday;
  const verification = verifyZatcaInvoice(zatca, lang);
  return {
    store: zatca.sellerName || '',
    branch: '',
    product: '',
    brand: '',
    months: '',
    price: formatAmountEn(zatca.totalAmount),
    purchase: zatca.purchaseDate || '',
    invoiceTime: zatca.invoiceTime,
    invoice: '',
    serialNumber: '',
    partNumber: '',
    storePhone: '',
    category: 'أخرى',
    verifiedStore: verification.status === 'verified',
    source: 'zatca_qr',
    vatNumber: zatca.vatNumber,
    vatAmount: formatAmountEn(zatca.vatAmount) || undefined,
    zatcaSignaturePresent: verification.hasDigitalSignature,
    verificationStatus: verification.status,
    verificationIssues: verification.issues,
    zatcaData: zatca,
  };
}

export function buildDraftFromBarcode(
  barcodeText: string,
  fallbackToday = getLocalTodayISO(),
  lang: 'ar' | 'en' = 'ar'
): ExtractedWarrantyDraft {
  // A product barcode carries no store/price/date data. Keep every field
  // empty except the scanned code itself; the user fills the rest manually.
  void fallbackToday;
  const cleanCode = barcodeText.trim().slice(0, 64);
  return {
    store: '',
    branch: '',
    product: '',
    brand: '',
    months: '',
    price: '',
    purchase: '',
    invoice: '',
    serialNumber: cleanCode,
    partNumber: '',
    storePhone: '',
    category: 'أخرى',
    verifiedStore: false,
    source: 'barcode',
    verificationStatus: 'warning',
    verificationIssues: [
      lang === 'en'
        ? 'Product barcode only — no ZATCA invoice QR was found. Fill in the invoice details manually.'
        : 'باركود منتج فقط — لم نجد رمز ZATCA للفاتورة. عبّئ بيانات الفاتورة يدوياً.',
    ],
  };
}

/**
 * Draft for an invoice photo with no readable ZATCA QR. Nothing is
 * invented: every field stays empty for the user to fill in manually.
 */
export function buildEmptyInvoiceDraft(lang: 'ar' | 'en' = 'ar'): ExtractedWarrantyDraft {
  return {
    store: '',
    branch: '',
    product: '',
    brand: '',
    months: '',
    price: '',
    purchase: '',
    invoice: '',
    serialNumber: '',
    partNumber: '',
    storePhone: '',
    category: 'أخرى',
    verifiedStore: false,
    source: 'manual',
    verificationStatus: 'warning',
    verificationIssues: [
      lang === 'en'
        ? 'No valid ZATCA QR code was found in the image. Fill in the details manually.'
        : 'لم نجد رمز ZATCA صالحاً في الصورة. عبّئ البيانات يدوياً.',
    ],
  };
}

const VIOLATION_LABELS_AR: Record<MinistryViolationType, string> = {
  suspicious_invoice: 'فاتورة غير مكتملة / مشتبه بها (نقص الرقم الضريبي أو عدم تطابق الضريبة)',
  duplicate_invoice: 'فاتورة مكررة مسجلة مسبقاً',
  repeated_fault: 'تكرار نفس العطل أكثر من مرتين وطلب استبدال أو استرداد',
  warranty_refusal: 'رفض تنفيذ الضمان أو التأخر في الصيانة/الاستبدال',
  other: 'مخالفة تجارية أخرى متعلقة بالضمان أو الفاتورة',
};

const VIOLATION_LABELS_EN: Record<MinistryViolationType, string> = {
  suspicious_invoice: 'Incomplete / suspicious invoice (missing VAT number or tax mismatch)',
  duplicate_invoice: 'Duplicate invoice detected',
  repeated_fault: 'Same fault repeated more than twice (replacement/refund right)',
  warranty_refusal: 'Refusal or delay in honoring warranty repair/replacement',
  other: 'Other commercial violation related to warranty or invoice',
};

export function generateMinistryComplaintText(
  input: {
    store: string;
    product?: string;
    vatNumber?: string;
    invoice?: string;
    serialNumber?: string;
    purchaseDateFormatted?: string;
    violationType?: MinistryViolationType;
    issue?: string;
    customerName?: string;
    customerPhone?: string;
  },
  lang: 'ar' | 'en' = 'ar'
): string {
  const violation = input.violationType ?? 'warranty_refusal';
  if (lang === 'en') {
    const lines = [
      'Dear Ministry of Commerce (Report Center 1900),',
      '',
      'I would like to submit an official complaint regarding the store/invoice details below:',
      `- Store / Agent Name: ${input.store || 'Not specified'}`,
      `- VAT Registration No.: ${input.vatNumber || 'Not available'}`,
      `- Invoice Number: ${input.invoice || 'Not available'}`,
    ];
    if (input.product) lines.push(`- Product: ${input.product}`);
    if (input.serialNumber) lines.push(`- Serial / IMEI: ${input.serialNumber}`);
    if (input.purchaseDateFormatted) lines.push(`- Purchase Date: ${input.purchaseDateFormatted}`);
    lines.push(`- Violation Type: ${VIOLATION_LABELS_EN[violation]}`);
    lines.push('');
    lines.push('Complaint Details:');
    lines.push(input.issue?.trim() || VIOLATION_LABELS_EN[violation]);
    lines.push('');
    lines.push('Kindly review this report and take the necessary regulatory action to protect my consumer rights.');
    if (input.customerName || input.customerPhone) {
      lines.push('');
      if (input.customerName) lines.push(`Name: ${input.customerName}`);
      if (input.customerPhone) lines.push(`Contact Phone: ${input.customerPhone}`);
    }
    return lines.join('\n');
  }

  const lines = [
    'السلام عليكم ورحمة الله وبركاته،',
    'السادة في وزارة التجارة (مركز البلاغات 1900)،',
    '',
    'أتقدم إليكم بهذا البلاغ الموثق ضد المتجر الموضح أدناه:',
    `• اسم المتجر / الوكيل: ${input.store || 'غير محدد'}`,
    `• الرقم الضريبي: ${input.vatNumber || 'غير متوفر / ناقص'}`,
    `• رقم الفاتورة: ${input.invoice || 'غير متوفر'}`,
  ];
  if (input.product) lines.push(`• اسم المنتج: ${input.product}`);
  if (input.serialNumber) lines.push(`• الرقم التسلسلي (Serial/IMEI): ${input.serialNumber}`);
  if (input.purchaseDateFormatted) lines.push(`• تاريخ الشراء: ${input.purchaseDateFormatted}`);
  lines.push(`• نوع المخالفة: ${VIOLATION_LABELS_AR[violation]}`);
  lines.push('');
  lines.push('وصف المشكلة / تفاصيل البلاغ:');
  lines.push(input.issue?.trim() || VIOLATION_LABELS_AR[violation]);
  lines.push('');
  lines.push('آمل منكم التكرم باتخاذ الإجراء النظامي اللازم وحفظ حقي كمستهلك.');
  if (input.customerName || input.customerPhone) {
    lines.push('');
    if (input.customerName) lines.push(`الاسم: ${input.customerName}`);
    if (input.customerPhone) lines.push(`رقم التواصل: ${input.customerPhone}`);
  }
  return lines.join('\n');
}
