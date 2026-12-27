import assert from 'node:assert/strict';
import test from 'node:test';
import { formatLastSync, initialSyncState, syncErrorMessage } from './syncStatus';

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
