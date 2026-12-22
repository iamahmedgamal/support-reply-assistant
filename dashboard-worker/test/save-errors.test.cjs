'use strict';
/*
  الحفظ والنشر مايفشلوش بصمت:
  - 413 لازم يقول الحجم والحد بالكيلو، مش «تحقق من الاتصال».
  - جملة التعويض/الخصم تتحط قبل الختام الثابت، مش بعده.
  - السطور اللي فيها ترقيم لوحده بتتشال من الرد المنسوخ.
*/
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');

function pick(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, 'markers not found: ' + startMarker);
  return source.slice(start, end);
}

function context() {
  const ctx = {
    fmtNum: (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','),
    toast: () => {},
    showGate: () => {},
    $: () => ({ textContent: '' }),
    state: { store: {} },
    settings: () => ({}),
    compText: () => '',
    discSentence: () => ''
  };
  vm.createContext(ctx);
  return ctx;
}

test('413 names the real size and limit in kilobytes', () => {
  const ctx = context();
  vm.runInContext(pick('  function saveErrorText(e) {', '  async function persist()') + '\nthis.saveErrorText = saveErrorText;', ctx);
  const text = ctx.saveErrorText({ status: 413, payload: { error: 'too large', size: 752914, limit: 512 * 1024 } });
  assert.match(text, /أكبر من المسموح/);
  assert.match(text, /735 كيلو من 512\)/);
  assert.doesNotMatch(text, /الاتصال/);
});

test('a network failure says it is a network failure', () => {
  const ctx = context();
  vm.runInContext(pick('  function saveErrorText(e) {', '  async function persist()') + '\nthis.saveErrorText = saveErrorText;', ctx);
  assert.match(ctx.saveErrorText({ status: 0 }), /الاتصال/);
  assert.match(ctx.saveErrorText({ status: 409, payload: { error: 'stale store; reload before saving' } }), /حدّث الصفحة/);
});

test('compensation goes before the fixed closing, never after it', () => {
  const ctx = context();
  vm.runInContext(pick('  function beforeClosing(body, extra) {', '  function textFor(r, name) {') + '\nthis.beforeClosing = beforeClosing;', ctx);
  const body = 'حياك الله عزيزي محمد، شكرًا لتواصلك معنا.\nمعك أحمد من فريق بولت.\n\nتشرفنا بخدمتك، فريق بولت';
  const out = ctx.beforeClosing(body, 'المبلغ رجع لمحفظة بولت.');
  assert.equal(out.trim().split('\n').pop(), 'تشرفنا بخدمتك، فريق بولت');
  assert.match(out, /المبلغ رجع لمحفظة بولت\.\nتشرفنا بخدمتك/);
});

test('blank punctuation-only lines never reach the copied reply', () => {
  const ctx = context();
  vm.runInContext(pick('  function tidyReply(text) {', '  function beforeClosing(body, extra) {') + '\nthis.tidyReply = tidyReply;', ctx);
  const out = ctx.tidyReply('حياك الله عزيزي محمد،\n،\nشكرًا لتواصلك معنا.\n\n\nتشرفنا بخدمتك، فريق بولت');
  assert.doesNotMatch(out, /\n،/);
  assert.doesNotMatch(out, /\n{3,}/);
  assert.match(out, /شكرًا لتواصلك معنا\.\n\nتشرفنا بخدمتك/);
});

test('the library speaks for the team, never for one person', () => {
  const ctx = context();
  vm.runInContext(pick('function employeeVoice(value) {', 'function refineCourtesy(value,kind) {') + '\nthis.employeeVoice = employeeVoice;', ctx);
  const out = ctx.employeeVoice('حياك الله عزيزي محمد، شكرًا لتواصلك معي.\nمعك أحمد من فريق بولت.\nيسعدني تعاونك، فريق بولت');
  assert.match(out, /شكرًا لتواصلك معنا\./);
  assert.match(out, /يسعدنا تعاونك/);
  assert.doesNotMatch(out, /معي|يسعدني|أرجو|أود/);
  assert.match(out, /معك أحمد من فريق بولت/);
  assert.match(out, /فريق بولت$/);
  /* الإنجليزي مالوش جمع: صوته بيتحدد في fixEnglish («This is [اسم]» = متكلم مفرد). */
  assert.equal(ctx.employeeVoice('I will follow up with you.'), 'I will follow up with you.');
  assert.equal(ctx.employeeVoice('Thank you for contacting me.'), 'Thank you for contacting me.');
});

test('a case with no procedure hides the button instead of showing the lone dash', () => {
  assert.doesNotMatch(source, /\u0627\u0644\u0625\u062c\u0631\u0627\u0621 \u2014/);
  assert.match(source, /\$\("#proc-btn"\)\.hidden = !hasProc;/);
});

test('the retired compensation wording never reaches a customer, even from stored settings', () => {
  const ctx = { settings: () => ({ comp: {} }) };
  vm.createContext(ctx);
  vm.runInContext(pick('  const DEFAULT_COMP = {', '  const DISC_SENTENCE = {') + '\nthis.DEFAULT_COMP = DEFAULT_COMP;', ctx);
  vm.runInContext(pick('  const RETIRED_COMP = {', '  const FONT_DEF =') + '\nthis.compText = compText;', ctx);

  // المخزن لسه فيه النص القديم بالحرف → بنستخدم النص الجديد
  ctx.settings = () => ({ comp: {
    wallet: 'سيتم استرداد المبلغ إلى محفظتك في تطبيق بولت لاستخدامه في رحلاتك القادمة.',
    original: 'سيتم إرجاع المبلغ إلى طريقة الدفع الأصلية.'
  } });
  assert.equal(ctx.compText('wallet'), 'المبلغ رجع لمحفظة بولت لاستخدامه في رحلاتك القادمة.');
  assert.equal(ctx.compText('original'), 'المبلغ رجع لطريقة الدفع الأصلية.');

  // نص المستخدم بنفسه بيتحترم
  ctx.settings = () => ({ comp: { wallet: 'المبلغ رجع لمحفظتك.' } });
  assert.equal(ctx.compText('wallet'), 'المبلغ رجع لمحفظتك.');
});

test('a store copy of a library case never hides the case', () => {
  // كيس موجود في المكتبة وفي المخزن بنفس الـid: الفلتر بيمنع كارت مكرر،
  // والدمج مايشيلش الكارت الهدف.
  assert.match(source, /if\(libIds\.has\(c\.id\)\)continue;/);
  assert.match(source, /if \(c\.id !== target\.id\) drop\.add\(c\.id\);/);
});
