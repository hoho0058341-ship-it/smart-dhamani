import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidSerialBarcode } from './serialBarcode';

test('rejects a ZATCA invoice QR (long Base64 TLV)', () => {
  const zatca =
    'AQxt2KfZhNmE2KjZhtmK2Kkg2YTZhNiz2KfZhNmG2KkCDjMwMDEyMzQ1NjcwMDAwMwMUMjAyNi0xMi0yOVQxMDozMDowMFoEBTMyMjAuMDAFBTQyMC4wMA==';
  assert.equal(isValidSerialBarcode(zatca), false);
  assert.equal(isValidSerialBarcode('abc/def+ghi='), false);
});

test('rejects URLs', () => {
  assert.equal(isValidSerialBarcode('https://smart-dhamani.github.io/smart-dhamani/'), false);
  assert.equal(isValidSerialBarcode('www.example.com'), false);
});

test('rejects values longer than 30 characters', () => {
  assert.equal(isValidSerialBarcode('A'.repeat(31)), false);
  assert.equal(isValidSerialBarcode('1'.repeat(40)), false);
});

test('accepts a 15-digit IMEI', () => {
  assert.equal(isValidSerialBarcode('356789012345678'), true);
});

test('accepts dashed serials from device boxes', () => {
  assert.equal(isValidSerialBarcode('ANK-TEST-2026-002'), true);
  assert.equal(isValidSerialBarcode('BAT-TEST-2026-777'), true);
  assert.equal(isValidSerialBarcode('  SN1234567890  '), true);
});

test('rejects empty, spaces and symbols', () => {
  assert.equal(isValidSerialBarcode(''), false);
  assert.equal(isValidSerialBarcode('   '), false);
  assert.equal(isValidSerialBarcode('SN 1234'), false);
  assert.equal(isValidSerialBarcode('---'), false);
  assert.equal(isValidSerialBarcode('رقم123'), false);
});
