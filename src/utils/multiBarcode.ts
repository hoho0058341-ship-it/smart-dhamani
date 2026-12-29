// Multi-barcode selection for a full invoice photo.
//
// One photo can hold the ZATCA invoice QR plus a linear barcode per
// product (phone IMEI, earbuds serial, battery serial...). The invoice
// data (store, date, VAT number, total, VAT) comes from the QR only;
// every valid linear serial becomes its own product card on the same
// invoice. EAN product codes, URLs and Base64 payloads are never serials.

import { isValidSerialBarcode } from './serialBarcode';

export interface DetectedCode {
  rawValue: string;
  /** BarcodeDetector format, e.g. 'qr_code', 'code_128', 'code_39', 'ean_13'. */
  format?: string;
}

/** Reasonable cap so a noisy photo cannot create dozens of cards. */
export const MAX_SERIAL_PRODUCTS = 10;

const SERIAL_FORMATS = new Set(['code_128', 'code_39']);

export interface InvoiceCodeSelection {
  /** The QR payload (ZATCA / transfer / smart warranty), '' when absent. */
  qrText: string;
  /** Valid, de-duplicated serials in detection order. */
  serials: string[];
}

export function selectInvoiceAndSerials(codes: DetectedCode[]): InvoiceCodeSelection {
  let qrText = '';
  const serials: string[] = [];
  const seen = new Set<string>();

  for (const code of codes) {
    const value = (code.rawValue || '').trim();
    if (!value) continue;
    const format = (code.format || '').toLowerCase();

    if (format === 'qr_code' || format === 'data_matrix' || format === 'aztec' || format === 'pdf417') {
      // First QR wins; later QRs on the same photo are not invoice data.
      if (!qrText) qrText = value;
      continue;
    }
    // Only linear device/box barcodes can be serials. EAN/UPC product
    // codes and anything else are ignored here, and the v77 serial
    // filter still applies (rejects Base64, URLs and >30 chars).
    if (!SERIAL_FORMATS.has(format)) continue;
    if (!isValidSerialBarcode(value)) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (serials.length < MAX_SERIAL_PRODUCTS) serials.push(value);
  }

  return { qrText, serials };
}
