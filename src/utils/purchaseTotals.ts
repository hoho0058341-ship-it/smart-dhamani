import type { Warranty } from '../types/warranty';
import { isTransferredOut } from './warrantyLogic';

/**
 * «قيمة المشتريات» — purchase-value accounting for the user's saved
 * warranties/invoices, summed from the price already stored on each
 * warranty (manual entry, merchant issuance, or ZATCA-extracted total).
 *
 * ONE shared validity rule for a stored price (v119, mirrored in the
 * merchant app): the value must be a clean number (commas and the
 * «ر.س» / SAR suffix are stripped), positive, and no more than
 * MAX_PLAUSIBLE_PRICE_SAR. The cap exists because the merchant app
 * used to store `price` as free text with no validation, so a
 * non-price digit string (a Saudi mobile number, 5000584291) once
 * landed in the field and inflated a merchant total to
 * 5,000,584,291 SAR. Anything above the cap is not a plausible single
 * consumer purchase inside this app's scope (electronics/appliances),
 * so it is excluded from every total and counted separately as an
 * implausible value — never silently summed, never silently zeroed.
 *
 * Invoice de-duplication (v119): multi-device invoice scans used to
 * copy the WHOLE ZATCA invoice total onto every product card of the
 * same invoice, so one 3-device invoice of 3,000 SAR summed as
 * 9,000 SAR. When summing, warranties are grouped by
 * (store + invoice number); several warranties on the same invoice
 * carrying the EXACT same price are that inherited invoice total and
 * are counted ONCE, while genuinely different prices on the same
 * invoice (real line items) are all summed. Merged cards still count
 * as counted warranties in `pricedCount`; only their value is not
 * repeated.
 *
 * Inclusion scope mirrors computeDashboardStats so the dashboard card
 * never disagrees with the other dashboard numbers:
 *  - warranties the consumer rejected are excluded entirely;
 *  - warranties transferred OUT to a new owner are excluded (their
 *    value left the seller's portfolio);
 *  - a warranty with no usable recorded price is NOT silently
 *    counted as 0 SAR — it is reported in `unpricedCount`.
 */

/** Highest plausible single purchase price in SAR (see header). */
export const MAX_PLAUSIBLE_PRICE_SAR = 1_000_000;

export type WarrantyPriceClass =
  | { kind: 'valid'; value: number }
  | { kind: 'unpriced' }
  | { kind: 'implausible'; value: number };

/**
 * Classify a stored warranty price under the shared validity rule.
 * Returns 'unpriced' when there is no clean usable number at all
 * (empty, non-numeric, zero/negative) and 'implausible' when a clean
 * positive number exceeds the plausible-purchase cap.
 */
export function classifyWarrantyPrice(price: string | null | undefined): WarrantyPriceClass {
  if (price == null) return { kind: 'unpriced' };
  const cleaned = String(price)
    .replace(/,/g, '')
    .replace(/ر\.?\s?س/g, '')
    .replace(/sar/gi, '')
    .trim();
  if (!cleaned) return { kind: 'unpriced' };
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return { kind: 'unpriced' };
  const value = Number.parseFloat(cleaned);
  if (!Number.isFinite(value) || value <= 0) return { kind: 'unpriced' };
  if (value > MAX_PLAUSIBLE_PRICE_SAR) return { kind: 'implausible', value };
  return { kind: 'valid', value };
}

/** Parse a stored warranty price (decimal string in SAR). Returns null when there is no usable valid price. */
export function parseWarrantyPrice(price: string | null | undefined): number | null {
  const c = classifyWarrantyPrice(price);
  return c.kind === 'valid' ? c.value : null;
}

export interface PurchaseTotals {
  /** Sum of recorded prices, in SAR, rounded to 2 decimals (invoice-de-duplicated, cap applied). */
  total: number;
  /** Warranties included in the total because they carry a valid price (merged duplicates included). */
  pricedCount: number;
  /** Included-scope warranties not in the total: no recorded price, or an implausible value. */
  unpricedCount: number;
}

export interface PurchaseDetails extends PurchaseTotals {
  /** Warranties excluded for having no recorded price at all. */
  noPriceCount: number;
  /** Warranties excluded because the recorded value is implausible (> cap, e.g. a phone number). */
  implausibleCount: number;
  /** Warranties whose value was merged into an identical same-invoice value (counted once). */
  mergedCount: number;
  /** Average purchase value: total ÷ pricedCount (0 when nothing is priced). */
  average: number;
  /** Total of contributions whose purchase date falls in the current month. */
  thisMonthTotal: number;
  /** Largest single counted purchase, with its product and store. */
  largest: { product: string; store: string; value: number } | null;
}

type DetailsRow = Pick<
  Warranty,
  'price' | 'consumerAcceptanceStatus' | 'transferredOut' | 'store' | 'invoice' | 'purchase' | 'product'
>;

const round2 = (n: number) => Math.round(n * 100) / 100;

export function computePurchaseDetails(
  warranties: DetailsRow[],
  now: Date = new Date()
): PurchaseDetails {
  let pricedCount = 0;
  let noPriceCount = 0;
  let implausibleCount = 0;
  let mergedCount = 0;

  interface Contribution {
    value: number;
    product: string;
    store: string;
    purchase: string;
  }
  const contributions: Contribution[] = [];
  /** (store|invoice) → set of price values already contributed for that invoice. */
  const seenByInvoice = new Map<string, Set<number>>();

  for (const w of warranties) {
    if (w.consumerAcceptanceStatus === 'rejected') continue;
    if (isTransferredOut(w)) continue;
    const c = classifyWarrantyPrice(w.price);
    if (c.kind === 'unpriced') {
      noPriceCount += 1;
      continue;
    }
    if (c.kind === 'implausible') {
      implausibleCount += 1;
      continue;
    }
    pricedCount += 1;
    const value = round2(c.value);
    const invoiceKey = `${String(w.store ?? '').trim().toLowerCase()}|${String(w.invoice ?? '')
      .trim()
      .toLowerCase()}`;
    const hasInvoice = String(w.invoice ?? '').trim().length > 0;
    if (hasInvoice) {
      const seen = seenByInvoice.get(invoiceKey) ?? new Set<number>();
      if (seen.has(value)) {
        // Same invoice, exact same price: the inherited whole-invoice
        // total on a sibling product card — count the value once.
        mergedCount += 1;
        continue;
      }
      seen.add(value);
      seenByInvoice.set(invoiceKey, seen);
    }
    contributions.push({
      value,
      product: String(w.product ?? ''),
      store: String(w.store ?? ''),
      purchase: String(w.purchase ?? ''),
    });
  }

  const total = round2(contributions.reduce((acc, c) => acc + c.value, 0));
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const thisMonthTotal = round2(
    contributions
      .filter((c) => c.purchase.slice(0, 7) === monthKey)
      .reduce((acc, c) => acc + c.value, 0)
  );
  let largest: PurchaseDetails['largest'] = null;
  for (const c of contributions) {
    if (!largest || c.value > largest.value) {
      largest = { product: c.product, store: c.store, value: c.value };
    }
  }
  return {
    total,
    pricedCount,
    unpricedCount: noPriceCount + implausibleCount,
    noPriceCount,
    implausibleCount,
    mergedCount,
    average: pricedCount > 0 ? round2(total / pricedCount) : 0,
    thisMonthTotal,
    largest,
  };
}

export function computePurchaseTotals(
  warranties: Array<Pick<Warranty, 'price' | 'consumerAcceptanceStatus' | 'transferredOut'>>
): PurchaseTotals {
  const d = computePurchaseDetails(
    warranties as DetailsRow[]
  );
  return { total: d.total, pricedCount: d.pricedCount, unpricedCount: d.unpricedCount };
}
