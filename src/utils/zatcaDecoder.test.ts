import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDraftFromZatca,
  decodeZatcaTLV,
  encodeZatcaTLV,
  generateMinistryComplaintText,
} from './zatcaDecoder';

test('decodeZatcaTLV accurately parses Arabic seller name, VAT, timestamp, and total amount', () => {
  const payload = encodeZatcaTLV([
    { tag: 1, value: 'مكتبة جرير' },
    { tag: 2, value: '300056289500003' },
    { tag: 3, value: '2026-12-20T14:30:00Z' },
    { tag: 4, value: '4599.50' },
    { tag: 5, value: '599.93' },
  ]);

  const decoded = decodeZatcaTLV(payload);
  assert.ok(decoded);
  assert.equal(decoded.sellerName, 'مكتبة جرير');
  assert.equal(decoded.vatNumber, '300056289500003');
  assert.equal(decoded.purchaseDate, '2026-12-20');
  assert.equal(decoded.totalAmount, '4599.50');
  assert.equal(decoded.vatAmount, '599.93');
});

test('decodeZatcaTLV returns null for invalid or non-TLV QR payloads', () => {
  assert.equal(decodeZatcaTLV(''), null);
  assert.equal(decodeZatcaTLV('https://example.com'), null);
  assert.equal(decodeZatcaTLV('not-base64!!!'), null);
});

test('buildDraftFromZatca populates verified draft with extracted store and price', () => {
  const draft = buildDraftFromZatca(
    {
      sellerName: 'شركة إكسترا',
      purchaseDate: '2026-11-15',
      totalAmount: '2899.00',
      vatNumber: '300123456700003',
      decodedTags: [1, 2, 3, 4, 5],
      rawText: 'dummy',
    },
    '2026-12-23'
  );
  assert.equal(draft.store, 'شركة إكسترا');
  assert.equal(draft.price, '2899.00');
  assert.equal(draft.purchase, '2026-11-15');
  assert.equal(draft.verifiedStore, true);
  assert.equal(draft.source, 'zatca_qr');
});

test('generateMinistryComplaintText includes store, product, invoice, serial, and 1900 reference', () => {
  const text = generateMinistryComplaintText({
    store: 'آي ستور الرياض',
    product: 'هاتف آيفون 15 برو',
    invoice: 'INV-2026-1842',
    serialNumber: 'F2LZN8Q0P9',
    purchaseDateFormatted: '12 سبتمبر 2026',
    issue: 'رفض الوكيل صيانة عيب مصنعي في البطارية.',
    customerName: 'محمد السعيد',
  });
  assert.ok(text.includes('1900'));
  assert.ok(text.includes('آي ستور الرياض'));
  assert.ok(text.includes('هاتف آيفون 15 برو'));
  assert.ok(text.includes('INV-2026-1842'));
  assert.ok(text.includes('F2LZN8Q0P9'));
  assert.ok(text.includes('رفض الوكيل صيانة عيب مصنعي'));
});
