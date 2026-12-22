'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
const start = src.indexOf('  const SYN = {');
const end = src.indexOf('  /* كلمات بحث مساعدة لكل رد');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src.slice(start, end) + '\nthis.tok = tok; this.arNorm = arNorm;', ctx);
const tok = ctx.tok;

test('the same situation is reached from different words', () => {
  const same = (a, b) => assert.deepEqual(tok(a), tok(b), a + ' vs ' + b);
  same('سيارة مختلفة', 'عربية مختلفة');
  same('سيارة مختلفة', 'مركبة مختلفة');
  same('سيارة', 'أتوبيس');
  same('كابتن', 'سواق');
  same('راكب', 'زبون');
  same('ضاع', 'نسيت');
  same('خبطة', 'تصادم');
  same('أسف', 'اعتذار');
  same('تعليق الحساب', 'إيقاف الحساب');
  same('تحصيل', 'فلوس');
});

test('letter variants and the article do not change the word', () => {
  assert.deepEqual(tok('السيارة'), tok('سياره'));
  assert.deepEqual(tok('والسيارة'), tok('سيارة'));
  assert.deepEqual(tok('بالعربية'), tok('عربية'));
  assert.deepEqual(tok('للكابتن'), tok('كابتن'));
  assert.deepEqual(tok('إيقاف'), tok('ايقاف'));
});

test('English and Arabic reach the same case word', () => {
  assert.deepEqual(tok('car'), tok('مركبة'));
  assert.deepEqual(tok('driver'), tok('كابتن'));
  assert.deepEqual(tok('customer'), tok('عميل'));
  assert.deepEqual(tok('accident'), tok('حادث'));
  assert.deepEqual(tok('refund'), tok('استرداد'));
});
