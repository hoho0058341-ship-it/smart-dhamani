import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomerDeclarationFields,
  buildCustomerDeclarationText,
  buildPeerDeclarationText,
  buildSenderDeclarationFields,
  declarationMatchClause,
} from './declaration';

test('match clause with serial/IMEI', () => {
  assert.equal(
    declarationMatchClause({ serialNumber: '860123456789012', invoice: 'INV-9' }),
    'ومطابقة رقمه التسلسلي/IMEI (860123456789012) لما هو مدوّن في هذه الفاتورة'
  );
});

test('match clause without serial uses invoice number', () => {
  assert.equal(
    declarationMatchClause({ serialNumber: '', invoice: 'INV-9' }),
    'ومطابقة نوع المنتج ومواصفاته وكميته لما هو مدوّن في هذه الفاتورة رقم (INV-9)، مع الإقرار بأن المنتج لا يحمل رقماً تسلسلياً مسجلاً'
  );
});

test('match clause without serial and without invoice', () => {
  assert.equal(
    declarationMatchClause({ serialNumber: 'غير محدد', invoice: 'غير محدد' }),
    'ومطابقة نوع المنتج ومواصفاته وكميته لما هو مدوّن في بيانات هذا الضمان، مع الإقرار بأن المنتج لا يحمل رقماً تسلسلياً مسجلاً'
  );
});

test('customer text (ب) carries clause and platform disclaimer verbatim', () => {
  const text = buildCustomerDeclarationText({ serialNumber: 'SN1', invoice: 'INV-9' });
  assert.ok(text.startsWith('أقرّ أنا الطرف المستلم (العميل)'));
  assert.ok(text.includes('وبعد معاينته ومطابقة رقمه التسلسلي/IMEI (SN1)'));
  assert.ok(text.includes('\n\nإخلاء مسؤولية المنصة: تُخلي منصة «ضماني الذكي» ومالكها مسؤوليتهما التامة'));
  assert.ok(text.endsWith('دون أن تكون طرفاً في عقد البيع أو الضمان.'));
});

test('peer text (ج) carries clause and platform disclaimer verbatim', () => {
  const text = buildPeerDeclarationText({ invoice: 'INV-9' });
  assert.ok(text.startsWith('أقرّ أنا الطرف الأول (البائع/الناقل)'));
  assert.ok(text.includes('بمعاينة المنتج على الطبيعة ومطابقة نوع المنتج'));
  assert.ok(text.includes('\n\nإخلاء مسؤولية المنصة: لا تتحمل منصة «ضماني الذكي» أو مالكها أي مسؤولية قانونية أو مالية'));
  assert.ok(text.endsWith('تسجيل واقعة نقل الضمان تقنياً فقط.'));
});

test('customer fields follow the shared contract; phone omitted when unknown', () => {
  const fields = buildCustomerDeclarationFields({
    type: 'merchant_to_customer',
    source: { serialNumber: 'SN1', invoice: 'INV-9' },
    uid: 'uid-1',
    nowIso: '2026-12-31T01:00:00.000Z',
  });
  assert.equal(fields.declarationAccepted, true);
  assert.equal(fields.declarationType, 'merchant_to_customer');
  assert.equal(fields.declarationVersion, 'v1.0');
  assert.equal(fields.hasSerialNumber, true);
  assert.equal(fields.acceptedByUid, 'uid-1');
  assert.equal(fields.platformDisclaimerAccepted, true);
  assert.ok(!('acceptedByPhone' in fields));
  const withPhone = buildCustomerDeclarationFields({
    type: 'peer_to_peer', source: {}, uid: 'u', phone: '0501234567', nowIso: 'x',
  });
  assert.equal(withPhone.acceptedByPhone, '0501234567');
  assert.equal(withPhone.hasSerialNumber, false);
});

test('sender fields are separate from recipient declaration fields', () => {
  const fields = buildSenderDeclarationFields({
    source: { serialNumber: 'SN1' }, uid: 'uid-sender', nowIso: '2026-12-31T01:00:00.000Z',
  });
  assert.equal(fields.senderDeclarationAccepted, true);
  assert.equal(fields.senderDeclarationType, 'peer_to_peer');
  assert.equal(fields.senderHasSerialNumber, true);
  assert.equal(fields.senderAcceptedByUid, 'uid-sender');
  assert.ok(!('declarationText' in fields));
});
