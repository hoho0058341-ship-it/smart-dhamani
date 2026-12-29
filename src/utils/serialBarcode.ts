// Serial / IMEI barcode filter.
//
// The serial scanner sits next to invoice QR codes, so it must never accept
// a ZATCA invoice QR (long Base64 TLV), a URL, or any other payload that is
// not a plausible device serial. A real serial is short and uses only
// English letters, digits and dashes.

export const SERIAL_BARCODE_MAX_LENGTH = 30;

export function isValidSerialBarcode(raw: string): boolean {
  const value = raw.trim();
  if (!value || value.length > SERIAL_BARCODE_MAX_LENGTH) return false;
  // Letters, digits and dashes only. This rejects Base64 markers (/ + =),
  // URLs (: / . ? &), spaces and every other symbol in one check.
  if (!/^[A-Za-z0-9-]+$/.test(value)) return false;
  // A run of dashes alone is not a serial.
  return /[A-Za-z0-9]/.test(value);
}
