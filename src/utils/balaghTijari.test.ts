import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BALAGH_TIJARI_OFFICIAL_URL,
  BALAGH_TIJARI_PACKAGE,
  getBalaghTijariHref,
} from './balaghTijari';

test('Android opens the installed Balagh Tijari app by its official package', () => {
  const href = getBalaghTijariHref(
    'Mozilla/5.0 (Linux; Android 14; HONOR Magic V5) AppleWebKit/537.36'
  );
  assert.ok(href.startsWith('intent:#Intent;'));
  assert.ok(href.includes(`package=${BALAGH_TIJARI_PACKAGE};`));
  assert.ok(href.includes('action=android.intent.action.MAIN;'));
  assert.ok(href.includes('category=android.intent.category.LAUNCHER;'));
});

test('Android falls back to the ministry official page when app is missing', () => {
  const href = getBalaghTijariHref('Android');
  assert.ok(
    href.includes(
      `S.browser_fallback_url=${encodeURIComponent(BALAGH_TIJARI_OFFICIAL_URL)};end`
    )
  );
  assert.equal(BALAGH_TIJARI_OFFICIAL_URL, 'https://mc.gov.sa/C-app');
  assert.equal(BALAGH_TIJARI_PACKAGE, 'sa.gov.mc.balaghtejari');
});

test('non-Android goes to the ministry official page', () => {
  assert.equal(
    getBalaghTijariHref('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)'),
    BALAGH_TIJARI_OFFICIAL_URL
  );
  assert.equal(getBalaghTijariHref(''), BALAGH_TIJARI_OFFICIAL_URL);
});
