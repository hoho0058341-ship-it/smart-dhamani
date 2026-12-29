import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeConsumerQRPayload,
  encodeConsumerQRPayload,
  issueAndSendWarranty,
} from './warrantyTransferService';
import type { MerchantSettings, PortalSession } from '../types/warranty';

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
