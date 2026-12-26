import assert from 'node:assert/strict';
import test from 'node:test';
import { applyGrayscaleContrast } from './imageDecode';

test('applyGrayscaleContrast makes pixels gray and stretches contrast', () => {
  // Two pixels: dark gray-blue and light warm gray.
  const data = new Uint8ClampedArray([
    40, 50, 90, 128,
    210, 200, 190, 128,
  ]);
  applyGrayscaleContrast(data);
  // Each pixel is grayscale with opaque alpha.
  assert.equal(data[0], data[1]);
  assert.equal(data[1], data[2]);
  assert.equal(data[3], 255);
  assert.equal(data[4], data[5]);
  assert.equal(data[5], data[6]);
  assert.equal(data[7], 255);
  // Contrast stretched: darkest -> 0, lightest -> 255.
  assert.equal(data[0], 0);
  assert.equal(data[4], 255);
});

test('applyGrayscaleContrast handles a uniform image without dividing by zero', () => {
  const data = new Uint8ClampedArray([128, 128, 128, 255]);
  applyGrayscaleContrast(data);
  assert.equal(data[0], 0);
  assert.equal(data[3], 255);
});
