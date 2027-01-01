/**
 * Shape a local record into exactly what firestore.rules accepts.
 *
 * Root cause of the 2026-12-27 permission-denied sync refusal: the old
 * shaper only truncated known string fields when they already were
 * strings. A known field holding another type (invoice number stored
 * as a number, a date as epoch millis, a boolean as "true", a claim
 * status outside the rules' enum) was sent as-is, and the rules'
 * optString/optBool/optDateLike/enum checks refused the whole record
 * with permission-denied even though the user was signed in as owner.
 *
 * Every known field is now coerced to the type the rules require or
 * dropped when it cannot be; nested undefined/null values (which
 * Firestore also rejects) are stripped recursively. Local data is
 * never altered — this only shapes the cloud copy.
 */
import { sanitizeVatNumber } from './cloudMerge';
import { DECLARATION_FIELDS } from './declaration';

const STRING_CAPS: Record<string, number> = {
  product: 300, brand: 200, store: 300, branch: 200, invoice: 200,
  productImageId: 100, productImageUrl: 2048,
  serialNumber: 200, partNumber: 200, storePhone: 40, warrantyTerms: 500, category: 100, notes: 5000, consumerNote: 5000,
  receiptUrl: 2048, receiptPath: 1024, vatAmount: 64, consumerPhone: 40,
  merchantCR: 32, transferCode: 100, invoiceFingerprint: 300,
  verificationStatus: 40, refNumber: 100, warrantyId: 200,
  warrantyProduct: 300, warrantyBrand: 200, issueDescription: 5000,
  contactPhone: 40, name: 200, fullName: 200, email: 320, phone: 40,
  city: 100, avatarUrl: 2048, role: 40, merchantName: 300,
  code: 100, fromOwner: 200, originalInvoiceFingerprint: 300,
  platform: 40, userAgent: 512, token: 4096,
  deliveryStatus: 40, claimCode: 100, issuedToAccountId: 200,
  consumerAcceptanceStatus: 40, consumerRejectionReason: 500,
  transferredToName: 200, transferredToPhone: 40, transferReference: 100,
  claimedBy: 200, claimedByUid: 200,
  invoiceStatus: 40, pendingTransferCode: 100,
  merchantCity: 100, merchantAddress: 300, merchantVat: 32, merchantAddressLine: 300,
  merchantId: 128, merchantReply: 2000, technicalReply: 2000, merchantStatus: 40,
  issuedByName: 200, issuedByStaffId: 100, issuedByRole: 60,
  status: 40, acceptedBy: 128, claimToken: 100, claimChannel: 20,
  acceptedPhoneNormalized: 40, confirmedByMerchantName: 300,
  confirmedByMerchantUid: 128, confirmationRequestCode: 100,
  confirmationStatus: 40, confirmationRejectionReason: 500,
  productCondition: 40, conditionNotes: 1000,
  merchantDeclarationVersion: 20, merchantDeclarationText: 4000,
  merchantAcceptedByUid: 128, declarationType: 40,
  declarationVersion: 20, declarationText: 4000,
  acceptedByUid: 128, acceptedByPhone: 40,
  senderDeclarationType: 40, senderDeclarationVersion: 20,
  senderDeclarationText: 4000, senderAcceptedByUid: 128,
};

const BOOL_FIELDS = new Set([
  'returnReminderEnabled', 'verifiedStore', 'issuedByMerchant',
  'transferred', 'transferredOut', 'claimed', 'zatcaLocked', 'notificationsEnabled', 'zatcaSignaturePresent', 'tokenUsed', 'storeConfirmed',
  'merchantDeclarationAccepted', 'merchantHasSerialNumber',
  'declarationAccepted', 'hasSerialNumber',
  'senderDeclarationAccepted', 'senderHasSerialNumber',
  'platformDisclaimerAccepted',
]);

const DATE_FIELDS = new Set([
  'purchase', 'createdAt', 'updatedAt', 'invoiceTime', 'expiresAt',
  'claimedAt', 'transferredOutAt', 'pendingTransferExpiresAt', 'claimExpiresAt',
  'consumerDecisionAt', 'hiddenFromConsumerAt', 'acceptedAt', 'confirmedAt',
  'confirmationRequestedAt', 'merchantAcceptedAt', 'senderAcceptedAt',
]);

const LIST_CAPS: Record<string, number> = {
  auditLog: 200, serviceHistory: 200, transferHistory: 100,
  verificationIssues: 50,
};

const ENUM_FIELDS: Record<string, string[]> = {
  type: ['repair', 'replacement', 'refund'],
  status: ['under_review', 'approved', 'rejected', 'completed'],
  merchantStatus: ['new', 'inspecting', 'fixed_or_replaced', 'closed', 'under_review', 'approved', 'repairing', 'rejected'],
};

/** Recursively strip undefined/null so Firestore never sees them nested. */
function stripEmpty(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value
      .filter((v) => v !== undefined && v !== null)
      .map((v) => stripEmpty(v));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined || v === null) continue;
      out[k] = stripEmpty(v);
    }
    return out;
  }
  return value;
}

function coerceBool(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 1) return true;
  if (value === 'false' || value === 0) return false;
  return undefined;
}

function coerceDateLike(value: unknown): string | undefined {
  if (typeof value === 'string') return value.slice(0, 64);
  if (typeof value === 'number' && Number.isFinite(value)) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  }
  // Firestore Timestamp / serverTimestamp sentinel objects pass through.
  if (value && typeof value === 'object') return value as unknown as string;
  return undefined;
}

export function cleanRecordForCloud<T extends Record<string, unknown>>(
  record: T,
  collection?: string
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    // receiptMeta describes the on-device receipt photo (name/mime/size).
    // The photo itself stays on the device until Storage (Blaze), so its
    // metadata is local-only too: sending it made locked (verified)
    // warranties refuse sync whenever the local metadata differed from
    // the cloud copy (2026-12-28: 19 records refused for receiptMeta).
    // Omitting it from the merge keeps any cloud copy untouched and
    // never alters local data.
    if (value === undefined || value === null || key === 'receipt' || key === 'receiptMeta') continue;
    if (key === 'imageUrl') {
      // Inline data URLs and over-long URLs are rejected by the rules;
      // the photo itself stays on-device until Storage (Blaze) is on.
      if (typeof value === 'string' && !value.startsWith('data:') && value.length <= 2048) {
        out[key] = value;
      }
      continue;
    }
    if (key === 'vatNumber') {
      const vat = sanitizeVatNumber(value);
      if (vat) out[key] = vat;
      continue;
    }
    if (key === 'months') {
      const months = Number(value);
      if (Number.isFinite(months)) out[key] = Math.min(1200, Math.max(0, months));
      continue;
    }
    if (key === 'warrantyDays') {
      const days = Number(value);
      if (Number.isFinite(days) && days > 0) out[key] = Math.min(3650, Math.trunc(days));
      continue;
    }
    if (key === 'warningThresholdDays') {
      const days = Number(value);
      if (Number.isFinite(days)) out[key] = Math.min(3650, Math.max(0, days));
      continue;
    }
    if (key === 'price') {
      if (typeof value === 'number' && Number.isFinite(value)) out[key] = String(value);
      else if (typeof value === 'string' && value.length <= 64) out[key] = value;
      continue;
    }
    if (collection === 'claims' && key in ENUM_FIELDS) {
      if (typeof value === 'string' && ENUM_FIELDS[key].includes(value)) out[key] = value;
      continue;
    }
    if (BOOL_FIELDS.has(key)) {
      const b = coerceBool(value);
      if (b !== undefined) out[key] = b;
      continue;
    }
    if (DATE_FIELDS.has(key)) {
      const d = coerceDateLike(value);
      if (d !== undefined) out[key] = d;
      continue;
    }
    if (key in LIST_CAPS) {
      if (Array.isArray(value)) {
        out[key] = stripEmpty(value.slice(-LIST_CAPS[key]));
      }
      continue;
    }
    if (key in STRING_CAPS) {
      if (typeof value === 'string') out[key] = value.slice(0, STRING_CAPS[key]);
      else if (typeof value === 'number' && Number.isFinite(value)) {
        out[key] = String(value).slice(0, STRING_CAPS[key]);
      } else if (typeof value === 'boolean') {
        out[key] = String(value).slice(0, STRING_CAPS[key]);
      }
      // Objects/arrays in a string field are dropped, never sent to be refused.
      continue;
    }
    // Unknown fields: never let a legacy/extra field refuse the record.
    // Inline data URLs and over-long strings are dropped/truncated;
    // nested maps/lists are size-capped recursively.
    const shapedUnknown = shapeUnknown(value);
    if (shapedUnknown !== undefined) out[key] = shapedUnknown;
  }
  // Rules cap document field count (120 warranties / 60 claims).
  // Declaration contract fields are never the ones dropped: they move
  // to the front before the cap is applied.
  const cap = collection === 'claims' ? 60 : 120;
  const keys = Object.keys(out);
  if (keys.length > cap) {
    const priority = new Set<string>(DECLARATION_FIELDS as unknown as string[]);
    const ordered = [
      ...keys.filter((k) => priority.has(k)),
      ...keys.filter((k) => !priority.has(k)),
    ];
    for (const k of ordered.slice(cap)) delete out[k];
  }
  return out;
}

function shapeUnknown(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') {
    if (value.startsWith('data:')) return undefined;
    return value.slice(0, 5000);
  }
  if (Array.isArray(value)) {
    if (depth > 3) return [];
    return value.slice(0, 200)
      .map((v) => shapeUnknown(v, depth + 1))
      .filter((v) => v !== undefined && v !== null);
  }
  if (value && typeof value === 'object') {
    if (depth > 3) return {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>).slice(0, 40)) {
      if (v === undefined || v === null) continue;
      const shaped = shapeUnknown(v, depth + 1);
      if (shaped !== undefined) out[k] = shaped;
    }
    return out;
  }
  return value;
}

/** Core fields locked by the rules on a verified/transferred warranty. */
export const LOCKED_CORE_FIELDS = [
  'product','brand','store','branch','invoice','vatNumber','vatAmount',
  'invoiceTime','serialNumber','purchase','months','price','category',
  'imageUrl','verifiedStore','verificationStatus','transferred','zatcaLocked','warrantyDays','merchantId',
] as const;

const RULE_STRING_CAPS: Record<string, number> = {
  ...STRING_CAPS, imageUrl: 2048, vatNumber: 32,
};

/**
 * Mirror of firestore.rules validWarranty/validClaim + locked-core check.
 * Returns NAMES of fields that would make the rules refuse the merged
 * document (cloud copy merged with the shaped local record) — never
 * values, so it is safe to show on screen / in a screenshot.
 */
export function diagnoseCloudRefusal(
  shaped: Record<string, unknown>,
  collection: string,
  cloud: Record<string, unknown> | null
): string[] {
  const merged: Record<string, unknown> = { ...(cloud ?? {}), ...shaped };
  const bad: string[] = [];
  const cap = collection === 'claims' ? 60 : 120;
  if (Object.keys(merged).length > cap) bad.push('عدد الحقول');
  for (const [k, max] of Object.entries(RULE_STRING_CAPS)) {
    const v = merged[k];
    if (v !== undefined && (typeof v !== 'string' || v.length > max)) bad.push(k);
  }
  for (const k of BOOL_FIELDS) {
    if (merged[k] !== undefined && typeof merged[k] !== 'boolean') bad.push(k);
  }
  for (const k of DATE_FIELDS) {
    const v = merged[k];
    if (v !== undefined && !(typeof v === 'string' && v.length <= 64) &&
        !(v && typeof v === 'object')) bad.push(k);
  }
  for (const [k, max] of Object.entries(LIST_CAPS)) {
    const v = merged[k];
    if (v !== undefined && (!Array.isArray(v) || v.length > max)) bad.push(k);
  }
  if (merged.months !== undefined &&
      !(typeof merged.months === 'number' && merged.months >= 0 && merged.months <= 1200)) {
    bad.push('months');
  }
  if (merged.warrantyDays !== undefined &&
      !(typeof merged.warrantyDays === 'number' && merged.warrantyDays >= 1 && merged.warrantyDays <= 3650)) {
    bad.push('warrantyDays');
  }
  if (merged.price !== undefined &&
      !(typeof merged.price === 'number' ||
        (typeof merged.price === 'string' && merged.price.length <= 64))) {
    bad.push('price');
  }
  if (collection === 'claims') {
    for (const [k, allowed] of Object.entries(ENUM_FIELDS)) {
      if (merged[k] !== undefined && !allowed.includes(String(merged[k]))) bad.push(k);
    }
  }
  // Locked core: cloud value exists and shaped local value differs.
  if (cloud && collection === 'warranties' &&
      (cloud.verifiedStore === true || cloud.transferred === true || cloud.zatcaLocked === true || cloud.issuedByMerchant === true || cloud.transferredOut === true ||
       cloud.verificationStatus === 'verified')) {
    for (const k of LOCKED_CORE_FIELDS) {
      if (k in shaped && cloud[k] !== undefined && cloud[k] !== null &&
          JSON.stringify(shaped[k] ?? null) !== JSON.stringify(cloud[k])) {
        bad.push(k);
      }
    }
  }
  return [...new Set(bad)];
}
