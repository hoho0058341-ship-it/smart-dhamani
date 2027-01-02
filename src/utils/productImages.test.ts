import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODUCT_IMAGE_SECTORS,
  findProductImage,
  getEffectiveProductImages,
  resolveWarrantyProductImage,
  setCloudProductImages,
  suggestProductImage,
} from './productImages';

test('library covers the 12 approved sectors with at least 4 products each', () => {
  assert.equal(PRODUCT_IMAGE_SECTORS.length, 12);
  for (const sector of PRODUCT_IMAGE_SECTORS) {
    assert.ok(sector.products.length >= 4, `${sector.id} has ${sector.products.length}`);
    for (const p of sector.products) {
      assert.ok(p.imageUrl.startsWith('https://'), p.id);
      assert.ok(p.keywords.length > 0, p.id);
    }
  }
  assert.equal(getEffectiveProductImages().length, 56);
});

test('suggestion matches Arabic product names', () => {
  assert.equal(suggestProductImage('غسالة ال جي 8 كيلو')?.id, 'washing-machine');
  assert.equal(suggestProductImage('ثلاجة هاير بابين')?.id, 'refrigerator');
  assert.equal(suggestProductImage('سلسال ذهب عيار 21')?.id, 'gold-necklace');
  assert.equal(suggestProductImage('مكيف سبليت جري 18 وحدة')?.id, 'split-ac');
});

test('bare «مكيف» and its derivatives resolve to the split AC image', () => {
  assert.equal(suggestProductImage('مكيف')?.id, 'split-ac');
  assert.equal(suggestProductImage('مكيفات')?.id, 'split-ac');
  assert.equal(suggestProductImage('تكييف')?.id, 'split-ac');
  // Guard: the longer «مكيف شباك» keyword must still win over bare «مكيف».
  assert.equal(suggestProductImage('مكيف شباك')?.id, 'window-ac');
});

test('warranty for a bare «مكيف» without a stored image resolves by suggestion', () => {
  const resolved = resolveWarrantyProductImage({ product: 'مكيف' });
  assert.equal(resolved.explicit, false);
  assert.equal(resolved.entry?.id, 'split-ac');
  assert.ok(resolved.url?.startsWith('https://'));
});

test('suggestion matches English names and prefers the longest keyword', () => {
  assert.equal(suggestProductImage('PlayStation 5 Slim')?.id, 'game-console');
  assert.equal(suggestProductImage('سماعة قيمنق لاسلكية')?.id, 'gaming-headset');
  assert.equal(suggestProductImage('سماعات بلوتوث لاسلكية')?.id, 'wireless-earbuds');
});

test('unknown product gets no suggestion', () => {
  assert.equal(suggestProductImage('منتج غير معروف تماماً'), null);
  assert.equal(suggestProductImage(''), null);
  assert.equal(suggestProductImage(undefined), null);
});

test('resolution: explicit image wins, then stored URL, then suggestion, then null', () => {
  const explicit = resolveWarrantyProductImage({
    product: 'غسالة',
    productImageId: 'refrigerator',
    productImageUrl: 'https://x/other.jpg',
  });
  assert.equal(explicit.explicit, true);
  assert.equal(explicit.entry?.id, 'refrigerator');

  const byUrl = resolveWarrantyProductImage({ product: 'شيء', productImageUrl: 'https://x/a.jpg' });
  assert.equal(byUrl.explicit, true);
  assert.equal(byUrl.url, 'https://x/a.jpg');

  const suggested = resolveWarrantyProductImage({ product: 'غسالة توشيبا' });
  assert.equal(suggested.explicit, false);
  assert.equal(suggested.entry?.id, 'washing-machine');

  const none = resolveWarrantyProductImage({ product: 'منتج مجهول' });
  assert.equal(none.url, null);
});

test('short safe names resolve (keyword-audit batch 2027-01-02)', () => {
  assert.equal(suggestProductImage('طاولة')?.id, 'dining-table');
  assert.equal(suggestProductImage('خزانة')?.id, 'wardrobe');
  assert.equal(suggestProductImage('عدة')?.id, 'toolbox');
  assert.equal(suggestProductImage('لمبة')?.id, 'ceiling-light');
  assert.equal(suggestProductImage('إضاءة')?.id, 'ceiling-light');
  assert.equal(suggestProductImage('بي اس 5')?.id, 'game-console');
  assert.equal(suggestProductImage('بي اس5')?.id, 'game-console');
  assert.equal(suggestProductImage('ساعة ابل')?.id, 'smartwatch');
  assert.equal(suggestProductImage('آبل واتش')?.id, 'smartwatch');
  assert.equal(suggestProductImage('سماعة بلوتوث')?.id, 'wireless-earbuds');
});

test('common plural forms resolve (keyword-audit batch 2027-01-02)', () => {
  assert.equal(suggestProductImage('ثلاجات')?.id, 'refrigerator');
  assert.equal(suggestProductImage('شاشات')?.id, 'smart-tv');
  assert.equal(suggestProductImage('أفران')?.id, 'oven-stove');
  assert.equal(suggestProductImage('مكانس')?.id, 'vacuum-cleaner');
  assert.equal(suggestProductImage('سجاد')?.id, 'carpet');
  assert.equal(suggestProductImage('خواتم')?.id, 'gold-ring');
  assert.equal(suggestProductImage('مصابيح')?.id, 'table-lamp');
  assert.equal(suggestProductImage('كراسي')?.id, 'gaming-chair');
  assert.equal(suggestProductImage('طاولات')?.id, 'dining-table');
  assert.equal(suggestProductImage('دراجات')?.id, 'exercise-bike');
  assert.equal(suggestProductImage('مراوح')?.id, 'ceiling-fan');
  assert.equal(suggestProductImage('نظارات شمسية')?.id, 'sunglasses');
  assert.equal(suggestProductImage('نظارات طبية')?.id, 'eyeglasses');
  // Plural fix for the wrong image: «ساعات ذكية» was the luxury watch.
  assert.equal(suggestProductImage('ساعات ذكية')?.id, 'smartwatch');
  assert.equal(suggestProductImage('سماعات قيمنق')?.id, 'gaming-headset');
  assert.equal(suggestProductImage('سماعات ألعاب')?.id, 'gaming-headset');
});

test('ambiguous bare names use the approved defaults (keyword-audit batch)', () => {
  assert.equal(suggestProductImage('ساعة')?.id, 'smartwatch');
  assert.equal(suggestProductImage('سماعة')?.id, 'wireless-earbuds');
  assert.equal(suggestProductImage('نظارة')?.id, 'eyeglasses');
  assert.equal(suggestProductImage('مصباح')?.id, 'table-lamp');
  assert.equal(suggestProductImage('أباجورة')?.id, 'table-lamp');
  // Deliberately no default: a plain chair / plain bicycle would be
  // misrepresented by the gaming-chair / exercise-bike photos.
  assert.equal(suggestProductImage('كرسي'), null);
  assert.equal(suggestProductImage('دراجة'), null);
});

test('long-form guards still win over the new bare defaults', () => {
  assert.equal(suggestProductImage('ساعة يد')?.id, 'luxury-watch');
  assert.equal(suggestProductImage('نظارة شمسية')?.id, 'sunglasses');
  assert.equal(suggestProductImage('مصباح أرضي')?.id, 'floor-lamp');
  assert.equal(suggestProductImage('مكيف شباك')?.id, 'window-ac');
  assert.equal(suggestProductImage('مكيف')?.id, 'split-ac');
});

test('Samsung: TV names resolve to the TV, phone names stay on the phone', () => {
  assert.equal(suggestProductImage('تلفزيون سامسونج')?.id, 'smart-tv');
  assert.equal(suggestProductImage('شاشة سامسونج')?.id, 'smart-tv');
  assert.equal(suggestProductImage('جوال سامسونج')?.id, 'smartphone');
});

test('cloud overlay overrides a built-in entry and adds new products without an update', () => {
  setCloudProductImages([
    { id: 'washing-machine', name: 'غسالة', imageUrl: 'https://cdn.example/wm.jpg', keywords: ['غسالة'] },
    { id: 'new-gadget', name: 'جهاز جديد', imageUrl: 'https://cdn.example/g.jpg', keywords: ['جهاز جديد'] },
  ]);
  try {
    assert.equal(findProductImage('washing-machine')?.imageUrl, 'https://cdn.example/wm.jpg');
    assert.equal(findProductImage('new-gadget')?.name, 'جهاز جديد');
    assert.equal(suggestProductImage('جهاز جديد وصل')?.id, 'new-gadget');
    assert.equal(getEffectiveProductImages().length, 57);
  } finally {
    setCloudProductImages([]);
  }
});
