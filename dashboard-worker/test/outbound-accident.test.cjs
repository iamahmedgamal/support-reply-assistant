'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
const start = src.indexOf('  const OUTBOUND_TITLE_RE');
const end = src.indexOf('\n  }', src.indexOf('  function isOutboundReply(')) + 4;
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src.slice(start, end) + '\nthis.isOut = isOutboundReply;', ctx);
const isOut = ctx.isOut;

test('the accident driver reply counts as outbound, so it loses the thanks line', () => {
  assert.equal(isOut({ title: 'حادث بسيط - عميل' }, { kind: 'captain', title: '' }), true);
  assert.equal(isOut({ title: 'حادث جسيم - عميل' }, { kind: 'captain', title: '' }), true);
});

test('the accident customer reply stays inbound', () => {
  assert.equal(isOut({ title: 'حادث بسيط - عميل' }, { kind: 'rider', title: '' }), false);
});

test('an account-stop notice is outbound, a blocked-account question is not', () => {
  assert.equal(isOut({ title: 'إيقاف الحساب بسبب سلوك غير لائق - كابتن' }, { kind: 'captain' }), true);
  assert.equal(isOut({ title: 'حسابي محظور' }, { kind: 'rider' }), false);
});
