/**
 * Public verification link payload: ONLY the establishment, product,
 * warranty status and expiry date. No names, phones, emails, invoice
 * numbers, serials or prices ever enter the published document.
 */
export interface PublicVerificationData {
  store: string;
  product: string;
  status: string;
  expiryDate: string;
}

export function buildPublicVerificationDoc(
  ownerUid: string,
  data: PublicVerificationData
): Record<string, unknown> {
  return {
    ownerUid: ownerUid.slice(0, 128),
    store: data.store.slice(0, 300),
    product: data.product.slice(0, 300),
    status: data.status.slice(0, 40),
    expiryDate: data.expiryDate.slice(0, 32),
  };
}

/** Read a published doc; legacy docs carried productType instead. */
export function toPublicVerification(
  data: Record<string, unknown>
): PublicVerificationData {
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    store: str(data.store),
    product: str(data.product) || str(data.productType),
    status: str(data.status),
    expiryDate: str(data.expiryDate),
  };
}
