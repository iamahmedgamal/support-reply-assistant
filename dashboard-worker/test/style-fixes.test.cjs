'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
const start = src.indexOf('  const STYLE_FIXES');
const end = src.indexOf('\n  }', src.indexOf('  function fixArabicStyle(')) + 4;
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src.slice(start, end) + '\nthis.fix = fixArabicStyle;', ctx);
const fix = ctx.fix;

test('a past-tense first person verb becomes plural', () => {
  assert.equal(fix('لقد تلقيت بلاغًا بخصوص رحلتك'), 'لقد تلقينا بلاغًا بخصوص رحلتك');
  assert.equal(fix('لقد رصدت مخالفة'), 'لقد رصدنا مخالفة');
});

test('a present-tense first person verb becomes plural', () => {
  assert.equal(fix('أفيدك بأن المبلغ وصل'), 'نفيدك بأن المبلغ وصل');
  assert.equal(fix('وأفيدك بأن المبلغ وصل'), 'ونفيدك بأن المبلغ وصل');
});

test('common spelling slips are corrected', () => {
  assert.equal(fix('لايوجد مبلغ'), 'لا يوجد مبلغ');
  assert.equal(fix('تم ارسال الرسالة'), 'تم إرسال الرسالة');
  assert.equal(fix('اكثر من مرة'), 'أكثر من مرة');
  assert.equal(fix('نحن نتواصل معك بخصوص'), 'نتواصل معك بخصوص');
});

test('a sentence addressed to the customer is left alone', () => {
  const t = 'إذا تلقيت الرسالة "بولت غير متوفر هنا بعد" فأبلغنا.';
  assert.equal(fix(t), t);
});
