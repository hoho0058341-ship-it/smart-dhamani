import assert from 'node:assert/strict';
import test from 'node:test';
import { expandLineItems, extractOcrLineItems } from './ocrLineItems';

const THREE_DEVICES = [
  'متجر النور للإلكترونيات والجوالات',
  'فاتورة ضريبية مبسطة',
  'رقم الفاتورة: INV-TEST-2026-1001',
  'الرقم الضريبي: 300123456700003',
  'الصنف الكمية السعر الإجمالي',
  'جوال سامسونج جالاكسي 1 2600.00 2600.00',
  'شاشة تلفزيون 55 بوصة 1 1800.00 1800.00',
  'سماعة لاسلكية 2 200.00 400.00',
  'المجموع قبل الضريبة 4800.00',
  'ضريبة القيمة المضافة 720.00',
  'الإجمالي شامل الضريبة 5520.00',
  'نقداً 5520.00',
  'الباقي 0.00',
  'شكراً لزيارتكم',
].join('\n');

test('three devices on one invoice become three items, totals skipped', () => {
  const items = extractOcrLineItems(THREE_DEVICES, { totalAmount: '5520.00' });
  assert.equal(items.length, 3);
  assert.match(items[0].product, /جوال سامسونج/);
  assert.equal(items[0].brand, 'Samsung');
  assert.equal(items[0].unitPrice, '2600.00');
  assert.match(items[1].product, /شاشة تلفزيون 55 بوصة/);
  assert.equal(items[1].unitPrice, '1800.00');
  assert.match(items[2].product, /سماعة/);
  assert.equal(items[2].quantity, 2);
  assert.equal(items[2].unitPrice, '200.00');
  assert.equal(items[2].lineTotal, '400.00');
});

test('quantity expands to one card per device', () => {
  const cards = expandLineItems(extractOcrLineItems(THREE_DEVICES));
  assert.equal(cards.length, 4);
  assert.equal(cards.filter((c) => /سماعة/.test(c.product)).length, 2);
});

test('two-device test invoice reading', () => {
  const items = extractOcrLineItems([
    'متجر النور للإلكترونيات والجوالات',
    'فاتورة تجريبية للاختبار - ليست فاتورة حقيقية',
    'جوال ذكي 2600.00',
    'سماعة لاسلكية 200.00',
    'قبل الضريبة 2800.00',
    'ضريبة القيمة المضافة 420.00',
    'الإجمالي شامل الضريبة 3220.00',
  ].join('\n'), { totalAmount: '3220.00' });
  assert.equal(items.length, 2);
  assert.match(items[0].product, /جوال/);
  assert.match(items[1].product, /سماعة/);
});

test('English invoice lines and explicit quantity', () => {
  const items = extractOcrLineItems([
    'Extra Electronics Store',
    'Item Qty Price Total',
    'Samsung Galaxy Phone 2600.00',
    'Sony Headphones x2 400.00',
    'Sub Total 3000.00',
    'VAT Amount 450.00',
    'Grand Total 3450.00',
    'Cash 3450.00',
  ].join('\n'));
  assert.equal(items.length, 2);
  assert.equal(items[0].brand, 'Samsung');
  assert.equal(items[1].quantity, 2);
  assert.equal(items[1].unitPrice, '200.00');
});

test('no confident items means no invented devices', () => {
  assert.deepEqual(extractOcrLineItems('متجر النور\nشكراً لزيارتكم\nالإجمالي شامل الضريبة 3220.00'), []);
  assert.deepEqual(extractOcrLineItems(''), []);
});

test('footer lines never become products (blacklist)', () => {
  const items = extractOcrLineItems([
    'متجر النور للإلكترونيات',
    'الرقم الضريبي 300123456700003',
    'جوال سامسونج جالاكسي 2600.00',
    'Total 3220.00',
    'الإجمالي شامل الضريبة 3220.00',
    'المجموع 2800.00',
    'الضريبة 420.00',
    'VAT 420.00',
    'Tax 420.00',
    'Payment 3220.00',
    'Payments 3220.00',
    'دفع شبكة 3220.00',
    'نقدي 3220.00',
    'شكاوي والمقترحات 920012345',
    'للتواصل جوال 0551234567',
    'هاتف 0112345678',
    'شكرا لزيارتكم',
  ].join('\n'), { totalAmount: '3220.00' });
  assert.equal(items.length, 1);
  assert.match(items[0].product, /جوال سامسونج/);
});
