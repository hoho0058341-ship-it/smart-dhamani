import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTransferAcceptUrl,
  buildWhatsAppTransferUrl,
  parseTransferCodeFromUrl,
  buildIssuedAcceptUrl,
  parseIssuedClaimFromUrl,
  parseIssuedCodeFromUrl,
  buildWhatsAppIssuedUrl,
  buildSmsIssuedUrl,
} from './transferLink';

test('builds accept url with code param', () => {
  assert.equal(
    buildTransferAcceptUrl('DHM-TR-2026-ABCD1234', 'https://example.com/app/'),
    'https://example.com/app/?t=DHM-TR-2026-ABCD1234'
  );
});

test('parses code from search and rejects junk', () => {
  assert.equal(parseTransferCodeFromUrl('?t=dhm-tr-2026-abcd1234'), 'DHM-TR-2026-ABCD1234');
  assert.equal(parseTransferCodeFromUrl('?t=hello'), null);
  assert.equal(parseTransferCodeFromUrl(''), null);
});

test('builds whatsapp share url containing accept link', () => {
  const url = buildWhatsAppTransferUrl('تلفزيون', buildTransferAcceptUrl('DHM-TR-2026-ABCD1234'));
  assert.ok(url.startsWith('https://wa.me/?text='));
  assert.ok(decodeURIComponent(url).includes('?t=DHM-TR-2026-ABCD1234'));
});

test('issued accept url carries only the temporary DHM-ISS code', () => {
  const url = buildIssuedAcceptUrl('DHM-ISS-2026-ABCD2345', 'https://example.com/app/');
  assert.equal(url, 'https://example.com/app/?i=DHM-ISS-2026-ABCD2345');
  assert.equal(parseIssuedCodeFromUrl(new URL(url).search), 'DHM-ISS-2026-ABCD2345');
  assert.equal(parseIssuedCodeFromUrl('?i=hello'), null);
  assert.equal(parseIssuedCodeFromUrl('?t=DHM-TR-2026-ABCD1234'), null);
  // Legacy payload links still parse for the review screen.
  assert.equal(parseIssuedClaimFromUrl('?c=DHM-CLAIM:abc123'), 'DHM-CLAIM:abc123');
});

test('issued whatsapp message names the store, 24h, one use', () => {
  const url = buildWhatsAppIssuedUrl('متجر النور', 'تلفزيون', buildIssuedAcceptUrl('DHM-ISS-2026-ABCD2345'));
  const text = decodeURIComponent(url);
  assert.ok(text.includes('فاتورة صادرة من متجر النور'));
  assert.ok(text.includes('24 ساعة'));
  assert.ok(text.includes('مرة واحدة'));
  assert.ok(text.includes('?i=DHM-ISS-2026-ABCD2345'));
});

test('issued whatsapp/sms target the customer with the same one-time link', () => {
  const link = buildIssuedAcceptUrl('DHM-ISS-2026-ABCD2345');
  const wa = buildWhatsAppIssuedUrl('فكرة', 'بطارية', link, 'ar', '+966512345678');
  assert.ok(wa.startsWith('https://wa.me/966512345678?text='));
  assert.ok(decodeURIComponent(wa).includes('?i=DHM-ISS-2026-ABCD2345'));
  const sms = buildSmsIssuedUrl('فكرة', 'بطارية', link, '+966512345678');
  assert.ok(sms.startsWith('sms:+966512345678?&body='));
  assert.ok(decodeURIComponent(sms).includes('24 ساعة'));
  assert.ok(decodeURIComponent(sms).includes('?i=DHM-ISS-2026-ABCD2345'));
});
