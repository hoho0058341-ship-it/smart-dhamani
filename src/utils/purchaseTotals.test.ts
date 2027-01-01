import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyWarrantyPrice,
  computePurchaseDetails,
  computePurchaseTotals,
  parseWarrantyPrice,
} from './purchaseTotals';

type Row = Parameters<typeof computePurchaseTotals>[0][number];
const row = (price: string, extra: Partial<Row> = {}): Row => ({ price, ...extra });

type DRow = Parameters<typeof computePurchaseDetails>[0][number];
const drow = (price: string, extra: Partial<DRow> = {}): DRow => ({
  price,
  store: '',
  invoice: '',
  purchase: '',
  product: '',
  ...extra,
});

test('parseWarrantyPrice: valid decimal strings parse, junk does not', () => {
  assert.equal(parseWarrantyPrice('1500'), 1500);
  assert.equal(parseWarrantyPrice('249.95'), 249.95);
  assert.equal(parseWarrantyPrice('  300 '), 300);
  assert.equal(parseWarrantyPrice(''), null);
  assert.equal(parseWarrantyPrice('   '), null);
  assert.equal(parseWarrantyPrice(undefined), null);
  assert.equal(parseWarrantyPrice(null), null);
  assert.equal(parseWarrantyPrice('abc'), null);
});

test('no prices at all: total 0 and everything counted as unpriced', () => {
  const r = computePurchaseTotals([row(''), row(''), row('')]);
  assert.equal(r.total, 0);
  assert.equal(r.pricedCount, 0);
  assert.equal(r.unpricedCount, 3);
});

test('empty list: all zeros', () => {
  assert.deepEqual(computePurchaseTotals([]), { total: 0, pricedCount: 0, unpricedCount: 0 });
});

test('multiple prices sum exactly (incl. halalas rounding)', () => {
  const r = computePurchaseTotals([row('1000'), row('250.50'), row('49.50'), row('0.1'), row('0.2')]);
  assert.equal(r.total, 1300.3);
  assert.equal(r.pricedCount, 5);
  assert.equal(r.unpricedCount, 0);
});

test('zero / negative / invalid prices are unpriced, never silent zeros in the sum', () => {
  const r = computePurchaseTotals([row('0'), row('-50'), row('لا يوجد'), row('500')]);
  assert.equal(r.total, 500);
  assert.equal(r.pricedCount, 1);
  assert.equal(r.unpricedCount, 3);
});

test('mixed: priced and unpriced counted separately', () => {
  const r = computePurchaseTotals([row('2000'), row(''), row('750.25')]);
  assert.equal(r.total, 2750.25);
  assert.equal(r.pricedCount, 2);
  assert.equal(r.unpricedCount, 1);
});

test('transferred-out warranties leave the total (value moved to the new owner)', () => {
  const r = computePurchaseTotals([
    row('900'),
    row('4000', { transferredOut: true }),
    row('', { transferredOut: true }),
  ]);
  assert.equal(r.total, 900);
  assert.equal(r.pricedCount, 1);
  assert.equal(r.unpricedCount, 0);
});

test('classifyWarrantyPrice: commas and currency suffix are cleaned', () => {
  assert.deepEqual(classifyWarrantyPrice('1,500'), { kind: 'valid', value: 1500 });
  assert.deepEqual(classifyWarrantyPrice('2,499.95 ر.س'), { kind: 'valid', value: 2499.95 });
  assert.deepEqual(classifyWarrantyPrice('750 SAR'), { kind: 'valid', value: 750 });
  assert.equal(parseWarrantyPrice('1,000,000'), 1_000_000);
});

test('implausible value: a phone-number-like price is excluded, never summed', () => {
  // The exact failure from the merchant screenshot: 5000584291 in `price`.
  assert.equal(classifyWarrantyPrice('5000584291').kind, 'implausible');
  assert.equal(parseWarrantyPrice('5000584291'), null);
  const d = computePurchaseDetails([drow('5000584291'), drow('1000')]);
  assert.equal(d.total, 1000);
  assert.equal(d.pricedCount, 1);
  assert.equal(d.implausibleCount, 1);
  assert.equal(d.noPriceCount, 0);
  assert.equal(d.unpricedCount, 1);
  // And the legacy totals view agrees: the huge value never enters the sum.
  assert.equal(computePurchaseTotals([row('5000584291')]).total, 0);
});

test('cap boundary: exactly 1,000,000 is valid, 1,000,001 is implausible', () => {
  assert.equal(classifyWarrantyPrice('1000000').kind, 'valid');
  assert.equal(classifyWarrantyPrice('1000001').kind, 'implausible');
});

test('same invoice, 3 products with the SAME inherited total: counted once', () => {
  const inv = { store: 'متجر الإلكترونيات', invoice: 'INV-100' };
  const d = computePurchaseDetails([
    drow('3000', { ...inv, product: 'جوال' }),
    drow('3000', { ...inv, product: 'ثلاجة' }),
    drow('3000', { ...inv, product: 'غسالة' }),
  ]);
  assert.equal(d.total, 3000);
  assert.equal(d.pricedCount, 3);
  assert.equal(d.mergedCount, 2);
});

test('same invoice with DIFFERENT line prices: all are summed', () => {
  const inv = { store: 'متجر الإلكترونيات', invoice: 'INV-200' };
  const d = computePurchaseDetails([
    drow('1500', { ...inv, product: 'جوال' }),
    drow('900', { ...inv, product: 'ثلاجة' }),
    drow('600', { ...inv, product: 'غسالة' }),
  ]);
  assert.equal(d.total, 3000);
  assert.equal(d.pricedCount, 3);
  assert.equal(d.mergedCount, 0);
});

test('two DIFFERENT invoices with the same amount: both are summed', () => {
  const d = computePurchaseDetails([
    drow('2000', { store: 'متجر أ', invoice: 'INV-1' }),
    drow('2000', { store: 'متجر ب', invoice: 'INV-2' }),
    drow('2000', { store: 'متجر أ', invoice: 'INV-3' }),
  ]);
  assert.equal(d.total, 6000);
  assert.equal(d.mergedCount, 0);
});

test('same amount on the same invoice number but different stores: both summed', () => {
  const d = computePurchaseDetails([
    drow('2000', { store: 'متجر أ', invoice: 'INV-1' }),
    drow('2000', { store: 'متجر ب', invoice: 'INV-1' }),
  ]);
  assert.equal(d.total, 4000);
  assert.equal(d.mergedCount, 0);
});

test('details: no price is split from implausible, and exclusions keep their reasons', () => {
  const d = computePurchaseDetails([
    drow(''),
    drow('غير رقمي'),
    drow('5000584291'),
    drow('1200'),
  ]);
  assert.equal(d.total, 1200);
  assert.equal(d.noPriceCount, 2);
  assert.equal(d.implausibleCount, 1);
  assert.equal(d.pricedCount, 1);
});

test('details: average, this-month total and largest purchase', () => {
  const now = new Date(2027, 0, 15); // 15 Jan 2027 (local)
  const d = computePurchaseDetails(
    [
      drow('1000', { product: 'جوال', store: 'متجر أ', purchase: '2027-01-05' }),
      drow('3000', { product: 'ثلاجة', store: 'متجر ب', purchase: '2027-01-10' }),
      drow('500', { product: 'سماعات', store: 'متجر أ', purchase: '2026-12-20' }),
    ],
    now
  );
  assert.equal(d.total, 4500);
  assert.equal(d.pricedCount, 3);
  assert.equal(d.average, 1500);
  assert.equal(d.thisMonthTotal, 4000);
  assert.deepEqual(d.largest, { product: 'ثلاجة', store: 'متجر ب', value: 3000 });
});

test('details: empty list yields zeros and no largest purchase', () => {
  const d = computePurchaseDetails([]);
  assert.equal(d.total, 0);
  assert.equal(d.average, 0);
  assert.equal(d.thisMonthTotal, 0);
  assert.equal(d.largest, null);
});

test('rejected incoming warranties are excluded entirely', () => {
  const r = computePurchaseTotals([
    row('900'),
    row('4000', { consumerAcceptanceStatus: 'rejected' }),
    row('', { consumerAcceptanceStatus: 'rejected' }),
  ]);
  assert.equal(r.total, 900);
  assert.equal(r.pricedCount, 1);
  assert.equal(r.unpricedCount, 0);
});
