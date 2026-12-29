import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coerceStoredDate, formatArabicDate } from './warrantyLogic';

test('missing/invalid stored dates format as dash, never crash', () => {
  for (const v of [undefined, null, '', 'not-a-date', NaN, {}, []]) {
    assert.equal(formatArabicDate(v), '—');
    assert.equal(coerceStoredDate(v), null);
  }
});

test('legacy shapes still format: ISO, Date, epoch, Firestore timestamp', () => {
  assert.match(formatArabicDate('2027-01-28'), /2027/);
  assert.match(formatArabicDate(new Date(Date.UTC(2027, 0, 28))), /2027/);
  assert.match(formatArabicDate(Date.UTC(2027, 0, 28)), /2027/);
  const seconds = Math.floor(Date.UTC(2027, 0, 28) / 1000);
  assert.match(formatArabicDate({ seconds }), /2027/);
  assert.match(formatArabicDate({ toDate: () => new Date(Date.UTC(2027, 0, 28)) }), /2027/);
});
