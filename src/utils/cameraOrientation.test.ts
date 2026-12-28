import assert from 'node:assert/strict';
import test from 'node:test';
import {
  autoRotation,
  normalizeRotation,
  orientationOf,
  previewVideoStyle,
  rotatedSize,
} from './cameraOrientation';

test('landscape sensor frame is rotated for portrait capture', () => {
  // HONOR-class rear camera: sensor returns a landscape frame even when the
  // phone is held portrait and portrait dimensions were requested.
  assert.equal(autoRotation(1920, 1080, 'portrait'), 90);
  assert.equal(autoRotation(1440, 1080, 'portrait'), 90);
  assert.equal(autoRotation(1280, 720, 'portrait'), 90);
});

test('matching frame orientation needs no rotation', () => {
  assert.equal(autoRotation(1080, 1920, 'portrait'), 0);
  assert.equal(autoRotation(1920, 1080, 'landscape'), 0);
});

test('portrait frame is rotated for landscape capture', () => {
  assert.equal(autoRotation(1080, 1920, 'landscape'), 90);
});

test('unknown or square frame is left alone', () => {
  assert.equal(autoRotation(0, 0, 'portrait'), 0);
  assert.equal(autoRotation(1080, 1080, 'portrait'), 0);
});

test('rotated capture dimensions swap for 90/270 only', () => {
  assert.deepEqual(rotatedSize(1920, 1080, 90), { width: 1080, height: 1920 });
  assert.deepEqual(rotatedSize(1920, 1080, 270), { width: 1080, height: 1920 });
  assert.deepEqual(rotatedSize(1920, 1080, 0), { width: 1920, height: 1080 });
  assert.deepEqual(rotatedSize(1920, 1080, 180), { width: 1920, height: 1080 });
  assert.equal(orientationOf(1080, 1920), 'portrait');
  assert.equal(orientationOf(1920, 1080), 'landscape');
});

test('manual rotate offset wraps around', () => {
  assert.equal(normalizeRotation(90 + 270), 0);
  assert.equal(normalizeRotation(90 + 90), 180);
  assert.equal(normalizeRotation(-90), 270);
});

test('preview style swaps element size inside a portrait frame', () => {
  const style = previewVideoStyle(90, 3 / 4);
  assert.equal(style.width, '133.333%');
  assert.equal(style.height, '75.000%');
  assert.match(style.transform, /rotate\(90deg\)/);
  const flat = previewVideoStyle(0, 3 / 4);
  assert.equal(flat.width, '100%');
  assert.equal(flat.height, '100%');
});
