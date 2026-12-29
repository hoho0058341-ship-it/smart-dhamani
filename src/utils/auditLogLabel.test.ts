import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditLogLabel } from './auditLogLabel';

test('audit actions render in Arabic, unknown actions get the generic label', () => {
  assert.equal(auditLogLabel('issued_link_accepted'), 'تم قبول الضمان الصادر من التاجر');
  assert.equal(auditLogLabel('warranty_issued'), 'تم إصدار الضمان من المنشأة');
  assert.equal(auditLogLabel('warranty_transferred'), 'تم نقل الضمان لمشترٍ جديد');
  assert.equal(auditLogLabel('transfer_accepted'), 'تم قبول نقل الضمان');
  assert.equal(auditLogLabel('claim_created'), 'تم رفع مطالبة صيانة');
  assert.equal(auditLogLabel('claim_updated'), 'تم تحديث حالة المطالبة');
  assert.equal(auditLogLabel('notes_updated'), 'تم تعديل الملاحظات');
  assert.equal(auditLogLabel('maintenance_added'), 'تم إضافة سجل صيانة جديد');
  assert.equal(auditLogLabel('something_new'), 'تم تحديث سجل الضمان');
  assert.equal(auditLogLabel(undefined), 'تم تحديث سجل الضمان');
  assert.equal(auditLogLabel('issued_link_accepted', 'en'), 'Merchant-issued warranty accepted');
});
