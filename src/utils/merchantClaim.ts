import type { Claim, MerchantClaimStatusKey } from '../types/warranty';

/**
 * Exactly the keys firestore.rules allows on create for
 * merchantClaims/{claimId}. The merchant later adds merchantReply and
 * changes status/updatedAt only (rules diff check), so neither the
 * reply nor any local-only claim field may ride along on publish.
 */
export const MERCHANT_CLAIM_CREATE_KEYS = [
  'id',
  'refNumber',
  'consumerUid',
  'merchantId',
  'warrantyId',
  'warrantyProduct',
  'warrantyBrand',
  'store',
  'invoice',
  'serialNumber',
  'type',
  'status',
  'issueDescription',
  'contactPhone',
  'createdAt',
  'updatedAt',
] as const;

export const MERCHANT_CLAIM_STATUSES: MerchantClaimStatusKey[] = [
  'under_review',
  'approved',
  'repairing',
  'rejected',
  'closed',
];

function capped(value: unknown, max: number): string {
  return String(value ?? '').slice(0, max);
}

/**
 * Build the shared merchantClaims document for one consumer claim.
 * Status always starts at under_review on the merchant side, whatever
 * the consumer's local claim status says.
 */
export function buildMerchantClaimDoc(
  claim: Claim,
  consumerUid: string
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
    type: ['repair', 'replacement', 'refund'].includes(claim.type)
      ? claim.type
      : 'repair',
    status: 'under_review',
    issueDescription: capped(claim.issueDescription, 5000),
    contactPhone: capped(claim.contactPhone, 40),
    createdAt: capped(claim.createdAt, 64),
    updatedAt: capped(claim.updatedAt, 64),
  };
  const serialNumber = capped(claim.serialNumber, 200);
  if (serialNumber) doc.serialNumber = serialNumber;
  return doc;
}

/** Merchant progress mirrored back into the consumer's local claim. */
export interface MerchantClaimUpdate {
  id: string;
  merchantId?: string;
  merchantStatus?: MerchantClaimStatusKey;
  merchantReply?: string;
  updatedAt?: string;
}

/** Shape one shared merchantClaims document into a safe local update. */
export function toMerchantClaimUpdate(
  id: string,
  data: Record<string, unknown>
): MerchantClaimUpdate {
  const status = data.status;
  return {
    id,
    merchantId:
      typeof data.merchantId === 'string' ? data.merchantId.slice(0, 128) : undefined,
    merchantStatus: MERCHANT_CLAIM_STATUSES.includes(status as MerchantClaimStatusKey)
      ? (status as MerchantClaimStatusKey)
      : undefined,
    // Empty string is a cleared reply and must propagate as such.
    merchantReply:
      typeof data.merchantReply === 'string'
        ? data.merchantReply.slice(0, 2000)
        : undefined,
    updatedAt:
      typeof data.updatedAt === 'string' ? data.updatedAt.slice(0, 64) : undefined,
  };
}
