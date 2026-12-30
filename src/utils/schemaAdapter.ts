import type { Claim, PendingTransferRecord, Warranty } from '../types/warranty';

/**
 * Safe schema adapter (Auto-Sync & Schema Compatibility).
 * Every warranty/claim read from or written to Firestore passes through
 * here so core fields always exist with safe defaults, legacy field
 * names are mirrored to the canonical ones, and unknown future fields
 * (e.g. claimMediaUrl) are preserved untouched instead of crashing
 * older/newer clients.
 */
export const SCHEMA_VERSION = 1;

export const CORE_FIELDS = [
  'vatNumber', 'invoiceNumber', 'serialNumber', 'purchaseDate',
  'expiryDate', 'productName', 'status', 'transferId',
] as const;

type Raw = Record<string, unknown>;

function str(v: unknown): string {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}

function firstStr(raw: Raw, keys: string[]): string {
  for (const k of keys) {
    const v = str(raw[k]);
    if (v) return v;
  }
  return '';
}

/** Expiry from purchase + warrantyDays/months when not stored. */
export function deriveExpiryDate(raw: Raw): string {
  const stored = firstStr(raw, ['expiryDate', 'expiry', 'endDate']);
  if (stored) return stored.slice(0, 64);
  const purchase = firstStr(raw, ['purchaseDate', 'purchase']);
  const base = purchase ? new Date(purchase) : null;
  if (!base || Number.isNaN(base.getTime())) return '';
  const days = typeof raw.warrantyDays === 'number' ? raw.warrantyDays : 0;
  const months = typeof raw.months === 'number' ? raw.months : 0;
  if (days > 0) base.setDate(base.getDate() + days);
  else if (months > 0) base.setMonth(base.getMonth() + months);
  else return '';
  return base.toISOString().slice(0, 10);
}

function coreFields(raw: Raw): Record<(typeof CORE_FIELDS)[number], string> {
  return {
    vatNumber: firstStr(raw, ['vatNumber', 'merchantVat', 'vat']).replace(/[\s-]/g, ''),
    invoiceNumber: firstStr(raw, ['invoiceNumber', 'invoice']),
    serialNumber: firstStr(raw, ['serialNumber', 'serial', 'imei']),
    purchaseDate: firstStr(raw, ['purchaseDate', 'purchase']),
    expiryDate: deriveExpiryDate(raw),
    productName: firstStr(raw, ['productName', 'product', 'warrantyProduct']),
    status: firstStr(raw, ['status']),
    transferId: firstStr(raw, ['transferId', 'transferReference', 'pendingTransferCode', 'transferCode']),
  };
}

/** Read path: any stored shape -> complete Warranty, unknown fields kept. */
export function adaptWarranty(rawIn: unknown, id?: string): Warranty {
  const raw = (rawIn && typeof rawIn === 'object' ? rawIn : {}) as Raw;
  const core = coreFields(raw);
  return {
    ...raw,
    id: str(raw.id) || id || '',
    product: firstStr(raw, ['product', 'productName']) || core.productName,
    brand: str(raw.brand),
    store: str(raw.store),
    invoice: firstStr(raw, ['invoice', 'invoiceNumber']) || core.invoiceNumber,
    purchase: firstStr(raw, ['purchase', 'purchaseDate']) || core.purchaseDate,
    months: typeof raw.months === 'number' ? raw.months : 0,
    price: str(raw.price),
    category: (str(raw.category) || 'other') as Warranty['category'],
    notes: str(raw.notes),
    createdAt: str(raw.createdAt),
    ...core,
    schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : SCHEMA_VERSION,
  } as Warranty;
}

/** Read path: any stored shape -> complete Claim, unknown fields kept. */
export function adaptClaim(rawIn: unknown, id?: string): Claim {
  const raw = (rawIn && typeof rawIn === 'object' ? rawIn : {}) as Raw;
  const core = coreFields(raw);
  const status = ['under_review', 'approved', 'rejected', 'completed'].includes(core.status)
    ? core.status
    : 'under_review';
  return {
    ...raw,
    id: str(raw.id) || id || '',
    refNumber: str(raw.refNumber),
    warrantyId: str(raw.warrantyId),
    warrantyProduct: firstStr(raw, ['warrantyProduct', 'productName', 'product']),
    warrantyBrand: str(raw.warrantyBrand) || str(raw.brand),
    store: str(raw.store),
    invoice: firstStr(raw, ['invoice', 'invoiceNumber']) || core.invoiceNumber,
    type: (['repair', 'replacement', 'refund'].includes(str(raw.type)) ? str(raw.type) : 'repair') as Claim['type'],
    issueDescription: str(raw.issueDescription) || str(raw.description),
    contactPhone: str(raw.contactPhone),
    createdAt: str(raw.createdAt),
    updatedAt: str(raw.updatedAt) || str(raw.createdAt),
    ...core,
    status: status as Claim['status'],
    schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : SCHEMA_VERSION,
  } as Claim;
}

export function adaptTransfer(rawIn: unknown, code?: string): PendingTransferRecord {
  const raw = (rawIn && typeof rawIn === 'object' ? rawIn : {}) as Raw;
  const snapshot = raw.warrantySnapshot && typeof raw.warrantySnapshot === 'object'
    ? adaptWarranty(raw.warrantySnapshot)
    : (raw.warrantySnapshot as PendingTransferRecord['warrantySnapshot']);
  return {
    ...raw,
    code: str(raw.code) || code || '',
    warrantyId: str(raw.warrantyId),
    warrantySnapshot: snapshot,
    fromOwner: str(raw.fromOwner),
    originalInvoiceFingerprint: str(raw.originalInvoiceFingerprint),
    createdAt: str(raw.createdAt),
    expiresAt: str(raw.expiresAt),
  } as PendingTransferRecord;
}

/**
 * Write path: guarantee core fields + schemaVersion on the cloud copy.
 * Empty core strings are omitted (rules/locked-core treat a missing
 * field as fillable later; an empty string would lock in a blank).
 * Unknown/future fields already on the record ride along untouched.
 */
export function toCloudRecord<T extends Record<string, unknown>>(
  record: T,
  collection?: string
): Record<string, unknown> {
  if (collection !== 'warranties' && collection !== 'claims') return { ...record };
  const adapted = collection === 'warranties'
    ? (adaptWarranty(record) as unknown as Raw)
    : (adaptClaim(record) as unknown as Raw);
  const out: Raw = { ...record, schemaVersion: SCHEMA_VERSION };
  for (const field of CORE_FIELDS) {
    const v = adapted[field];
    if (typeof v === 'string' && v) out[field] = v;
  }
  return out;
}
