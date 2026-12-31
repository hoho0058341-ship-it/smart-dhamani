import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPhoneRegistryDoc,
  canReceiveByPhone,
  decidePhoneClaim,
  phoneRegistryId,
} from './phoneRegistry';

test('first account claims a free number', () => {
  assert.equal(decidePhoneClaim(undefined, 'uid-a', '05xxxxxxxx'.replace(/x/g, '1')), 'claim');
  assert.equal(decidePhoneClaim(null, 'uid-a', '+966511111111'), 'claim');
});

test('same account re-saving its own number is allowed', () => {
  assert.equal(decidePhoneClaim('uid-a', 'uid-a', '0511111111'), 'own');
});

test('second account with the same number is refused', () => {
  assert.equal(decidePhoneClaim('uid-a', 'uid-b', '0511111111'), 'conflict');
  assert.equal(decidePhoneClaim('uid-a', 'uid-b', '+966511111111'), 'conflict');
  assert.equal(decidePhoneClaim('uid-a', 'uid-b', '966511111111'), 'conflict');
});

test('empty or invalid phone makes no claim', () => {
  assert.equal(decidePhoneClaim(undefined, 'uid-a', ''), 'none');
  assert.equal(decidePhoneClaim(undefined, 'uid-a', undefined), 'none');
  assert.equal(decidePhoneClaim('uid-a', 'uid-b', '123'), 'none');
});

test('registry id and doc always use +966 normalized form', () => {
  assert.equal(phoneRegistryId('0511111111'), '+966511111111');
  assert.deepEqual(buildPhoneRegistryDoc('uid-a', '0511111111'), {
    uid: 'uid-a',
    phone: '+966511111111',
  });
});

test('only the claim owner may receive by the number', () => {
  assert.equal(canReceiveByPhone('uid-a', 'uid-a'), true);
  assert.equal(canReceiveByPhone('uid-a', 'uid-b'), false);
  assert.equal(canReceiveByPhone(undefined, 'uid-a'), false);
});
