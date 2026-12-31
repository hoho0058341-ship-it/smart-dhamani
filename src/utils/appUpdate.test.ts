import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APP_VERSION, isNewerVersion, parseVersion, shouldAutoReload } from './appUpdate';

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

test('shouldAutoReload only once per newer version', () => {
  assert.equal(shouldAutoReload(112, 111, null), true);
  assert.equal(shouldAutoReload(112, 111, '112'), false);
  assert.equal(shouldAutoReload(113, 111, '112'), true);
  assert.equal(shouldAutoReload(111, 111, null), false);
  assert.equal(shouldAutoReload(110, 111, null), false);
  assert.equal(shouldAutoReload(null, 111, null), false);
});
