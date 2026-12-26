import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidSaudiVat, mergeById, sanitizeVatNumber } from './cloudMerge';

test('VAT validation rejects fake/placeholder numbers', () => {
  assert.equal(isValidSaudiVat('300000000000003'), false); // known placeholder
  assert.equal(isValidSaudiVat('310122393500003'), true);
  assert.equal(isValidSaudiVat('123456789012345'), false);
  assert.equal(isValidSaudiVat('30000000000003'), false); // 14 digits
  assert.equal(isValidSaudiVat(''), false);
  assert.equal(isValidSaudiVat(undefined), false);
  assert.equal(sanitizeVatNumber(' 3101 2239 3500 003 '), '310122393500003');
  assert.equal(sanitizeVatNumber('300000000000003'), undefined);
  assert.equal(sanitizeVatNumber('غير معروف'), undefined);
});

test('mergeById keeps local-only records and newer edits', () => {
  const local = [
    { id: 'a', updatedAt: '2026-12-27', v: 'local-new' },
    { id: 'b', v: 'local-only' },
  ];
  const cloud = [
    { id: 'a', updatedAt: '2026-12-20', v: 'cloud-old' },
    { id: 'c', v: 'cloud-only' },
  ];
  const merged = mergeById(local, cloud);
  assert.equal(merged.length, 3);
  assert.equal(merged.find((r) => r.id === 'a')?.v, 'local-new');
  assert.equal(merged.find((r) => r.id === 'b')?.v, 'local-only');
  assert.equal(merged.find((r) => r.id === 'c')?.v, 'cloud-only');
});

test('mergeById with empty cloud keeps everything local', () => {
  const local = [{ id: 'x' }, { id: 'y' }];
  assert.deepEqual(mergeById(local, []), local);
});
