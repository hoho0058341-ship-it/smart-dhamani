import assert from 'node:assert/strict';
import test from 'node:test';
import { formatLastSync, initialSyncState, syncCardVerdict,
  syncIndicatorLabel, syncErrorMessage, type SyncState } from './syncStatus';

test('no session tells the user to sign in first', () => {
  const err = Object.assign(new Error('no-session'), { code: 'auth/no-session' });
  assert.match(syncErrorMessage(err, false), /سجّل دخولك/);
  assert.match(syncErrorMessage(err, true), /Sign in/);
});

test('permission-denied is named honestly, not as a lost connection', () => {
  const err = Object.assign(new Error('denied'), { code: 'firestore/permission-denied' });
  const msg = syncErrorMessage(err, false);
  assert.match(msg, /لا توجد صلاحية/);
  assert.doesNotMatch(msg, /عودة الاتصال/);
});

test('missing connection is named as such', () => {
  const err = Object.assign(new Error('offline'), { code: 'firestore/unavailable' });
  assert.match(syncErrorMessage(err, false), /لا يوجد اتصال/);
});

test('unknown errors keep their code instead of a bare generic retry', () => {
  const err = Object.assign(new Error('boom'), { code: 'firestore/internal' });
  assert.match(syncErrorMessage(err, false), /firestore\/internal/);
});

test('last-sync label is null before any successful sync', () => {
  assert.equal(initialSyncState.lastSyncAt, null);
  assert.equal(formatLastSync(null, false), null);
  assert.equal(formatLastSync('not-a-date', false), null);
});

test('last-sync label formats a real timestamp', () => {
  assert.match(formatLastSync('2026-12-27T03:15:00+03:00', false) ?? '', /آخر مزامنة:/);
  assert.match(formatLastSync('2026-12-27T03:15:00+03:00', true) ?? '', /Last sync:/);
});

test('card never claims all-in-account on error or 0-record success with local records', () => {
  const error: SyncState = { phase: 'error', lastSyncAt: '2026-12-27T08:59:00Z', syncedCount: 0, error: 'x' };
  assert.match(syncCardVerdict(error, 3, 3, false) ?? '', /لا تحذف التطبيق/);
  const zero: SyncState = { phase: 'success', lastSyncAt: '2026-12-27T08:59:00Z', syncedCount: 0, error: null };
  assert.doesNotMatch(syncCardVerdict(zero, 3, 0, false) ?? '', /كل بياناتك في حسابك/);
  assert.match(syncCardVerdict(zero, 0, 0, false) ?? '', /لا سجلات بعد/);
  const ok: SyncState = { phase: 'success', lastSyncAt: '2026-12-27T08:59:00Z', syncedCount: 3, error: null };
  assert.match(syncCardVerdict(ok, 3, 0, false) ?? '', /كل بياناتك في حسابك/);
});

test('permission-denied names the refused path: transfer publish vs records', () => {
  const err = Object.assign(new Error('denied'), { code: 'firestore/permission-denied' });
  assert.match(syncErrorMessage(err, false, 'transfer'), /نشر كود النقل/);
  assert.match(syncErrorMessage(err, false, 'transfer'), /وصلت حسابك/);
  assert.match(syncErrorMessage(err, false, 'records'), /ضماناتك\/مطالباتك/);
  assert.match(syncErrorMessage(err, false, 'read'), /قراءة نسخة حسابك/);
});

test('header indicator: syncing, done with Riyadh time, error retry', () => {
  assert.equal(syncIndicatorLabel({ phase: 'syncing', lastSyncAt: null, syncedCount: null, error: null }, false), 'جاري المزامنة...');
  assert.match(syncIndicatorLabel({ phase: 'success', lastSyncAt: '2026-12-27T00:15:00Z', syncedCount: 3, error: null }, false) ?? '', /تمت المزامنة · آخر مزامنة:.*03:15/);
  assert.match(syncIndicatorLabel({ phase: 'error', lastSyncAt: null, syncedCount: null, error: 'x' }, false) ?? '', /اضغط تحديث/);
  assert.equal(syncIndicatorLabel({ phase: 'syncing', lastSyncAt: null, syncedCount: null, error: null }, true), 'Syncing...');
});
