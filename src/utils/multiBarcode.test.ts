import assert from 'node:assert/strict';
import test from 'node:test';
import { selectInvoiceAndSerials, MAX_SERIAL_PRODUCTS } from './multiBarcode';

const ZATCA_QR =
  'AQxt2KfZhNmE2KjZhtmK2Kkg2YTZhNiz2KfZhNmG2KkCDjMwMDEyMzQ1NjcwMDAwMwMUMjAyNi0xMi0yOVQxMDozMDowMFoEBTMyMjAuMDAFBTQyMC4wMA==';

test('invoice photo: QR for invoice data, both serials become products', () => {
  // Test invoice 1 (electronics, two products) as detected in one photo.
  const sel = selectInvoiceAndSerials([
    { rawValue: '356789012345678', format: 'code_128' },
    { rawValue: ZATCA_QR, format: 'qr_code' },
    { rawValue: 'ANK-TEST-2026-002', format: 'code_128' },
  ]);
  assert.equal(sel.qrText, ZATCA_QR);
  assert.deepEqual(sel.serials, ['356789012345678', 'ANK-TEST-2026-002']);
});

test('auto-parts invoice: one serial, QR total stays the invoice source', () => {
  const sel = selectInvoiceAndSerials([
    { rawValue: ZATCA_QR, format: 'qr_code' },
    { rawValue: 'BAT-TEST-2026-777', format: 'code_39' },
  ]);
  assert.equal(sel.qrText, ZATCA_QR);
  assert.deepEqual(sel.serials, ['BAT-TEST-2026-777']);
});

test('EAN product codes, URLs and Base64 are never serials', () => {
  const sel = selectInvoiceAndSerials([
    { rawValue: '6291041500213', format: 'ean_13' },
    { rawValue: 'https://example.com/x', format: 'code_128' },
    { rawValue: ZATCA_QR, format: 'code_128' },
    { rawValue: 'A'.repeat(31), format: 'code_39' },
  ]);
  assert.equal(sel.qrText, '');
  assert.deepEqual(sel.serials, []);
});

test('duplicate serials collapse and the product cap holds', () => {
  const codes = [
    { rawValue: 'SN-1', format: 'code_128' },
    { rawValue: 'sn-1', format: 'code_128' },
    ...Array.from({ length: 20 }, (_, i) => ({
      rawValue: `SN-${100 + i}`,
      format: 'code_128',
    })),
  ];
  const sel = selectInvoiceAndSerials(codes);
  assert.equal(sel.serials.length, MAX_SERIAL_PRODUCTS);
  assert.equal(sel.serials[0], 'SN-1');
});

test('no codes means no invented invoice or serials', () => {
  assert.deepEqual(selectInvoiceAndSerials([]), { qrText: '', serials: [] });
});
