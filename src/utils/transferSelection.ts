import type { Warranty } from '../types/warranty';
import { isTransferredOut } from './warrantyLogic';

const UNSPECIFIED = new Set(['', 'غير محدد', 'unspecified', '—', '-']);

function norm(value?: string | null): string {
  return String(value ?? '').trim().toLowerCase();
}

/**
 * Products saved from the same invoice (multi-product save): same
 * invoice number + store + purchase date, or the same invoice
 * fingerprint when present. Only still-owned products can be chosen
 * for transfer; the clicked product is always included first.
 */
export function sameInvoiceSiblings(warranties: Warranty[], target: Warranty): Warranty[] {
  const invoice = norm(target.invoice);
  const fingerprint = norm(target.invoiceFingerprint);
  const siblings = warranties.filter((w) => {
    if (w.id === target.id) return true;
    if (isTransferredOut(w)) return false;
    if (w.consumerAcceptanceStatus === 'rejected') return false;
    if (fingerprint && norm(w.invoiceFingerprint) === fingerprint) return true;
    if (UNSPECIFIED.has(invoice)) return false;
    return (
      norm(w.invoice) === invoice &&
      norm(w.store) === norm(target.store) &&
      norm(w.purchase) === norm(target.purchase)
    );
  });
  // Clicked product first (the default choice), rest in list order.
  return [
    ...siblings.filter((w) => w.id === target.id),
    ...siblings.filter((w) => w.id !== target.id),
  ];
}
