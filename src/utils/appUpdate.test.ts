import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APP_VERSION, isNewerVersion, parseVersion } from './appUpdate';

test('parseVersion accepts numbers and labels', () => {
  assert.equal(parseVersion(45), 45);
  assert.equal(parseVersion('v45'), 45);
  assert.equal(parseVersion('45'), 45);
  assert.equal(parseVersion(null), null);
  assert.equal(parseVersion(''), null);
});

test('isNewerVersion only when published is higher', () => {
  assert.equal(isNewerVersion(APP_VERSION + 1), true);
  assert.equal(isNewerVersion(APP_VERSION), false);
  assert.equal(isNewerVersion(APP_VERSION - 1), false);
  assert.equal(isNewerVersion(null), false);
});
