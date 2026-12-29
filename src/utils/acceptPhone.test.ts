import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhone, validateAcceptPhone } from './acceptPhone';

test('normalizePhone unifies Saudi formats', () => {
  for (const v of ['0501111111', '501111111', '+966501111111', '966501111111', '00966501111111', '050 111 1111', '٠٥٠١١١١١١١'])
    assert.equal(normalizePhone(v), '+966501111111', v);
  assert.equal(normalizePhone('123'), '');
});

test('issued to 0501111111: different number rejected, same accepted', () => {
  assert.equal(validateAcceptPhone({ entered: '0502222222', consumerPhone: '0501111111' }).ok, false);
  assert.equal(validateAcceptPhone({ entered: '+966501111111', consumerPhone: '0501111111' }).ok, true);
});

test('account number must also match', () => {
  assert.equal(
    validateAcceptPhone({ entered: '0501111111', consumerPhone: '0501111111', accountPhone: '0502222222' }).ok,
    false
  );
  assert.equal(
    validateAcceptPhone({ entered: '0501111111', consumerPhone: '0501111111', accountPhone: '+966501111111' }).ok,
    true
  );
  // No account phone on file: recipient match alone decides.
  assert.equal(validateAcceptPhone({ entered: '0501111111', consumerPhone: '0501111111', accountPhone: '' }).ok, true);
});
