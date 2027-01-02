import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/**
 * Regression guard for Hassan's 2027-01-01 report on v121: he opened
 * «تفاصيل الضمان والسجل الرقابي» (WarrantyDetailModal) for a
 * merchant-issued, accepted laptop warranty and asked «فين مكتوب
 * المالك الاول؟» — the owner-order badge shipped on the card, the
 * grouped view and the device page, but NOT in this details modal.
 * Render proof (headless Chromium, exact case): card=1 badge,
 * device page=2, details modal=0 before the fix.
 *
 * This test pins the badge inside WarrantyDetailModal (header status
 * row AND next to «مقبول وموثّق» in the acceptance banner) and pins
 * the scroll fix (min-h-0 + bottom padding) that keeps the warranty
 * duration text from being clipped under the footer bar.
 */

const here = dirname(fileURLToPath(import.meta.url));
const modalSrc = readFileSync(
  join(here, '../components/WarrantyDetailModal.tsx'),
  'utf8'
);

test('details modal computes the owner order from the documented transfer record', () => {
  assert.match(modalSrc, /import \{ ownerBadgeText, ownerOrderOf, showsOwnerOrder \} from '\.\.\/utils\/ownerOrder';/);
  assert.match(modalSrc, /const ownerOrder = ownerOrderOf\(warranty\);/);
  // v127: the badge is additionally gated on the warranty not being a service.
  assert.match(modalSrc, /const showOwnerBadge = showsOwnerOrder\(warranty\);/);
});

test('details modal renders the owner badge next to «مقبول وموثّق» in the acceptance banner', () => {
  const bannerIdx = modalSrc.indexOf('مقبول وموثّق');
  assert.notEqual(bannerIdx, -1, 'acceptance banner text must exist');
  const after = modalSrc.slice(bannerIdx, bannerIdx + 1200);
  assert.match(after, /ownerBadgeText\(ownerOrder, lang === 'ar' \? 'ar' : 'en'\)/);
});

test('details modal also renders the owner badge in the header status row', () => {
  const occurrences = modalSrc.split('ownerBadgeText(ownerOrder').length - 1;
  assert.ok(occurrences >= 2, `expected >=2 badge renders, found ${occurrences}`);
  // Hidden once the warranty has been transferred out, matching the card;
  // v127: also hidden for service warranties (showOwnerBadge gate).
  assert.match(modalSrc, /\{!transferredOut && showOwnerBadge && \(\s*<span className="inline-flex items-center gap-1 rounded-full bg-\[#fdf6e0\]/);
});

test('details modal scroll area can shrink (min-h-0) and clears the footer (extra bottom padding)', () => {
  assert.match(modalSrc, /className="min-h-0 flex-1 overflow-y-auto p-5 pb-9"/);
});
