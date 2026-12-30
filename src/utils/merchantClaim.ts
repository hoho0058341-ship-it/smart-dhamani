import type {
  Claim,
  MerchantClaimStatusKey,
  ServiceRecord,
  ServiceRecordStatus,
} from '../types/warranty';

/**
 * Exactly the keys firestore.rules allows on create for
 * merchantClaims/{claimId}. The merchant later adds merchantReply /
 * technicalReply and changes status/updatedAt only (rules diff check),
 * so neither reply nor any local-only claim field may ride along on
 * publish.
 */
export const MERCHANT_CLAIM_CREATE_KEYS = [
  'id','refNumber','consumerUid','merchantId','warrantyId','warrantyProduct',
  'warrantyBrand','store','invoice','serialNumber','type','status',
  'issueDescription','contactPhone','createdAt','updatedAt',
  'vatNumber','invoiceNumber','productName','purchaseDate','expiryDate',
  'transferId','attachmentName',
] as const;

/** Canonical phase-3 statuses plus the legacy values already stored. */
export const MERCHANT_CLAIM_STATUSES: MerchantClaimStatusKey[] = [
  'new','inspecting','fixed_or_replaced','closed',
  'under_review','approved','repairing','rejected',
];

const STATUS_ALIASES: Record<string, MerchantClaimStatusKey> = {
  new:'new', submitted:'new', created:'new', open:'new', pending:'new',
  'جديدة':'new', 'جديد':'new',
  inspecting:'inspecting', inspection:'inspecting', under_inspection:'inspecting',
  in_inspection:'inspecting', checking:'inspecting', diagnosing:'inspecting',
  'قيد الفحص':'inspecting',
  fixed_or_replaced:'fixed_or_replaced', repaired_or_replaced:'fixed_or_replaced',
  fixed:'fixed_or_replaced', repaired:'fixed_or_replaced', replaced:'fixed_or_replaced',
  resolved:'fixed_or_replaced', completed:'fixed_or_replaced', done:'fixed_or_replaced',
  'تم الإصلاح أو الاستبدال':'fixed_or_replaced', 'تم الاصلاح او الاستبدال':'fixed_or_replaced',
  closed:'closed', close:'closed', 'مغلقة':'closed',
  under_review:'under_review', in_review:'under_review', reviewing:'under_review',
  approved:'approved',
  repairing:'repairing', in_repair:'repairing', under_repair:'repairing',
  rejected:'rejected', declined:'rejected',
};

/** Normalise any stored status spelling; unknown stays unknown. */
export function normalizeMerchantClaimStatus(value: unknown): MerchantClaimStatusKey | undefined {
  if (typeof value !== 'string') return undefined;
  return STATUS_ALIASES[value.trim().toLowerCase()] ?? STATUS_ALIASES[value.trim()];
}

function capped(value: unknown, max: number): string {
  return String(value ?? '').slice(0, max);
}

/**
 * Build the shared merchantClaims document. Status starts at 'new';
 * publishMerchantClaim falls back to legacy 'under_review' while the
 * previously published rules (only that value on create) are still live.
 */
export function buildMerchantClaimDoc(
  claim: Claim,
  consumerUid: string,
  initialStatus: 'new' | 'under_review' = 'new'
): Record<string, unknown> {
  const doc: Record<string, unknown> = {
    id: capped(claim.id, 200),
    refNumber: capped(claim.refNumber, 100),
    consumerUid: capped(consumerUid, 128),
    merchantId: capped(claim.merchantId, 128),
    warrantyId: capped(claim.warrantyId, 200),
    warrantyProduct: capped(claim.warrantyProduct, 300),
    warrantyBrand: capped(claim.warrantyBrand, 200),
    store: capped(claim.store, 300),
    invoice: capped(claim.invoice, 200),
    type: ['repair','replacement','refund'].includes(claim.type) ? claim.type : 'repair',
    status: initialStatus,
    issueDescription: capped(claim.issueDescription, 5000),
    contactPhone: capped(claim.contactPhone, 40),
    createdAt: capped(claim.createdAt, 64),
    updatedAt: capped(claim.updatedAt, 64),
  };
  const serialNumber = capped(claim.serialNumber, 200);
  if (serialNumber) doc.serialNumber = serialNumber;
  const extra: Array<[string, unknown, number]> = [
    ['vatNumber', claim.vatNumber, 32],
    ['invoiceNumber', claim.invoiceNumber, 200],
    ['productName', claim.productName, 300],
    ['purchaseDate', claim.purchaseDate, 64],
    ['expiryDate', claim.expiryDate, 64],
    ['transferId', claim.transferId, 200],
    ['attachmentName', claim.attachmentName, 300],
  ];
  for (const [key, value, max] of extra) {
    const v = capped(value, max);
    if (v) doc[key] = v;
  }
  return doc;
}

export interface MerchantClaimUpdate {
  id: string;
  merchantId?: string;
  warrantyId?: string;
  merchantStatus?: MerchantClaimStatusKey;
  merchantReply?: string;
  technicalReply?: string;
  updatedAt?: string;
  /** Entries embedded on the claim doc instead of maintenanceRecords/{id}. */
  maintenanceRecords?: ServiceRecord[];
}

function replyField(data: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    // Empty string is a cleared reply and must propagate as such.
    if (typeof data[key] === 'string') return (data[key] as string).slice(0, 2000);
  }
  return undefined;
}

function dateLike(value: unknown): string | undefined {
  if (typeof value === 'string') return value.slice(0, 64);
  const toDate = (value as { toDate?: unknown } | null)?.toDate;
  if (typeof toDate === 'function') {
    const d = (toDate as () => Date).call(value);
    if (d instanceof Date && !Number.isNaN(d.getTime())) return d.toISOString();
  }
  return undefined;
}

const SERVICE_STATUSES: ServiceRecordStatus[] = ['in_repair','repaired','replaced'];

/** Sanitise one merchant maintenance entry from any shared document. */
export function toMerchantServiceRecord(
  fallbackId: string,
  raw: Record<string, unknown>
): ServiceRecord | null {
  const fault = capped(raw.faultDescription ?? raw.description ?? raw.fault, 1000).trim();
  if (!fault) return null;
  const statusRaw = String(raw.status ?? '').trim().toLowerCase();
  const status: ServiceRecordStatus = SERVICE_STATUSES.includes(statusRaw as ServiceRecordStatus)
    ? (statusRaw as ServiceRecordStatus)
    : statusRaw === 'fixed_or_replaced'
      ? 'replaced'
      : statusRaw === 'fixed' || statusRaw === 'resolved' || statusRaw === 'closed'
        ? 'repaired'
        : 'in_repair';
  const date = capped(raw.date, 32) || capped(raw.createdAt, 32).slice(0, 10);
  return {
    id: capped(raw.id, 200) || fallbackId,
    date: /^\d{4}-\d{2}-\d{2}/.test(date) ? date.slice(0, 10) : '',
    faultDescription: fault,
    faultTag: capped(raw.faultTag, 100) || undefined,
    status,
    notes: capped(raw.notes ?? raw.technicalReply, 2000) || undefined,
    source: 'merchant',
    merchantName: capped(raw.merchantName ?? raw.store, 300) || undefined,
    claimId: capped(raw.claimId, 200) || undefined,
    createdAt: dateLike(raw.createdAt) ?? date,
  };
}

/** Shape one shared merchantClaims document into a safe local update. */
export function toMerchantClaimUpdate(id: string, data: Record<string, unknown>): MerchantClaimUpdate {
  const embedded = Array.isArray(data.maintenanceRecords)
    ? data.maintenanceRecords.slice(0, 50)
        .map((entry, i) => entry && typeof entry === 'object'
          ? toMerchantServiceRecord(`${id}-maint-${i}`, { ...(entry as Record<string, unknown>), claimId: id })
          : null)
        .filter((r): r is ServiceRecord => r !== null)
    : undefined;
  return {
    id,
    merchantId: typeof data.merchantId === 'string' ? data.merchantId.slice(0, 128) : undefined,
    warrantyId: typeof data.warrantyId === 'string' ? data.warrantyId.slice(0, 200) : undefined,
    merchantStatus: normalizeMerchantClaimStatus(data.status),
    merchantReply: replyField(data, ['merchantReply']),
    technicalReply: replyField(data, ['technicalReply','techReply','technicianReply','technical_reply']),
    updatedAt: dateLike(data.updatedAt),
    maintenanceRecords: embedded && embedded.length > 0 ? embedded : undefined,
  };
}
