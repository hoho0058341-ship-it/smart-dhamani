import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMerchantWarrantyWhatsAppText,
  buildMerchantWarrantyWhatsAppUrl,
} from './merchantWhatsApp';

const share = {
  product: 'شاشة 55 بوصة',
  store: 'متجر النور',
  invoice: 'INV-1001',
  purchaseDate: '2026-12-01',
  expiryDate: '2028-12-01',
  statusLabel: 'سارية',
};

test('whatsapp warranty message has basic facts', () => {
  const text = buildMerchantWarrantyWhatsAppText(share);
  assert.match(text, /المنشأة: متجر النور/);
  assert.match(text, /المنتج: شاشة 55 بوصة/);
  assert.match(text, /رقم الفاتورة: INV-1001/);
  assert.match(text, /ينتهي الضمان: 2028-12-01/);
  assert.match(text, /الحالة: سارية/);
  assert.doesNotMatch(text, /https?:\/\//);
});

test('whatsapp url is wa.me with encoded text', () => {
  const url = buildMerchantWarrantyWhatsAppUrl(share);
  assert.ok(url.startsWith('https://wa.me/?text='));
  assert.equal(
    decodeURIComponent(url.slice('https://wa.me/?text='.length)),
    buildMerchantWarrantyWhatsAppText(share)
  );
});

test('accept link included only when a real https link is passed', () => {
  const withLink = buildMerchantWarrantyWhatsAppText({
    ...share,
    acceptUrl: 'https://example.com/accept',
  });
  assert.match(withLink, /للقبول والحفظ في حسابك:.*https:\/\/example\.com\/accept/);
  assert.match(withLink, /24 ساعة/);
  const unsafe = buildMerchantWarrantyWhatsAppText({
    ...share,
    acceptUrl: 'javascript:alert(1)',
  });
  assert.doesNotMatch(unsafe, /javascript:/);
});

