import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import type { Warranty } from '../types/warranty';
import { isServiceWarranty, showsOwnerOrder } from './ownerOrder';
import { buildAcceptedIssuedWarranty, buildTransferredWarranty } from './transferClaim';
import type { SharedTransferRecord } from './transferClaim';
import { issueAndSendWarranty } from '../services/warrantyTransferService';
import type { MerchantSettings, PortalSession } from '../types/warranty';

/**
 * v127 (Hassan, 2027-01-02): «اخفي خانة المالك عن ضمانات الخدمات بس».
 * Owner order («المالك الأول/الثاني») is an anti-fraud trail for
 * resalable products; a service warranty (تغيير زيت / صيانة) has no
 * ownership chain, so every owner-order display hides for it — and
 * ONLY for it. The signal is the per-warranty `warrantyKind` chosen by
 * the merchant at issuance ('product' | 'service'); the pre-v127
 * `category` field is a product category (a car part and an oil change
 * share 'سيارات ومركبات'), so it can never mark a service. A missing
 * field means 'product', so all existing warranties are unchanged.
 */

function warranty(partial: Partial<Warranty>): Warranty {
  return {
    id: 'w1',
    product: 'تغيير زيت',
    brand: '',
    store: 'سي أويل',
    invoice: 'DHM-2027-0100',
    purchase: '2027-01-02',
    months: 6,
    price: '250',
    category: 'سيارات ومركبات',
    notes: '',
    createdAt: '2027-01-02T00:00:00.000Z',
    ...partial,
  } as Warranty;
}

test('service warranty is detected; product and legacy are not services', () => {
  assert.equal(isServiceWarranty(warranty({ warrantyKind: 'service' })), true);
  assert.equal(isServiceWarranty(warranty({ warrantyKind: 'product' })), false);
  // Legacy warranty without the field (everything issued before v127).
  assert.equal(isServiceWarranty(warranty({})), false);
  assert.equal(isServiceWarranty(undefined), false);
  assert.equal(isServiceWarranty(null), false);
});

test('showsOwnerOrder hides the badge for services only', () => {
  assert.equal(showsOwnerOrder(warranty({ warrantyKind: 'service' })), false);
  assert.equal(showsOwnerOrder(warranty({ warrantyKind: 'product' })), true);
  assert.equal(showsOwnerOrder(warranty({})), true);
});

function record(snapshot: Warranty, issued: boolean): SharedTransferRecord {
  return {
    code: 'DHM-TR-TEST1234',
    warrantyId: snapshot.id,
    warrantySnapshot: snapshot,
    fromOwner: issued ? 'متجر' : 'حسن',
    originalInvoiceFingerprint: 'fp',
    createdAt: '2027-01-02T00:00:00.000Z',
    expiresAt: '2027-02-01T00:00:00.000Z',
    claimed: false,
  } as SharedTransferRecord;
}

test('service kind travels through merchant-issued acceptance', () => {
  const snapshot = warranty({ issuedByMerchant: true, warrantyKind: 'service' });
  const copy = buildAcceptedIssuedWarranty(record(snapshot, true), '0500000000', '2027-01-02T01:00:00.000Z', 'w2');
  assert.equal(copy.warrantyKind, 'service');
  assert.equal(showsOwnerOrder(copy), false);
});

test('service kind travels through a peer transfer (badge stays hidden for the buyer)', () => {
  const snapshot = warranty({ warrantyKind: 'service' });
  const copy = buildTransferredWarranty(record(snapshot, false), 'المشتري', '2027-01-03T00:00:00.000Z', 'w3', '');
  assert.equal(copy.warrantyKind, 'service');
  assert.equal(showsOwnerOrder(copy), false);
});

test('legacy snapshot without the field stays a product after acceptance and transfer', () => {
  const snapshot = warranty({ issuedByMerchant: true });
  const accepted = buildAcceptedIssuedWarranty(record(snapshot, true), '0500000000', '2027-01-02T01:00:00.000Z', 'w4');
  assert.equal(accepted.warrantyKind, undefined);
  assert.equal(showsOwnerOrder(accepted), true);
  const transferred = buildTransferredWarranty(record(warranty({}), false), 'المشتري', '2027-01-03T00:00:00.000Z', 'w5', '');
  assert.equal(transferred.warrantyKind, undefined);
  assert.equal(showsOwnerOrder(transferred), true);
});

const merchantSession = {
  role: 'merchant',
  merchantName: 'سي أويل',
  merchantCR: '1010101010',
} as PortalSession;

const merchantSettings = {
  vatNumber: '310122393500003',
  supportPhone: '0555555555',
  city: 'مكة المكرمة',
  address: '',
  defaultWarrantyMonths: 6,
  autoReturnWindowDays: 0,
  autoNotifyOnIssue: false,
} as unknown as MerchantSettings;

function issue(warrantyKind?: 'product' | 'service') {
  return issueAndSendWarranty({
    merchantSession,
    merchantSettings,
    existingWarranties: [],
    input: {
      consumerPhone: '0512345678',
      product: 'تغيير زيت',
      invoice: `INV-${Math.random().toString(36).slice(2, 8)}`,
      months: 6,
      category: 'سيارات ومركبات',
      warrantyKind,
      price: '250',
      brand: '',
    },
  });
}

test('portal issuance saves warrantyKind service when the merchant picks خدمة', () => {
  const result = issue('service');
  assert.equal(result.ok, true);
  assert.equal(result.warranty?.warrantyKind, 'service');
  assert.equal(showsOwnerOrder(result.warranty!), false);
});

test('portal issuance defaults to product when the merchant does not pick خدمة', () => {
  const result = issue(undefined);
  assert.equal(result.ok, true);
  assert.equal(result.warranty?.warrantyKind, 'product');
  assert.equal(showsOwnerOrder(result.warranty!), true);
});

/* ---- Source pins: every owner-order surface is gated on showsOwnerOrder ---- */

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(here, rel), 'utf8');

test('card and grouped-view badges are gated', () => {
  assert.match(read('../components/WarrantyCard.tsx'), /!transferredOut && showsOwnerOrder\(warranty\) && \(/);
  assert.match(read('../components/WarrantiesView.tsx'), /!isTransferredOut\(warranty\) && showsOwnerOrder\(warranty\) && \(/);
});

test('device page header badge and ownership section are gated', () => {
  const src = read('../components/DevicePageModal.tsx');
  assert.match(src, /\{showsOwnerOrder\(warranty\) && \(\s*<span className="inline-flex items-center gap-1 rounded-full bg-\[#d4a63a\]/);
  assert.match(src, /\{showsOwnerOrder\(warranty\) && \(\s*<section className="mb-3 rounded-2xl border border-\[#e3efe8\] p-3\.5">\s*<h3[^>]*>\s*<Users/);
});

test('acceptance screen ownership box is gated, product photo is not', () => {
  const src = read('../components/IncomingWarrantyModal.tsx');
  assert.match(src, /const showOwner = showsOwnerOrder\(warranty\);/);
  assert.match(src, /\{showOwner && \(\s*<div className="flex items-start gap-2 rounded-2xl border border-\[#d4a63a\]\/60 bg-\[#fdf6e0\]/);
});

test('pending list never receives an owner order for a service warranty', () => {
  const src = read('../App.tsx');
  assert.match(src, /ownerOrder: snapshot && showsOwnerOrder\(snapshot\) \? ownerOrderOf\(snapshot\) : undefined,/);
  assert.match(src, /ownerOrder: showsOwnerOrder\(w\) \? ownerOrderOf\(w\) : undefined,/);
});

test('merchant portal form offers the منتج/خدمة choice and passes it to issuance', () => {
  const src = read('../components/merchant/MerchantWarrantiesTab.tsx');
  assert.match(src, /id="issue-kind"/);
  assert.match(src, /warrantyKind: issueKind,/);
});
