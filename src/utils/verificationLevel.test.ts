import assert from 'node:assert/strict';
import test from 'node:test';
import type { Warranty } from '../types/warranty';
import {
  applyConfirmDecision,
  buildConfirmPayload,
  canRequestStoreConfirmation,
  generateConfirmationCode,
  isRequestExpired,
  verificationLevel,
  type ManualConfirmRequest,
} from './verificationLevel';

const base = {
  id: 'w1', product: 'ثلاجة', brand: 'LG', store: 'متجر', invoice: 'INV-1',
  purchase: '2026-01-01', months: 12, price: '1000', category: 'أجهزة منزلية',
  notes: '', createdAt: '2026-01-01T00:00:00.000Z',
} as Warranty;

test('verificationLevel', () => {
  // manual entry is never verified
  {
    assert.equal(verificationLevel(base), 'manual');
    assert.equal(verificationLevel({ ...base, verifiedStore: true }), 'manual');
  }
  // zatca requires locked verified decode
  {
    assert.equal(verificationLevel({ ...base, zatcaLocked: true, verificationStatus: 'verified' }), 'zatca');
    assert.equal(verificationLevel({ ...base, verificationStatus: 'verified' }), 'manual');
  }
  // merchant issued needs customer acceptance; store confirmation counts
  {
    assert.equal(verificationLevel({ ...base, issuedByMerchant: true }), 'manual');
    assert.equal(verificationLevel({ ...base, issuedByMerchant: true, consumerAcceptanceStatus: 'accepted' }), 'merchant');
    assert.equal(verificationLevel({ ...base, storeConfirmed: true }), 'merchant');
  }
  // photo is document-backed, warning wins
  {
    assert.equal(verificationLevel({ ...base, receiptMeta: { name: 'a.jpg' } as Warranty['receiptMeta'] }), 'document');
    assert.equal(verificationLevel({ ...base, verificationStatus: 'warning', storeConfirmed: true }), 'warning');
  }
});

test('confirmation request', () => {
  // code is long and prefixed
  {
    const code = generateConfirmationCode((n) => new Uint8Array(n).fill(7));
    assert.match(code, /^DHM-CNF-[A-Z2-9]{16}$/);
  }
  // payload carries warranty data only
  {
    const p = buildConfirmPayload({ ...base, vatNumber: '3000 0000 0000 003', consumerPhone: '+966500000000' });
    assert.equal(p.vatNumber, '300000000000003');
    assert.ok(!JSON.stringify(p).includes('966500000000'));
  }
  // only manual/document warranties can request
  {
    assert.equal(canRequestStoreConfirmation(base), true);
    assert.equal(canRequestStoreConfirmation({ ...base, storeConfirmed: true }), false);
    assert.equal(canRequestStoreConfirmation({ ...base, confirmationStatus: 'pending' }), false);
  }
  // decision applies once to the matching warranty
  {
    const req: ManualConfirmRequest = {
      code: 'DHM-CNF-AAAAAAAAAAAAAAAA', consumerUid: 'u1', warrantyId: 'w1',
      status: 'accepted', targetVat: '', targetPhoneNormalized: '', targetStoreName: 'متجر',
      payload: buildConfirmPayload(base), createdAt: '2026-01-01T00:00:00.000Z',
      expiresAt: '2999-01-01T00:00:00.000Z', decidedByName: 'متجر', decidedAt: '2026-01-02T00:00:00.000Z',
    };
    const out = applyConfirmDecision(base, req);
    assert.equal(out.storeConfirmed, true);
    assert.equal(verificationLevel(out), 'merchant');
    assert.equal(applyConfirmDecision({ ...base, id: 'other' }, req).storeConfirmed, undefined);
    assert.equal(isRequestExpired({ expiresAt: '2020-01-01T00:00:00.000Z' }), true);
  }
});
