import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appendTemplateText,
  CLAIM_ISSUE_TEMPLATES,
  SERVICE_FAULT_TEMPLATES,
} from './claimReplyTemplates';

test('appendTemplateText fills an empty field', () => {
  assert.equal(appendTemplateText('', 'نص جاهز'), 'نص جاهز');
  assert.equal(appendTemplateText('   ', 'نص جاهز'), 'نص جاهز');
});

test('appendTemplateText keeps what the user typed', () => {
  assert.equal(appendTemplateText('عندي مشكلة', 'لا يعمل'), 'عندي مشكلة — لا يعمل');
  assert.equal(appendTemplateText('عندي مشكلة.', 'لا يعمل'), 'عندي مشكلة. لا يعمل');
});

test('appendTemplateText does not duplicate the same template', () => {
  const once = appendTemplateText('', CLAIM_ISSUE_TEMPLATES[0].textAr);
  assert.equal(appendTemplateText(once, CLAIM_ISSUE_TEMPLATES[0].textAr), once);
});

test('claim templates cover the common faults with editable text', () => {
  assert.ok(CLAIM_ISSUE_TEMPLATES.length >= 12);
  for (const tpl of [...CLAIM_ISSUE_TEMPLATES, ...SERVICE_FAULT_TEMPLATES]) {
    assert.ok(tpl.labelAr.length > 0 && tpl.textAr.length > 5);
    assert.ok(tpl.labelEn.length > 0 && tpl.textEn.length > 5);
  }
});
