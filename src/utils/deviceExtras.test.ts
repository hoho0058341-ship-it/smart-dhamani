import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClaimWhatsAppUrl,
  buildDeviceTimeline,
  computeNewStoreArrivals,
  expiryMilestone,
  parseSeenStoreArrivals,
  relatedOffersForWarranty,
} from './deviceExtras';
import type { Claim, MerchantOffer, Warranty } from '../types/warranty';

test('expiry milestones are graded 30/14/3 with no overlap and no expired alert', () => {
  assert.equal(expiryMilestone(45), null);
  assert.equal(expiryMilestone(30), 30);
  assert.equal(expiryMilestone(15), 30);
  assert.equal(expiryMilestone(14), 14);
  assert.equal(expiryMilestone(4), 14);
  assert.equal(expiryMilestone(3), 3);
  assert.equal(expiryMilestone(0), 3);
  assert.equal(expiryMilestone(-1), null);
});

const warranty = {
  id: 'w1',
  product: 'جوال',
  store: 'متجر أ',
  invoice: 'INV-1',
  storePhone: '0555123456',
  merchantId: 'm-1',
  issuedByMerchant: true,
  serviceHistory: [
    {
      id: 's1',
      date: '2026-12-20',
      faultDescription: 'تغيير شاشة',
      status: 'repaired',
      createdAt: '2026-12-20',
    },
  ],
} as unknown as Warranty;

const claim = {
  id: 'c1',
  warrantyId: 'w1',
  refNumber: 'CLM-1',
  issueDescription: 'الشاشة لا تعمل',
  status: 'under_review',
  merchantStatus: 'in_repair',
  technicalReply: 'تم الاستلام وجارٍ الفحص',
  createdAt: '2026-12-25',
  updatedAt: '2026-12-26',
} as unknown as Claim;

test('device timeline merges claims and service records newest first, with replies', () => {
  const other = { ...claim, id: 'c2', warrantyId: 'w-other' } as Claim;
  const timeline = buildDeviceTimeline(warranty, [claim, other]);
  assert.equal(timeline.length, 2);
  assert.equal(timeline[0].kind, 'claim');
  assert.equal(timeline[0].reply, 'تم الاستلام وجارٍ الفحص');
  assert.equal(timeline[0].refNumber, 'CLM-1');
  assert.equal(timeline[1].kind, 'service');
  assert.equal(timeline[1].description, 'تغيير شاشة');
});

test('new store arrivals: nothing before baseline, only unseen merchant-issued after it', () => {
  const own = { id: 'w2', issuedByMerchant: false } as unknown as Warranty;
  assert.deepEqual(computeNewStoreArrivals([warranty, own], { baselineDone: false, ids: [] }), []);
  const arrivals = computeNewStoreArrivals([warranty, own], { baselineDone: true, ids: ['w-old'] });
  assert.deepEqual(arrivals.map((w) => w.id), ['w1']);
  assert.deepEqual(computeNewStoreArrivals([warranty], { baselineDone: true, ids: ['w1'] }), []);
  assert.deepEqual(parseSeenStoreArrivals('not json'), { baselineDone: false, ids: [] });
  assert.deepEqual(parseSeenStoreArrivals('{"baselineDone":true,"ids":["a"]}'), {
    baselineDone: true,
    ids: ['a'],
  });
});

test('whatsapp claim url targets the saved store phone, else generic share', () => {
  const targeted = buildClaimWhatsAppUrl(warranty, 'العطل: لا يشتغل');
  assert.ok(targeted.startsWith('https://wa.me/966555123456?text='));
  assert.ok(decodeURIComponent(targeted).includes('INV-1'));
  const generic = buildClaimWhatsAppUrl({ ...warranty, storePhone: undefined }, 'x');
  assert.ok(generic.startsWith('https://wa.me/?text='));
});

test('related offers match by merchant uid first, then exact store name', () => {
  const base = {
    status: 'active',
    validUntil: '2027-06-01',
    title: 'عرض',
    promoCode: 'X',
  } as unknown as MerchantOffer;
  const byUid = { ...base, id: 'o1', merchantUid: 'm-1', merchantName: 'اسم آخر' };
  const byName = { ...base, id: 'o2', merchantUid: undefined, merchantName: 'متجر أ' };
  const other = { ...base, id: 'o3', merchantUid: 'm-2', merchantName: 'متجر ب' };
  const expired = { ...base, id: 'o4', merchantUid: 'm-1', validUntil: '2026-01-01' };
  const found = relatedOffersForWarranty(warranty, [byUid, byName, other, expired], '2027-01-01');
  assert.deepEqual(found.map((o) => o.id), ['o1', 'o2']);
});
