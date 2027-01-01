import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/**
 * Regression guard for Hassan's rule (2027-01-01, v120): every collapsible
 * card/panel in the app starts CLOSED on entry — the header (title + total)
 * shows, and details open only on tap. In v119 the «قيمة المشتريات» card
 * shipped expanded by default (`useState(true)`), which he rejected.
 *
 * This test pins the default state of every collapsible panel that exists
 * today so none of them silently regresses to open-by-default.
 */

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(here, rel), 'utf8');

const dashboardSrc = read('../components/DashboardView.tsx');
const rightsSrc = read('../components/ConsumerRightsView.tsx');
const promoSrc = read('../components/PromoVideoView.tsx');
const updateItemSrc = read('../components/AppUpdateMenuItem.tsx');
const warrantiesSrc = read('../components/WarrantiesView.tsx');

test('purchase-value card starts collapsed, header keeps title + total', () => {
  assert.match(
    dashboardSrc,
    /const \[purchaseExpanded, setPurchaseExpanded\] = useState\(false\)/
  );
  assert.doesNotMatch(
    dashboardSrc,
    /const \[purchaseExpanded, setPurchaseExpanded\] = useState\(true\)/
  );
  // The header button (visible while collapsed) carries the total.
  assert.match(dashboardSrc, /formatSAR\(purchaseDetails\.total\)/);
  // Details still render only when expanded.
  assert.match(dashboardSrc, /\{purchaseExpanded && \(/);
});

test('consumer-rights accordion starts fully closed', () => {
  assert.match(rightsSrc, /const \[openId, setOpenId\] = useState<string>\(''\)/);
  assert.doesNotMatch(rightsSrc, /useState<string>\('return-7'\)/);
});

test('promo transcript panel starts closed', () => {
  assert.match(
    promoSrc,
    /const \[showTranscript, setShowTranscript\] = useState<boolean>\(false\)/
  );
});

test('already-closed panels stay closed by default', () => {
  // App-update menu item
  assert.match(
    updateItemSrc,
    /const \[expanded, setExpanded\] = useState\(false\)/
  );
  // Store groups in the warranties view start as an empty (closed) set
  assert.match(
    warrantiesSrc,
    /const \[expandedStores, setExpandedStores\] = useState<Set<string>>\(new Set\(\)\)/
  );
});
