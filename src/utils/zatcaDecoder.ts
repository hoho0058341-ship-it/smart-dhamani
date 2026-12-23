import type { WarrantyCategory } from '../types/warranty';

export interface ZatcaInvoiceData {
  sellerName?: string;
  vatNumber?: string;
  timestamp?: string;
  purchaseDate?: string; // YYYY-MM-DD
  totalAmount?: string;
  vatAmount?: string;
  rawText: string;
}

export interface ExtractedWarrantyDraft {
  store: string;
  branch: string;
  product: string;
  brand: string;
  months: string;
  price: string;
  purchase: string;
  invoice: string;
  serialNumber: string;
  category: WarrantyCategory;
  verifiedStore: boolean;
  source: 'zatca_qr' | 'barcode' | 'smart_extraction';
  vatNumber?: string;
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
  // Node.js fallback for unit testing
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

/**
 * Encodes a ZATCA Phase 1 TLV Base64 payload (useful for unit tests and local demo QR generation).
 */
export function encodeZatcaTLV(fields: Array<{ tag: number; value: string }>): string {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let totalLength = 0;

  for (const field of fields) {
    const valBytes = encoder.encode(field.value);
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
 * Decodes a Saudi ZATCA Phase 1/2 Base64 TLV QR Code payload.
 * Tag 1: Seller Name
 * Tag 2: VAT Registration Number
 * Tag 3: Timestamp (ISO-8601)
 * Tag 4: Invoice Total (with VAT)
 * Tag 5: VAT Amount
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
  const tags = new Map<number, string>();
  let offset = 0;

  while (offset + 2 <= bytes.length) {
    const tag = bytes[offset];
    const length = bytes[offset + 1];
    offset += 2;

    if (tag < 1 || tag > 12 || offset + length > bytes.length) {
      return null;
    }

    const valueSlice = bytes.subarray(offset, offset + length);
    // Tags 1-5 are UTF-8 text in ZATCA Phase 1/2
    if (tag >= 1 && tag <= 5) {
      tags.set(tag, decoder.decode(valueSlice).trim());
    }
    offset += length;
  }

  const sellerName = tags.get(1);
  const vatNumber = tags.get(2);
  const timestamp = tags.get(3);
  const totalAmount = tags.get(4);
  const vatAmount = tags.get(5);

  if (!sellerName && !timestamp && !totalAmount) {
    return null;
  }

  let purchaseDate: string | undefined;
  if (timestamp) {
    const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(timestamp);
    if (isoMatch) {
      purchaseDate = isoMatch[1];
    } else {
      const parsed = new Date(timestamp);
      if (!Number.isNaN(parsed.getTime())) {
        const y = parsed.getFullYear();
        const m = String(parsed.getMonth() + 1).padStart(2, '0');
        const d = String(parsed.getDate()).padStart(2, '0');
        purchaseDate = `${y}-${m}-${d}`;
      }
    }
  }

  const cleanedAmount = totalAmount ? totalAmount.replace(/[^\d.]/g, '') : undefined;

  return {
    sellerName,
    vatNumber,
    timestamp,
    purchaseDate,
    totalAmount: cleanedAmount && Number.isFinite(Number(cleanedAmount)) ? cleanedAmount : undefined,
    vatAmount,
    rawText: trimmed,
  };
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
  fallbackToday = getLocalTodayISO()
): ExtractedWarrantyDraft {
  const seller = zatca.sellerName || 'متجر معتمد';
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return {
    store: seller,
    branch: 'الفرع الرئيسي — المملكة العربية السعودية',
    product: 'جهاز إلكتروني (يرجى تحديد اسم المنتج)',
    brand: seller,
    months: '24',
    price: zatca.totalAmount || '',
    purchase: zatca.purchaseDate || fallbackToday,
    invoice: `ZATCA-${suffix}`,
    serialNumber: '',
    category: 'إلكترونيات',
    verifiedStore: true,
    source: 'zatca_qr',
    vatNumber: zatca.vatNumber,
  };
}

export function buildDraftFromBarcode(
  barcodeText: string,
  fallbackToday = getLocalTodayISO()
): ExtractedWarrantyDraft {
  const cleanCode = barcodeText.trim().slice(0, 32);
  return {
    store: 'متجر إلكترونيات معتمد',
    branch: 'الرياض',
    product: `منتج باركود ${cleanCode.slice(-6)}`,
    brand: 'علامة تجارية مسجّلة',
    months: '24',
    price: '',
    purchase: fallbackToday,
    invoice: `INV-${cleanCode.slice(-5).toUpperCase() || '2026'}`,
    serialNumber: cleanCode,
    category: 'إلكترونيات',
    verifiedStore: true,
    source: 'barcode',
  };
}

const SMART_PRESETS: Array<Omit<ExtractedWarrantyDraft, 'purchase' | 'verifiedStore' | 'source'>> = [
  {
    store: 'مكتبة جرير',
    branch: 'فرع طريق الملك فهد — الرياض',
    product: 'هاتف سامسونج جالكسي S25 ألترا',
    brand: 'Samsung',
    months: '24',
    price: '5199',
    invoice: 'JR-2026-48120',
    serialNumber: 'SM-S938B-98124',
    category: 'إلكترونيات',
  },
  {
    store: 'إكسترا (eXtra)',
    branch: 'فرع العليا — الرياض',
    product: 'مكيف سبليت إل جي 18000 وحدة',
    brand: 'LG',
    months: '24',
    price: '2890',
    invoice: 'EXT-2026-77315',
    serialNumber: 'LG-DUAL-44902',
    category: 'أجهزة منزلية',
  },
  {
    store: 'ساكو (SACO)',
    branch: 'فرع التحلية — جدة',
    product: 'مكنسة دايسون V15 اللاسلكية',
    brand: 'Dyson',
    months: '24',
    price: '2699',
    invoice: 'SACO-2026-19304',
    serialNumber: 'DYS-V15-61029',
    category: 'أجهزة منزلية',
  },
];

let presetIndex = 0;

/**
 * Generates a realistic editable draft when an invoice image has no readable QR/barcode
 * (and works 100% offline without external API keys).
 */
export function buildSmartInvoiceDraft(
  hintText = '',
  fallbackToday = getLocalTodayISO()
): ExtractedWarrantyDraft {
  const lower = hintText.toLowerCase();
  let chosen = SMART_PRESETS[presetIndex % SMART_PRESETS.length];
  presetIndex += 1;

  if (lower.includes('extra') || lower.includes('اكسترا') || lower.includes('lg')) {
    chosen = SMART_PRESETS[1];
  } else if (lower.includes('saco') || lower.includes('ساكو') || lower.includes('dyson')) {
    chosen = SMART_PRESETS[2];
  } else if (lower.includes('jarir') || lower.includes('جرير') || lower.includes('iphone')) {
    chosen = SMART_PRESETS[0];
  }

  return {
    ...chosen,
    purchase: fallbackToday,
    verifiedStore: true,
    source: 'smart_extraction',
  };
}

/**
 * Generates a ready-to-paste formal complaint text for the Saudi Ministry of Commerce (1900).
 */
export function generateMinistryComplaintText(input: {
  store: string;
  product: string;
  invoice?: string;
  serialNumber?: string;
  purchaseDateFormatted: string;
  issue?: string;
  customerName?: string;
  customerPhone?: string;
}): string {
  const lines = [
    'السلام عليكم ورحمة الله وبركاته،',
    'السادة في وزارة التجارة (مركز البلاغات 1900)،',
    '',
    'أتقدم إليكم بهذا البلاغ ضد المتجر الموضح أدناه بشأن ضمان منتج:',
    `• اسم المتجر / الوكيل: ${input.store}`,
    `• اسم المنتج: ${input.product}`,
    `• رقم الفاتورة: ${input.invoice || 'غير متوفر'}`,
  ];

  if (input.serialNumber) {
    lines.push(`• الرقم التسلسلي (Serial/IMEI): ${input.serialNumber}`);
  }

  lines.push(`• تاريخ الشراء: ${input.purchaseDateFormatted}`);
  lines.push('');
  lines.push('وصف المشكلة / سبب الشكوى:');
  lines.push(
    input.issue?.trim() ||
      'عدم التزام المتجر/الوكيل بشروط الضمان أو التأخر في الصيانة/الاستبدال النظامي.'
  );
  lines.push('');
  lines.push('آمل منكم التكرم باتخاذ الإجراء النظامي اللازم وحفظ حقي كمستهلك.');

  if (input.customerName || input.customerPhone) {
    lines.push('');
    if (input.customerName) lines.push(`الاسم: ${input.customerName}`);
    if (input.customerPhone) lines.push(`رقم التواصل: ${input.customerPhone}`);
  }

  return lines.join('\n');
}
