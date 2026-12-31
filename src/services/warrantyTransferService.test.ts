import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeConsumerQRPayload,
  encodeConsumerQRPayload,
  issueAndSendWarranty,
  selectIncomingPendingWarranties,
} from './warrantyTransferService';
import type { MerchantSettings, PortalSession, Warranty } from '../types/warranty';

test('personal QR round-trips phone and account id for the cashier', () => {
  const payload = encodeConsumerQRPayload({
    phone: '+966512345678',
    accountId: 'consumer-uid-123',
    name: 'عميل تجريبي',
  });
  assert.ok(payload.startsWith('DHM-USER:'));
  const decoded = decodeConsumerQRPayload(payload);
  assert.equal(decoded?.phone, '0512345678');
  assert.equal(decoded?.accountId, 'consumer-uid-123');
});

test('issuing after scanning personal QR stays pending until customer accepts link', () => {
  const decoded = decodeConsumerQRPayload(
    encodeConsumerQRPayload({ phone: '0512345678', accountId: 'consumer-uid-123' })
  );
  assert.ok(decoded);
  const result = issueAndSendWarranty({
    merchantSession: {
      role: 'merchant',
      merchantName: 'متجر التجربة',
      merchantCR: '1010101010',
    } as PortalSession,
    merchantSettings: {
      vatNumber: '310122393500003',
      supportPhone: '0555555555',
      city: 'الرياض',
      address: 'حي التجربة',
      defaultWarrantyMonths: 24,
      autoReturnWindowDays: 14,
    } as MerchantSettings,
    existingWarranties: [],
    input: {
      consumerPhone: decoded.phone,
      consumerAccountId: decoded.accountId,
      product: 'جهاز تجريبي',
      brand: 'علامة',
      invoice: 'INV-TEST-1',
      months: 24,
      category: 'إلكترونيات',
      price: '1150',
      purchase: '2026-12-29',
    },
  });
  assert.equal(result.ok, true);
  assert.equal(result.warranty?.consumerPhone, '0512345678');
  assert.equal(result.warranty?.issuedToAccountId, 'consumer-uid-123');
  // Not delivered/notified automatically: customer must open accept link.
  assert.equal(result.warranty?.deliveryStatus, 'pending_claim');
  assert.equal(result.warranty?.consumerAcceptanceStatus, 'pending_acceptance');
  assert.equal(result.deliveredImmediately, false);
  assert.ok(result.warranty?.claimCode?.startsWith('DHM-ISS-'));
});

test('merchant issuance with every optional field empty succeeds with defaults', () => {
  const base = {
    merchantSession: { role: 'merchant', merchantName: 'متجر قطع غيار', merchantCR: '1010' } as PortalSession,
    merchantSettings: { vatNumber: '310122393500003', defaultWarrantyMonths: 12, autoReturnWindowDays: 0 } as MerchantSettings,
    existingWarranties: [],
  };
  const result = issueAndSendWarranty({
    ...base,
    input: {
      consumerPhone: '0512345678', product: '', brand: '', invoice: '', months: 0,
      category: 'أخرى', price: '', serialNumber: '', partNumber: '', storePhone: '',
    },
  });
  assert.equal(result.ok, true);
  assert.equal(result.warranty?.product, 'منتج من فاتورة QR');
  assert.equal(result.warranty?.brand, 'غير محدد');
  assert.equal(result.warranty?.invoice, 'غير محدد');
  assert.equal(result.warranty?.verifiedStore, false);
  assert.equal(result.warranty?.invoiceFingerprint, '');
  // A second product on the same (unspecified) invoice is not a duplicate.
  const second = issueAndSendWarranty({
    ...base,
    existingWarranties: result.warranty ? [result.warranty] : [],
    input: {
      consumerPhone: '0512345678', product: 'فحمات أمامية', brand: '', invoice: '', months: 0,
      category: 'أخرى', price: '', serialNumber: 'SN-2',
    },
  });
  assert.equal(second.ok, true);
  assert.notEqual(second.warranty?.id, result.warranty?.id);
});

test('v83 review list is not filtered by phone format and always contains the clicked card', () => {
  const base = {
    product: 'جوال', brand: 'ابل', store: 'منشأتي', invoice: 'INV-1',
    purchase: '2025-12-29', months: 24, price: '5950', category: 'إلكترونيات',
    notes: '', createdAt: '2025-12-29', issuedByMerchant: true,
    consumerAcceptanceStatus: 'pending_acceptance', consumerPhone: '+966512345678',
  } as unknown as Warranty;
  const a = { ...base, id: 'w-a' } as Warranty;
  const b = { ...base, id: 'w-b', consumerPhone: '0512345678' } as Warranty;
  const accepted = { ...base, id: 'w-c', consumerAcceptanceStatus: 'accepted' } as Warranty;
  assert.deepEqual(selectIncomingPendingWarranties([a, b, accepted]).map((w) => w.id), ['w-a', 'w-b']);
  assert.deepEqual(selectIncomingPendingWarranties([a, accepted], 'w-c').map((w) => w.id), ['w-a']);
  assert.deepEqual(selectIncomingPendingWarranties([], 'missing'), []);
  // Same account in both apps: own merchant-issued record is not incoming.
  const own = { ...base, id: 'w-own', merchantId: 'uid-me' } as unknown as Warranty;
  const other = { ...base, id: 'w-other', merchantId: 'uid-store' } as unknown as Warranty;
  assert.deepEqual(
    selectIncomingPendingWarranties([own, other], null, 'uid-me').map((w) => w.id),
    ['w-other']
  );
});
