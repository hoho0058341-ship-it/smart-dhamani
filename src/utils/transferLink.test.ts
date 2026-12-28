import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTransferAcceptUrl,
  buildWhatsAppTransferUrl,
  parseTransferCodeFromUrl,
} from './transferLink';

test('builds accept url with code param', () => {
  assert.equal(
    buildTransferAcceptUrl('DHM-TR-2026-ABCD1234'),
    'https://hoho0058341-ship-it.github.io/smart-dhamani/?t=DHM-TR-2026-ABCD1234'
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
