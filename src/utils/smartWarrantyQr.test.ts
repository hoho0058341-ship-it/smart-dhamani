import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeSmartWarrantyQr, decodeSmartWarrantyQr, buildDraftFromSmartQr, DEFAULT_WARRANTY_TERMS_AR } from './smartWarrantyQr';
import { decodeZatcaTLV, encodeZatcaTLV } from './zatcaDecoder';

test('SD1 round-trip fills all fields compactly', () => {
  const payload = encodeSmartWarrantyQr({invoiceNo:'1013992',productName:'بواجي وكالة',partNumber:'18843-10062HY',brand:'Toyota',warrantyMonths:24,terms:'ضمان سنتين',total:'1150.00',sellerName:'متجر التجربة',vatNumber:'310122393500003',phone:'0500000000',issuedAt:'2026-12-29T00:58:00.000Z'});
  assert.ok(payload.startsWith('SD1:')); assert.ok(payload.length < 350, payload);
  const d = decodeSmartWarrantyQr(payload); assert.ok(d);
  const draft = buildDraftFromSmartQr(d);
  assert.equal(draft.source,'smart_qr'); assert.equal(draft.product,'بواجي وكالة');
  assert.equal(draft.partNumber,'18843-10062HY'); assert.equal(draft.months,'24');
  assert.equal(draft.storePhone,'0500000000'); assert.equal(draft.terms,'ضمان سنتين');
  assert.equal(draft.purchase,'2026-12-29');
});
test('SD1 rejects garbage and ZATCA still decodes', () => {
  assert.equal(decodeSmartWarrantyQr('SD1:{bad'), null);
  assert.equal(decodeSmartWarrantyQr('hello'), null);
  const z = encodeZatcaTLV([{tag:1,value:'Store'},{tag:2,value:'310122393500003'},{tag:3,value:'2026-12-29T00:58:00Z'},{tag:4,value:'1150.00'},{tag:5,value:'150.00'}]);
  assert.equal(decodeSmartWarrantyQr(z), null);
  assert.equal(decodeZatcaTLV(z)?.sellerName,'Store');
});

test('default terms fit SD1 and state free repair/replace/refund', () => {
  assert.ok(DEFAULT_WARRANTY_TERMS_AR.length <= 160);
  assert.ok(DEFAULT_WARRANTY_TERMS_AR.includes('مجاناً'));
  const d = decodeSmartWarrantyQr(encodeSmartWarrantyQr({invoiceNo:'123456',productName:'بطارية',brand:'امارون',warrantyMonths:24,terms:DEFAULT_WARRANTY_TERMS_AR,total:'250',sellerName:'فكرة',issuedAt:'2026-12-29T01:31:00.000Z'}));
  assert.equal(d?.terms, DEFAULT_WARRANTY_TERMS_AR);
});

test('SD1 carries full establishment data to the customer', () => {
  const payload = encodeSmartWarrantyQr({invoiceNo:'123456',productName:'بطارية',partNumber:'123456',brand:'امارون',warrantyMonths:24,terms:DEFAULT_WARRANTY_TERMS_AR,total:'250',sellerName:'فكرة',vatNumber:'310122393500003',phone:'0500000000',merchantCR:'1010123456',city:'الرياض',address:'حي النرجس',issuedAt:'2026-12-29T01:31:00.000Z'});
  const d = decodeSmartWarrantyQr(payload); assert.ok(d);
  assert.equal(d.merchantCR,'1010123456'); assert.equal(d.city,'الرياض'); assert.equal(d.address,'حي النرجس');
  const draft = buildDraftFromSmartQr(d);
  assert.equal(draft.merchantCR,'1010123456'); assert.equal(draft.merchantCity,'الرياض'); assert.equal(draft.merchantAddress,'حي النرجس');
  assert.equal(draft.vatNumber,'310122393500003'); assert.equal(draft.store,'فكرة');
});

test('SD1 carries serial, quantity and tax amount (full lifecycle payload)', () => {
  const payload = encodeSmartWarrantyQr({invoiceNo:'1013992',productName:'بطارية',partNumber:'18843-10062HY',serialNumber:'SN-998877',quantity:2,brand:'امارون',warrantyMonths:24,terms:DEFAULT_WARRANTY_TERMS_AR,total:'250.00',taxAmount:'32.61',sellerName:'فكرة',vatNumber:'310122393500003',issuedAt:'2026-12-29T01:31:00.000Z'});
  const d = decodeSmartWarrantyQr(payload); assert.ok(d);
  assert.equal(d.serialNumber,'SN-998877'); assert.equal(d.quantity,2); assert.equal(d.taxAmount,'32.61');
  const draft = buildDraftFromSmartQr(d);
  assert.equal(draft.serialNumber,'SN-998877'); assert.equal(draft.vatAmount,'32.61');
});
test('SD1 carries merchant declaration contract fields when present', () => {
  const payload = 'SD1:' + JSON.stringify({
    inv: 'INV-1', p: 'جوال', s: 'متجر', at: '2026-12-31T00:00:00.000Z',
    productCondition: 'used_under_warranty', conditionNotes: 'مستعمل نظيف',
    merchantDeclarationAccepted: true, merchantDeclarationVersion: 'v1.0',
    merchantHasSerialNumber: true, merchantDeclarationText: 'نص إقرار المنشأة',
    merchantAcceptedAt: '2026-12-31T01:00:00.000Z', merchantAcceptedByUid: 'm-1',
    platformDisclaimerAccepted: true,
  });
  const d = decodeSmartWarrantyQr(payload); assert.ok(d);
  const draft = buildDraftFromSmartQr(d);
  assert.equal(draft.productCondition, 'used_under_warranty');
  assert.equal(draft.merchantDeclarationText, 'نص إقرار المنشأة');
  assert.equal(draft.merchantAcceptedByUid, 'm-1');
});
