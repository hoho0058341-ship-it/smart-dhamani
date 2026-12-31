import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidSaudiVat, mergeById, mergeWithTombstones, sanitizeVatNumber } from './cloudMerge';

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

test('empty local (reinstall) restores cloud records', () => {
  const cloud = [{ id: 'a' }, { id: 'b' }];
  assert.equal(mergeWithTombstones([], cloud, []).length, 2);
});

test('empty cloud never wipes local records', () => {
  const local = [{ id: 'a' }, { id: 'b' }];
  assert.equal(mergeWithTombstones(local, [], []).length, 2);
});

test('only explicit tombstones delete records', () => {
  const merged = mergeWithTombstones([{ id: 'a' }], [{ id: 'a' }, { id: 'b' }], ['b']);
  assert.deepEqual(merged.map((r) => r.id), ['a']);
});

test('sender warranty restored from unclaimed transfer snapshot', async () => {
  const { restoreMissingFromTransfers } = await import('./cloudMerge');
  const snap = { id: 'w1', product: 'جوال' };
  const transfers = [{ warrantyId: 'w1', claimed: false, warrantySnapshot: snap }];
  assert.deepEqual(restoreMissingFromTransfers([], transfers, []), [snap]);
  // already present: no duplicate
  assert.equal(restoreMissingFromTransfers([snap], transfers, []).length, 1);
  // claimed: ownership moved, never restored to sender
  assert.equal(
    restoreMissingFromTransfers([], [{ ...transfers[0], claimed: true }], []).length,
    0
  );
  // explicit deletion wins
  assert.equal(restoreMissingFromTransfers([], transfers, ['w1']).length, 0);
});

test('terminal consumer decision never regresses to pending', () => {
  const local = [{ id: 'w1', createdAt: '2026-12-28T07:20:00Z', consumerAcceptanceStatus: 'accepted', consumerDecisionAt: '2026-12-28T07:21:00Z' }];
  const cloud = [{ id: 'w1', createdAt: '2026-12-28T07:20:00Z', updatedAt: '2026-12-28T07:22:00Z', consumerAcceptanceStatus: 'pending_acceptance', consumerDecisionAt: '' }];
  assert.equal(mergeById(local, cloud)[0].consumerAcceptanceStatus, 'accepted');
});

test('clear-all tombstones: refresh after deleting everything restores nothing', () => {
  const cloud = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  // Delete-all tombstones every current id, then local is empty and a
  // refresh merges the (not yet deleted) cloud copy back in.
  assert.deepEqual(mergeWithTombstones([], cloud, ['a', 'b', 'c']), []);
  // Single confirmed delete likewise never returns.
  assert.deepEqual(mergeWithTombstones([], cloud, ['b']).map((r) => r.id), ['a', 'c']);
});

test('soft-deleted warranty never un-hides via stale cloud copy', () => {
  const local: Array<{ id: string; createdAt: string; hiddenFromConsumerAt?: string }> = [{ id: 'w1', createdAt: '2026-12-28T07:20:00Z', hiddenFromConsumerAt: '2026-12-29T00:00:00Z' }];
  const cloud = [{ id: 'w1', createdAt: '2026-12-28T07:20:00Z', updatedAt: '2026-12-29T01:00:00Z' }];
  assert.equal(mergeById(local, cloud)[0].hiddenFromConsumerAt, '2026-12-29T00:00:00Z');
});

test('merge never drops a recorded declaration via a stale copy', () => {
  const local = [{ id: 'a', updatedAt: '2026-12-31', declarationAccepted: true, declarationText: 'نص الإقرار', merchantDeclarationText: 'نص المنشأة' }];
  const cloud = [{ id: 'a', updatedAt: '2027-01-01' }];
  const merged = mergeById(local as never[], cloud as never[]) as Array<Record<string, unknown>>;
  assert.equal(merged[0].declarationAccepted, true);
  assert.equal(merged[0].declarationText, 'نص الإقرار');
  assert.equal(merged[0].merchantDeclarationText, 'نص المنشأة');
});
