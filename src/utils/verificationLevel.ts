import type { Warranty } from '../types/warranty';

/**
 * Verification levels shown to the customer. A badge must never claim
 * more than was actually checked:
 * - zatca:    invoice data decoded from a valid ZATCA QR and locked.
 * - merchant: issued by an establishment and accepted by the customer,
 *             or a manual warranty the store later confirmed.
 * - document: manual entry backed by an attached invoice photo
 *             (photo stays on the device until Blaze; not official).
 * - manual:   typed in by the customer with no document.
 * - warning:  verification flagged problems with the invoice.
 */
export type VerificationLevel = 'zatca' | 'merchant' | 'document' | 'manual' | 'warning';

export function verificationLevel(
  w: Pick<
    Warranty,
    | 'verificationStatus'
    | 'zatcaLocked'
    | 'verifiedStore'
    | 'vatNumber'
    | 'issuedByMerchant'
    | 'consumerAcceptanceStatus'
    | 'storeConfirmed'
    | 'receipt'
    | 'receiptMeta'
  >
): VerificationLevel {
  if (w.verificationStatus === 'warning') return 'warning';
  if (w.storeConfirmed) return 'merchant';
  if (w.issuedByMerchant && w.consumerAcceptanceStatus === 'accepted') return 'merchant';
  if (w.zatcaLocked && (w.verificationStatus === 'verified' || (w.verifiedStore && w.vatNumber))) {
    return 'zatca';
  }
  if (w.receipt || w.receiptMeta) return 'document';
  return 'manual';
}

export const VERIFICATION_LABELS: Record<VerificationLevel, { ar: string; en: string }> = {
  zatca: { ar: 'موثق إلكترونياً', en: 'Electronically verified' },
  merchant: { ar: 'موثق من المنشأة', en: 'Verified by the store' },
  document: { ar: 'مدعوم بمستند', en: 'Document-backed' },
  manual: { ar: 'مسجل يدوياً', en: 'Manually recorded' },
  warning: { ar: 'يحتاج مراجعة', en: 'Needs review' },
};

/** Only a manual/document-backed warranty may ask the store to confirm it. */
export function canRequestStoreConfirmation(w: Warranty): boolean {
  const level = verificationLevel(w);
  if (level !== 'manual' && level !== 'document') return false;
  if (w.transferredOut || w.hiddenFromConsumerAt) return false;
  return w.confirmationStatus !== 'pending';
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Long secure request code; the code itself is the shared secret. */
export function generateConfirmationCode(random: (n: number) => Uint8Array = defaultRandom): string {
  const bytes = random(16);
  let body = '';
  for (const b of bytes) body += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return `DHM-CNF-${body}`;
}

function defaultRandom(n: number): Uint8Array {
  const out = new Uint8Array(n);
  crypto.getRandomValues(out);
  return out;
}

export interface ManualConfirmPayload {
  product: string;
  brand: string;
  store: string;
  branch: string;
  invoice: string;
  category: string;
  vatNumber: string;
  serialNumber: string;
  partNumber: string;
  purchase: string;
  months: number;
  warrantyDays: number;
  price: string;
  taxAmount: string;
  storePhone: string;
  hasReceiptPhoto: boolean;
}

/** Full warranty data as the customer sees it; no personal extras. */
export function buildConfirmPayload(w: Warranty): ManualConfirmPayload {
  const s = (v: unknown, max = 300) => String(v ?? '').slice(0, max);
  return {
    product: s(w.product),
    brand: s(w.brand, 200),
    store: s(w.store),
    branch: s(w.branch, 200),
    invoice: s(w.invoice, 200),
    category: s(w.category, 100),
    vatNumber: String(w.vatNumber ?? '').replace(/\D/g, '').slice(0, 15),
    serialNumber: s(w.serialNumber, 200),
    partNumber: s(w.partNumber, 200),
    purchase: s(w.purchase, 32),
    months: Math.min(1200, Math.max(0, Number(w.months) || 0)),
    warrantyDays: Math.min(3650, Math.max(0, Number(w.warrantyDays) || 0)),
    price: s(w.price, 64),
    taxAmount: s(w.taxAmount || w.vatAmount, 64),
    storePhone: s(w.storePhone, 40),
    hasReceiptPhoto: Boolean(w.receipt || w.receiptMeta),
  };
}

export type ConfirmDecision = 'accepted' | 'rejected' | 'blocked';

export interface ManualConfirmRequest {
  code: string;
  consumerUid: string;
  warrantyId: string;
  status: 'pending' | ConfirmDecision;
  targetVat: string;
  targetPhoneNormalized: string;
  targetStoreName: string;
  payload: ManualConfirmPayload;
  createdAt: string;
  expiresAt: string;
  decidedByUid?: string;
  decidedByName?: string;
  decidedAt?: string;
  decisionReason?: string;
}

export function isRequestExpired(
  req: Pick<ManualConfirmRequest, 'expiresAt'>,
  now = Date.now()
): boolean {
  const t = Date.parse(req.expiresAt);
  return Number.isNaN(t) || t <= now;
}

/** Apply a store decision to the customer's warranty copy. */
export function applyConfirmDecision(
  w: Warranty,
  req: ManualConfirmRequest
): Warranty {
  if (req.warrantyId !== w.id) return w;
  if (req.status === 'accepted') {
    return {
      ...w,
      storeConfirmed: true,
      confirmedByMerchantName: req.decidedByName || w.store,
      confirmedByMerchantUid: req.decidedByUid,
      confirmedAt: req.decidedAt || new Date().toISOString(),
      confirmationRequestCode: req.code,
      confirmationStatus: 'accepted',
      confirmationRejectionReason: undefined,
      auditLog: [
        ...(w.auditLog ?? []),
        {
          id: `audit-confirm-${req.code}`,
          action: 'manual_warranty_store_confirmed',
          at: req.decidedAt || new Date().toISOString(),
          details: req.decidedByName || w.store,
        },
      ],
    };
  }
  if (req.status === 'rejected' || req.status === 'blocked') {
    return {
      ...w,
      confirmationStatus: req.status,
      confirmationRequestCode: req.code,
      confirmationRejectionReason:
        req.decisionReason ||
        (req.status === 'blocked'
          ? 'تعذّر قبول طلب التأكيد من المنشأة.'
          : 'رفضت المنشأة تأكيد هذا الضمان.'),
    };
  }
  return { ...w, confirmationStatus: 'pending', confirmationRequestCode: req.code };
}
