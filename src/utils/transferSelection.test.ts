import assert from 'node:assert/strict';
import test from 'node:test';
import { sameInvoiceSiblings } from './transferSelection';
import { markTransferredOut } from './warrantyLogic';
import { buildTransferredWarranty } from './transferClaim';
import type { PendingTransferRecord, Warranty } from '../types/warranty';

function card(partial: Partial<Warranty>): Warranty {
  return {
    id: 'x', product: 'منتج', brand: 'B', store: 'متجر النور للإلكترونيات والجوالات',
    invoice: 'INV-TEST-2026-1001', purchase: '2026-12-29', months: 24,
    price: '0', category: 'إلكترونيات', notes: '', createdAt: '2026-12-29',
    invoiceFingerprint: 'fp-same-invoice',
    ...partial,
  } as Warranty;
}

const phone = card({ id: 'w-phone', product: 'جوال ذكي', serialNumber: '356789012345678', price: '2600' });
const buds = card({ id: 'w-buds', product: 'سماعة لاسلكية', serialNumber: 'AUD-TEST-2026-002', price: '200' });
const other = card({ id: 'w-other', product: 'شاشة', invoice: 'INV-9', invoiceFingerprint: 'fp-other' });

test('same-invoice siblings: both products, clicked first, others excluded', () => {
  const list = sameInvoiceSiblings([buds, other, phone], phone);
  assert.deepEqual(list.map((w) => w.id), ['w-phone', 'w-buds']);
});

test('transferring the phone only: earbuds stay active with seller, buyer gets phone only', () => {
  const rec: PendingTransferRecord = {
    code: 'DHM-TR-2026-TESTCODE12', warrantyId: phone.id, warrantySnapshot: phone,
    fromOwner: 'حسن', originalInvoiceFingerprint: 'fp-same-invoice',
    createdAt: '2026-12-29T08:00:00.000Z', expiresAt: '2026-12-30T08:00:00.000Z',
    claimed: true, claimedBy: 'مشتري', claimedByUid: 'buyer-uid',
    claimedAt: '2026-12-29T09:00:00.000Z',
  };
  const seller = markTransferredOut([phone, buds], [rec], 'seller-uid');
  assert.equal(seller.find((w) => w.id === 'w-phone')?.transferredOut, true);
  assert.equal(seller.find((w) => w.id === 'w-buds')?.transferredOut, undefined);

  const buyerCopy = buildTransferredWarranty(rec, 'مشتري', '2026-12-29T09:00:00.000Z', 'w-new', 'note');
  assert.equal(buyerCopy.product, 'جوال ذكي');
  assert.equal(buyerCopy.serialNumber, '356789012345678');
});

test('unclaimed / expired / cancelled code moves nothing', () => {
  const base: PendingTransferRecord = {
    code: 'DHM-TR-2026-TESTCODE12', warrantyId: phone.id, warrantySnapshot: phone,
    fromOwner: 'حسن', originalInvoiceFingerprint: 'fp-same-invoice',
    createdAt: '2026-12-29T08:00:00.000Z', expiresAt: '2026-12-30T08:00:00.000Z',
    claimed: false,
  };
  // Creating a code, letting it expire, or cancelling it (record
  // removed) must never mark any seller card.
  assert.equal(markTransferredOut([phone, buds], [base], 'seller-uid')[0].transferredOut, undefined);
  assert.equal(markTransferredOut([phone, buds], [], 'seller-uid')[1].transferredOut, undefined);
});

test('legacy duplicate ids: only the snapshot-matching card moves', () => {
  const dupPhone = { ...phone, id: 'w-dup' };
  const dupBuds = { ...buds, id: 'w-dup' };
  const rec: PendingTransferRecord = {
    code: 'DHM-TR-2026-TESTCODE12', warrantyId: 'w-dup', warrantySnapshot: dupPhone,
    fromOwner: 'حسن', originalInvoiceFingerprint: 'fp-same-invoice',
    createdAt: '2026-12-29T08:00:00.000Z', expiresAt: '2026-12-30T08:00:00.000Z',
    claimed: true, claimedByUid: 'buyer-uid', claimedAt: '2026-12-29T09:00:00.000Z',
  };
  const seller = markTransferredOut([dupBuds, dupPhone], [rec], 'seller-uid');
  assert.equal(seller.filter((w) => w.transferredOut).length, 1);
  assert.equal(seller[1].transferredOut, true);
  assert.equal(seller[0].transferredOut, undefined);
});
