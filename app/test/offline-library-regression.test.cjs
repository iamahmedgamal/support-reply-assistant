'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeLibrary, casesForAudience } = require('../src/library');
const { browse } = require('../src/manual');

const reply = (id, en, review = false, enReview = false) => ({
  id, kind: 'rider', review, ready: { m: 'Sample', f: 'Sample', en, en_review: enReview }
});

test('offline normalization preserves family ordering, provenance and token', () => {
  const input = { format: 'bolt-support-library', schema: 1, name_token: '{{example}}', cases: [
    { id: 'a', title: 'Item', family_id: 'group', family_rank: 4, replies: [
      { ...reply('a1', null), workflow_rank: 20 },
      { ...reply('a2', 'English'), workflow_rank: 10, prov: 'draft' }
    ] },
    { id: 'b', title: 'Item follow-up', family_id: 'group', family_rank: 4, replies: [
      { ...reply('b1', 'English'), workflow_rank: 1, compensation: { example: { m: 'Example', f: 'Example' } } }
    ] }
  ] };
  const online = normalizeLibrary(input);
  const offline = normalizeLibrary(JSON.parse(JSON.stringify(online)));
  assert.equal(offline.nameToken, '{{example}}');
  assert.equal(offline.cases[0].familyRank, 4);
  assert.equal(offline.cases[0].replies[1].prov, 'draft');
  assert.equal(offline.cases[1].replies[0].hasCompensation, true);
  assert.deepEqual(casesForAudience(offline.cases, 'customer', { groupFamilies: true })[0].replies.map(r => r.id),
    ['b1', 'a2', 'a1', 'b1-comp-1']);
});

test('missing English counts only cases without an eligible reviewed translation', () => {
  const library = normalizeLibrary({ cases: [
    { id: 'a', title: 'A', replies: [reply('a1', null), reply('a2', 'English')] },
    { id: 'b', title: 'B', replies: [reply('b1', null), reply('b2', 'Unreviewed', false, true)] },
    { id: 'c', title: 'C', replies: [reply('c1', 'Restricted', true)] }
  ] });
  const result = browse(library, { language: 'en' });
  assert.equal(result.englishMissing, 1);
  assert.deepEqual(result.cards.map(c => c.replyId), ['a2']);
});

/*
  الفهرس الإنجليزي: التست بيتحقق إن الفحص نفسه بيكشف النقص (مش بس بيقول
  «كله تمام»)، وإن كل عبارة إنجليزية بتتحول لكلمات عربية فعلية.
  المكتبة نفسها بكلمة سر، فالفحص على المكتبة الحقيقية بيشتغل جوه الأداة
  وبيظهر في التشخيص.
*/
test('the English index turns English complaints into Arabic terms and reports library gaps', () => {
  const { queryFor, coverage, ENTRIES } = require('../src/lexicon');
  const real = 'I cancelled the ride because, upon seeing the customer, I felt uncomfortable and concerned about my personal safety due to his suspicious appearance and inappropriate behaviour.';
  assert.equal(queryFor(real), 'سلوك غير مؤدب سوء');
  assert.equal(queryFor('my driver was impolite'), 'سلوك غير مؤدب سوء');
  assert.equal(queryFor('the driver was on the phone'), 'الهاتف الجوال الموبايل');
  // حالة «الحساب مقفول» من شاشته: لازم تروح لحظر بسبب عدم الدفع، مش «تم رفع الحظر»
  const blocked = 'why my account is blocked What payment? I still need help I pay always by cash how come I will not pay what is your evidence that I did not pay ? you just suspended my account without investigation? This is not fair';
  assert.equal(queryFor(blocked), 'حظر لم يدفع كاش');
  assert.equal(queryFor('my account is suspended, please help'), 'حظر');
  // شكوى عربي ما تتغيرش
  assert.equal(queryFor('الكابتن كان غير مؤذب'), 'الكابتن كان غير مؤذب');
  // المكتبة فيها «سلوك» بس مش فيها «تحرش» — لازم يبلّغ عن الناقص
  const lib = [{ title: 'سوء سلوك الكابتن' }, { title: 'تأخير الوصول' }];
  const result = coverage(lib, (x) => String(x));
  assert.equal(result.entries, ENTRIES.length);
  assert.ok(result.missing.length > 0, 'missing entries are reported');
  assert.ok(result.missing.some((m) => m.startsWith('harassment')), 'harassment reported missing');
  assert.ok(!result.missing.some((m) => m.startsWith('inappropriate behaviour')), 'behaviour is covered');
  // ومكتبة مغطية بالكامل = صفر ناقص
  const full = [{ title: ENTRIES.map((e) => e.ar.join(' ')).join(' ') }];
  assert.deepEqual(coverage(full, (x) => String(x)).missing, []);
});
