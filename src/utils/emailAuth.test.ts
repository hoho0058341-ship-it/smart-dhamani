import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeEmail } from './emailAuth';

test('normalizeEmail removes spaces inserted by autofill inside the address', () => {
  assert.equal(normalizeEmail('hoho0058341@gmail . com'), 'hoho0058341@gmail.com');
  assert.equal(normalizeEmail('  User Name @ Example.COM '), 'username@example.com');
  assert.equal(normalizeEmail('name@email.com'), 'name@email.com');
});
