import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyPendingInbox,
  countPendingAcceptance,
} from './pendingAcceptance';

const items = [
  { code: 'DHM-ISS-READY', warrantyId: 'w-ready', merchantUid: 'merchant-1', store: 'متجر أ', product: 'جوال' },
  { code: 'DHM-ISS-USED', warrantyId: 'w-used', merchantUid: 'merchant-1', store: 'متجر أ', product: 'سماعة' },
  { code: 'DHM-ISS-SELF', warrantyId: 'w-self', merchantUid: 'uid-me', store: 'متجري', product: 'لابتوب' },
  { code: 'DHM-ISS-READY', warrantyId: 'w-ready', merchantUid: 'merchant-1' },
  { code: 'DHM-ISS-VISIBLE', warrantyId: 'w-visible', merchantUid: 'merchant-2' },
  { code: 'DHM-ISS-DISMISSED', warrantyId: 'w-x', merchantUid: 'merchant-2' },
];

test('ready inbox item is listed and counted; used/self do not inflate the count', () => {
  const entries = classifyPendingInbox(
    items,
    [{ id: 'w-visible' }],
    'uid-me',
    {
      'DHM-ISS-READY': { status: 'ready', invoice: 'INV-1', purchase: '2027-01-01' },
      'DHM-ISS-USED': { status: 'claimed' },
    },
    new Set(['DHM-ISS-DISMISSED'])
  );
  assert.deepEqual(
    entries.map((e) => [e.item.code, e.status]),
    [
      ['DHM-ISS-READY', 'ready'],
      ['DHM-ISS-USED', 'claimed'],
      ['DHM-ISS-SELF', 'own-code'],
    ]
  );
  // 1 incoming warranty + only the ready inbox item.
  assert.equal(countPendingAcceptance(1, entries), 2);
});

test('unchecked and unreachable items stay countable so offline never hides a real warranty', () => {
  const entries = classifyPendingInbox(
    [
      { code: 'A', merchantUid: 'm' },
      { code: 'B', merchantUid: 'm' },
      { code: 'C', merchantUid: 'm' },
    ],
    [],
    'uid-me',
    { B: { status: 'unavailable' }, C: { status: 'expired' } },
    new Set()
  );
  assert.deepEqual(entries.map((e) => e.status), ['checking', 'unavailable', 'expired']);
  assert.equal(countPendingAcceptance(0, entries), 2);
});
