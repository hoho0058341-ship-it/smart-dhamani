import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toSharedMaintenanceEntry, withMerchantMaintenance } from './maintenanceRecord';
import type { Claim, Warranty } from '../types/warranty';

const warranty = {
  id: 'consumer-copy-1',
  product: 'مكيف',
  brand: 'Gree',
  store: 'متجر النور',
  invoice: 'INV-9',
  purchase: '2026-01-01',
  months: 24,
  price: '2000',
  category: 'أجهزة منزلية',
  notes: '',
  merchantId: 'uid-merchant',
  serviceHistory: [
    { id: 'own-1', date: '2026-06-01', faultDescription: 'تنظيف فلاتر', status: 'repaired', createdAt: '2026-06-01' },
  ],
  createdAt: '2026-01-01',
} as Warranty;

const claim = { id: 'c-1', warrantyId: 'consumer-copy-1' } as Claim;

test('merchant entry matches by merchantId+invoice despite different local id', () => {
  const entry = toSharedMaintenanceEntry('m-1', {
    action: 'maintenance_added',
    merchantId: 'uid-merchant',
    consumerUid: 'uid-consumer',
    warrantyId: 'merchant-original-9',
    invoice: 'INV-9',
    store: 'متجر النور',
    date: '2026-12-30',
    faultDescription: 'تبديل الضاغط',
    status: 'replaced',
    notes: 'ضمان القطعة سنة',
    createdAt: '2026-12-30T10:00:00.000Z',
  });
  assert.ok(entry);
  const merged = withMerchantMaintenance(warranty, [entry], [claim]);
  assert.equal(merged.serviceHistory?.length, 2);
  assert.equal(merged.serviceHistory?.[0].id, 'm-1');
  assert.equal(merged.serviceHistory?.[0].source, 'merchant');
  assert.equal(merged.auditLog?.[0].action, 'maintenance_added');
  // Stored warranty untouched; re-merge does not duplicate.
  assert.equal(warranty.serviceHistory?.length, 1);
  assert.equal(withMerchantMaintenance(merged, [entry], [claim]).serviceHistory?.length, 2);
});

test('entry for another merchant/invoice never lands in this archive', () => {
  const other = toSharedMaintenanceEntry('m-2', {
    merchantId: 'uid-other', invoice: 'INV-9', store: 'غيره',
    date: '2026-12-30', faultDescription: 'صيانة', status: 'repaired',
    createdAt: '2026-12-30',
  });
  assert.ok(other);
  assert.equal(withMerchantMaintenance(warranty, [other], [claim]), warranty);
  assert.equal(toSharedMaintenanceEntry('m-3', { faultDescription: ' ' }), null);
});
