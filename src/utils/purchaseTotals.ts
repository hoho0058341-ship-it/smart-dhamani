import type { Warranty } from '../types/warranty';
import { isTransferredOut } from './warrantyLogic';

/**
 * «قيمة المشتريات» — total purchase value of the user's saved
 * warranties/invoices, summed from the price already stored on each
 * warranty (manual entry, merchant issuance, or ZATCA-extracted total).
 *
 * Inclusion rules intentionally mirror computeDashboardStats so the
 * dashboard card never disagrees with the other dashboard numbers:
 *  - warranties the consumer rejected are excluded entirely;
 *  - warranties transferred OUT to a new owner are excluded (their
 *    value left the seller's portfolio);
 *  - a warranty with no usable recorded price (empty, non-numeric, or
 *    zero/negative) is NOT silently counted as 0 SAR of purchases —
 *    it is reported separately in `unpricedCount` so the UI can say
 *    «لا تشمل ضمانات بدون سعر مسجل» instead of understating quietly.
 */
export interface PurchaseTotals {
  /** Sum of recorded prices, in SAR, rounded to 2 decimals. */
  total: number;
  /** Warranties included in the total because they carry a price. */
  pricedCount: number;
  /** Included-scope warranties with no recorded price (excluded from total). */
  unpricedCount: number;
}

/** Parse a stored warranty price (decimal string in SAR). Returns null when there is no usable price. */
export function parseWarrantyPrice(price: string | null | undefined): number | null {
  if (price == null) return null;
  const raw = String(price).trim();
  if (!raw) return null;
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

export function computePurchaseTotals(
  warranties: Array<Pick<Warranty, 'price' | 'consumerAcceptanceStatus' | 'transferredOut'>>
): PurchaseTotals {
  let total = 0;
  let pricedCount = 0;
  let unpricedCount = 0;
  for (const w of warranties) {
    if (w.consumerAcceptanceStatus === 'rejected') continue;
    if (isTransferredOut(w)) continue;
    const value = parseWarrantyPrice(w.price);
    if (value == null) {
      unpricedCount += 1;
    } else {
      total += value;
      pricedCount += 1;
    }
  }
  return { total: Math.round(total * 100) / 100, pricedCount, unpricedCount };
}
