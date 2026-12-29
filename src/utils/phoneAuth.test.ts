import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSaudiPhone } from './phoneAuth';

test('local formats convert to +9665XXXXXXXX', () => {
  assert.equal(normalizeSaudiPhone('0512345678'), '+966512345678');
  assert.equal(normalizeSaudiPhone('512345678'), '+966512345678');
  assert.equal(normalizeSaudiPhone('+966512345678'), '+966512345678');
  assert.equal(normalizeSaudiPhone('966512345678'), '+966512345678');
  assert.equal(normalizeSaudiPhone('00966512345678'), '+966512345678');
  assert.equal(normalizeSaudiPhone('05 1234 5678'), '+966512345678');
  assert.equal(normalizeSaudiPhone('٠٥١٢٣٤٥٦٧٨'), '+966512345678');
});

test('invalid numbers are rejected', () => {
  assert.equal(normalizeSaudiPhone(''), '');
  assert.equal(normalizeSaudiPhone('051234'), '');
  assert.equal(normalizeSaudiPhone('0112345678'), '');
});

import { isSmsRegionNotAllowed } from './phoneAuth';

test('operation-not-allowed with region message is SMS region policy', () => {
  assert.equal(
    isSmsRegionNotAllowed(
      'auth/operation-not-allowed',
      'Firebase: Error (auth/operation-not-allowed). [ SMS unable to be sent until this region enabled by the app developer. ]'
    ),
    true
  );
  assert.equal(isSmsRegionNotAllowed('auth/operation-not-allowed', 'provider disabled'), false);
  assert.equal(isSmsRegionNotAllowed('auth/quota-exceeded', 'region'), false);
});
