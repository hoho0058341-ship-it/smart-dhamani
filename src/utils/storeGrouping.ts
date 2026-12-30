/**
 * Safe store grouping for «ضماناتي»: warranties of the same store are
 * shown inside one store folder, grouped by the 15-digit VAT number
 * (falling back to the exact store name for manual invoices without
 * one). Invoices are never merged — each keeps its own number, date
 * and total, and each product keeps its own independent warranty card
 * (own serial, own claim, own transfer).
 */
import type { Warranty } from '../types/warranty';
import { normalizeDigits } from './ocrFields';

/** Digits-only VAT number, or '' when it is not a full 15-digit number. */
export function normalizeVatNumber(value?: string): string {
  const digits = normalizeDigits(value || '').replace(/\D/g, '');
  return digits.length === 15 ? digits : '';
}

function normalizeStoreName(value?: string): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Store identity: VAT number when present, else the exact store name. */
export function storeGroupKey(warranty: Pick<Warranty, 'vatNumber' | 'store'>): string {
  const vat = normalizeVatNumber(warranty.vatNumber);
  if (vat) return `vat:${vat}`;
  const name = normalizeStoreName(warranty.store);
  return name ? `name:${name}` : 'name:';
}

/**
 * Invoice identity inside a store folder. Same printed invoice number
 * on the same date is one invoice; without a number, the QR date+time
 * identifies it; otherwise the warranty stands alone as its own invoice.
 */
export function invoiceGroupKey(warranty: Warranty): string {
  const invoice = (warranty.invoice || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const date = (warranty.purchase || '').slice(0, 10);
  const unspecified = !invoice || /^(غيرمحدد|UNSPECIFIED|NA|NONE)$/.test(invoice);
  if (!unspecified) return `inv:${invoice}|${date}`;
  if (warranty.invoiceFingerprint) return `fp:${warranty.invoiceFingerprint}`;
  if (date && warranty.invoiceTime) return `qr:${date}T${warranty.invoiceTime}`;
  return `one:${warranty.id}`;
}

export interface StoreInvoiceGroup<T> {
  key: string;
  /** Printed invoice number when known. */
  invoice: string;
  /** Purchase date YYYY-MM-DD of the invoice. */
  purchase: string;
  invoiceTime?: string;
  items: T[];
}

export interface StoreGroup<T> {
  key: string;
  store: string;
  vatNumber: string;
  invoices: Array<StoreInvoiceGroup<T>>;
  productCount: number;
}

export function groupWarrantiesByStore<T extends { warranty: Warranty }>(
  items: T[]
): Array<StoreGroup<T>> {
  const stores = new Map<string, StoreGroup<T>>();
  const invoiceMaps = new Map<string, Map<string, StoreInvoiceGroup<T>>>();

  for (const item of items) {
    const w = item.warranty;
    const key = storeGroupKey(w);
    let group = stores.get(key);
    if (!group) {
      group = {
        key,
        store: (w.store || '').trim(),
        vatNumber: normalizeVatNumber(w.vatNumber),
        invoices: [],
        productCount: 0,
      };
      stores.set(key, group);
      invoiceMaps.set(key, new Map());
    }
    if (!group.store && w.store) group.store = w.store.trim();
    if (!group.vatNumber) group.vatNumber = normalizeVatNumber(w.vatNumber);
    group.productCount += 1;

    const invKey = invoiceGroupKey(w);
    const invMap = invoiceMaps.get(key)!;
    let invoice = invMap.get(invKey);
    if (!invoice) {
      invoice = {
        key: invKey,
        invoice: (w.invoice || '').trim(),
        purchase: (w.purchase || '').slice(0, 10),
        invoiceTime: w.invoiceTime,
        items: [],
      };
      invMap.set(invKey, invoice);
      group.invoices.push(invoice);
    }
    if (!invoice.invoice && w.invoice) invoice.invoice = w.invoice.trim();
    invoice.items.push(item);
  }

  const invoiceStamp = (inv: StoreInvoiceGroup<T>) =>
    `${inv.purchase || ''}T${inv.invoiceTime || ''}`;
  for (const group of stores.values()) {
    group.invoices.sort((a, b) => invoiceStamp(b).localeCompare(invoiceStamp(a)));
  }
  // Stores with the newest invoice first.
  return [...stores.values()].sort((a, b) =>
    invoiceStamp(b.invoices[0]).localeCompare(invoiceStamp(a.invoices[0]))
  );
}

/** True when the user already has warranties from this VAT number. */
export function hasWarrantiesFromVat(
  existing: Warranty[],
  vatNumber?: string
): boolean {
  const vat = normalizeVatNumber(vatNumber);
  if (!vat) return false;
  return existing.some((w) => normalizeVatNumber(w.vatNumber) === vat);
}

/**
 * Exact duplicate guard for a scanned ZATCA invoice: same VAT number +
 * same QR date/time + same total as a saved invoice means this exact
 * invoice is already saved. A different product on the same invoice is
 * handled by the caller (it may still be added to the store folder).
 */
export function findExactDuplicateInvoice(
  existing: Warranty[],
  draft: { vatNumber?: string; purchase?: string; invoiceTime?: string; price?: string }
): Warranty | undefined {
  const vat = normalizeVatNumber(draft.vatNumber);
  const date = (draft.purchase || '').slice(0, 10);
  const total = Number(normalizeDigits(draft.price || '').replace(/,/g, ''));
  if (!vat || !date || !Number.isFinite(total) || total <= 0) return undefined;
  return existing.find((w) => {
    if (normalizeVatNumber(w.vatNumber) !== vat) return false;
    if ((w.purchase || '').slice(0, 10) !== date) return false;
    const savedTotal = Number(normalizeDigits(w.price || '').replace(/,/g, ''));
    if (!Number.isFinite(savedTotal) || Math.abs(savedTotal - total) >= 0.005) return false;
    // When both sides carry the QR time it must match exactly; a saved
    // record without a time still matches on VAT + date + total.
    if (draft.invoiceTime && w.invoiceTime && draft.invoiceTime !== w.invoiceTime) return false;
    return true;
  });
}
