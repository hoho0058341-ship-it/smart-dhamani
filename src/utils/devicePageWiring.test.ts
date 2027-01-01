import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/**
 * Regression guard for the v116 emergency (2027-01-01): clicking
 * «صفحة الجهاز» set `devicePageId` state, but the only <DevicePageModal>
 * JSX in App.tsx lived inside the dead `if (false as boolean) { ... }`
 * branch (the disabled MerchantPortalView block), so the modal could
 * never render and the click silently did nothing — from every view.
 *
 * This test proves the modal JSX sits in the LIVE consumer return of
 * renderAppContent (after the dead branch closes), exactly once, and
 * that every view that offers the button actually receives the handler.
 */

const here = dirname(fileURLToPath(import.meta.url));
const appSrc = readFileSync(join(here, '../App.tsx'), 'utf8');
const warrantiesViewSrc = readFileSync(
  join(here, '../components/WarrantiesView.tsx'),
  'utf8'
);

function lineOf(needle: string, from = 0): number {
  const idx = appSrc.indexOf(needle, from);
  assert.notEqual(idx, -1, `expected to find: ${needle}`);
  return appSrc.slice(0, idx).split('\n').length;
}

test('DevicePageModal renders in the live return, not in the dead if(false) branch', () => {
  const deadStart = lineOf('if (false as boolean)');
  // The dead branch's fragment closes with the PrivacyPolicyModal line
  // that precedes the live `return (` of renderAppContent.
  const liveReturn = lineOf('\n    return (\n      <div dir={dir}');
  const modalLine = lineOf('<DevicePageModal');
  assert.ok(
    modalLine > liveReturn,
    `<DevicePageModal> at line ${modalLine} must be after the live return at line ${liveReturn} (dead branch starts at ${deadStart})`
  );
  // Exactly one render site, so no duplicate/dead copy remains.
  assert.equal(appSrc.split('<DevicePageModal').length - 1, 1);
});

test('grouped store view button is wired to a handler App actually passes', () => {
  // WarrantiesView grouped card button calls onOpenDevicePage(warranty)
  assert.match(
    warrantiesViewSrc,
    /onClick=\{\(\) => onOpenDevicePage\(warranty\)\}/
  );
  // App passes the guarded handler into both view instances (v117)
  assert.equal(appSrc.split('onOpenDevicePage={openDevicePage}').length - 1, 2);
});

test('opening an unknown warranty id surfaces a toast instead of silence', () => {
  assert.match(appSrc, /openDevicePage/);
  assert.match(appSrc, /تعذّر فتح صفحة الجهاز/);
});
