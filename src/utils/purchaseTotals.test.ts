import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computePurchaseTotals, parseWarrantyPrice } from './purchaseTotals';

type Row = Parameters<typeof computePurchaseTotals>[0][number];
const row = (price: string, extra: Partial<Row> = {}): Row => ({ price, ...extra });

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
