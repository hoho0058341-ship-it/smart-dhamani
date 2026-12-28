import assert from 'node:assert/strict';
import test from 'node:test';
import { toEnglishDigits } from './englishDigits';

test('arabic-indic digits convert to english 1234567890', () => {
  assert.equal(toEnglishDigits('٠١٢٣٤٥٦٧٨٩'), '0123456789');
  assert.equal(toEnglishDigits('۰۱۲۳۴۵۶۷۸۹'), '0123456789');
  assert.equal(toEnglishDigits('المبلغ ١١٥٠٫٠٠'), 'المبلغ 1150.00');
  assert.equal(toEnglishDigits('05****5862'), '05****5862');
});
