import assert from 'node:assert/strict';
import test from 'node:test';
import type { Warranty } from '../types/warranty';
import {
  findExactDuplicateInvoice,
  groupWarrantiesByStore,
  hasWarrantiesFromVat,
  normalizeVatNumber,
} from './storeGrouping';

function w(partial: Partial<Warranty>): Warranty {
  return {
    id: partial.id || 'w1',
    product: 'منتج',
    brand: 'غير محدد',
    store: 'متجر النور',
    invoice: '',
    purchase: '2026-12-29',
    months: 12,
    price: '',
    category: 'electronics',
    notes: '',
    ...partial,
  } as Warranty;
}

const VAT = '300123456700003';

test('grouping by VAT: one store folder, invoices separate, newest first', () => {
  const items = [
    { warranty: w({ id: 'a', vatNumber: VAT, invoice: '1041', purchase: '2026-12-20', product: 'جوال' }) },
    { warranty: w({ id: 'b', vatNumber: VAT, invoice: '1042', purchase: '2026-12-29', product: 'شاشة' }) },
    { warranty: w({ id: 'c', vatNumber: VAT, invoice: '1042', purchase: '2026-12-29', product: 'سماعة' }) },
    { warranty: w({ id: 'd', store: 'متجر آخر', vatNumber: '300765432100003', invoice: '77', purchase: '2026-12-28', product: 'بطارية' }) },
  ];
  const groups = groupWarrantiesByStore(items);
  assert.equal(groups.length, 2);
  const main = groups.find((g) => g.vatNumber === VAT)!;
  assert.equal(main.invoices.length, 2);
  assert.equal(main.productCount, 3);
  assert.equal(main.invoices[0].invoice, '1042');
  assert.deepEqual(main.invoices[0].items.map((i) => i.warranty.id), ['b', 'c']);
  assert.equal(main.invoices[1].invoice, '1041');
});

test('manual invoices without VAT group by exact store name', () => {
  const groups = groupWarrantiesByStore([
    { warranty: w({ id: 'a', store: 'محل الحي', invoice: '1' }) },
    { warranty: w({ id: 'b', store: 'محل الحي', invoice: '2', purchase: '2026-12-30' }) },
    { warranty: w({ id: 'c', store: 'محل ثانٍ', invoice: '3' }) },
  ]);
  assert.equal(groups.length, 2);
  assert.equal(groups.find((g) => g.store === 'محل الحي')!.productCount, 2);
});

test('normalizeVatNumber requires exactly 15 digits', () => {
  assert.equal(normalizeVatNumber('3001 2345 6700 003'), VAT);
  assert.equal(normalizeVatNumber('12345'), '');
  assert.equal(normalizeVatNumber(undefined), '');
});

test('exact duplicate: VAT + QR date/time + total', () => {
  const saved = [w({ id: 'a', vatNumber: VAT, purchase: '2026-12-29', invoiceTime: '14:30', price: '3220' })];
  assert.equal(
    findExactDuplicateInvoice(saved, { vatNumber: VAT, purchase: '2026-12-29', invoiceTime: '14:30', price: '3220.00' })?.id,
    'a'
  );
  // Different time or total is a different invoice from the same store.
  assert.equal(
    findExactDuplicateInvoice(saved, { vatNumber: VAT, purchase: '2026-12-29', invoiceTime: '15:00', price: '3220.00' }),
    undefined
  );
  assert.equal(
    findExactDuplicateInvoice(saved, { vatNumber: VAT, purchase: '2026-12-29', invoiceTime: '14:30', price: '575.00' }),
    undefined
  );
  assert.equal(hasWarrantiesFromVat(saved, VAT), true);
  assert.equal(hasWarrantiesFromVat(saved, '300765432100003'), false);
});
