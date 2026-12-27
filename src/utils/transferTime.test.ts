import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatTransferDateTime } from './transferTime';

test('ISO UTC instant displays in Asia/Riyadh time (+3)', () => {
  const out = formatTransferDateTime('2026-12-27T21:30:00.000Z', 'en');
  assert.match(out, /28\/12\/2026/);
  assert.match(out, /00:30/);
});

test('arabic display uses english numerals and riyadh time', () => {
  const out = formatTransferDateTime('2026-12-27T09:05:00.000Z', 'ar');
  assert.match(out, /12:05/);
  assert.doesNotMatch(out, /[٠-٩]/);
});

test('legacy date-only value shows date without invented time', () => {
  const out = formatTransferDateTime('2026-12-27', 'en');
  assert.match(out, /27\/12\/2026/);
  assert.doesNotMatch(out, /\d{2}:\d{2}/);
});

test('empty and invalid values fall back safely', () => {
  assert.equal(formatTransferDateTime('', 'ar'), '—');
  assert.equal(formatTransferDateTime(null, 'ar'), '—');
  assert.equal(formatTransferDateTime(undefined, 'en'), '—');
  assert.equal(formatTransferDateTime('not-a-date', 'en'), 'not-a-date');
});

test('firestore timestamp-like values are accepted', () => {
  const seconds = Math.floor(new Date('2026-12-27T09:05:00Z').getTime() / 1000);
  assert.match(formatTransferDateTime({ seconds }, 'en'), /12:05/);
});
