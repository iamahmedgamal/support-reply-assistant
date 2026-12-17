'use strict';

/*
  بحث يدوي في المكتبة + تصفّحها من غير قراءة الشاشة.

  الفكرة الأصلية من نسخة Desk.html اللي اتعملت في مراجعة 3.1: لو قراءة الشاشة
  فشلت أو العميل لسه بعت رسالة مش ظاهرة، تقدر تلزق نص الرسالة وتلاقي الرد من
  المكتبة المحمّلة، أو تتصفّح المكتبة كلها بالجمهور واللغة.

  الترتيب هنا بيستخدم محرك المطابقة اللي في البرنامج نفسه (matcher.js) — مفيش
  محرك تاني ولا أوزان جديدة، عشان نتيجة البحث اليدوي تبقى نفس نتيجة القراءة.
  الملف ده نضيف (pure): بياخد مكتبة ويرجّع كروت، من غير شبكة ولا ملفات.
*/

const { casesForAudience, pickReply } = require('./library');
const { createMatcher } = require('./matcher');

/* النسخة الإنجليزية بتتخزن في ready.en / ready.en_f، والنسخة القديمة في original */
function englishOf(reply) {
  const ready = reply.ready || {};
  const original = reply.original || {};
  return {
    m: String((reply.english && reply.english.m) || ready.en || ''),
    f: String((reply.english && reply.english.f) || ready.en_f || ready.en || '')
  };
}

function replyEligible(reply, language) {
  if (!reply || reply.review || reply.missing || reply.prov === "ours" || reply.compensationLabel || !["rider","captain"].includes(reply.kind)) return false;
  if (language === "en") return hasEnglish(reply) && !reply.english?.review && !reply.ready?.en_review;
  return Boolean(String(reply.ready?.m || reply.ready?.f || "").trim());
}

function hasEnglish(reply) {
  const en = englishOf(reply);
  return Boolean(en.m || en.f);
}

/*
  كارت واحد بنفس شكل الكروت اللي الواجهة بتعرف ترسمها (نفس اللي في candidateList).
  percent = null معناها «مفيش ترتيب» (تصفّح)، والواجهة بتسيب خانة النسبة فاضية.
*/
function makeCard(caseItem, reply, options) {
  const opts = options || {};
  const language = opts.language === 'en' ? 'en' : 'ar';
  const gender = opts.gender === 'female' ? 'female' : (opts.gender === 'male' ? 'male' : '');
  const ready = reply.ready || {};
  const en = englishOf(reply);
  const english = Boolean(en.m || en.f);
  if (!replyEligible(reply, language)) return null;

  const wanted = gender === 'female' ? 'f' : 'm';
  const other = wanted === 'f' ? 'm' : 'f';
  const source = language === 'en' ? en : { m: ready.m || '', f: ready.f || '' };
  const body = source[wanted] || source[other] || '';
  if (!body) return null;

  const choices=opts.single ? [] : stageChoices(caseItem,opts);
  return {
    choices,
    id: caseItem.id,
    replyId: reply.id,
    prov: reply.prov || '',
    title: caseItem.title || reply.title || '',
    caseTitle: caseItem.title || '',
    replyTitle: reply.title || '',
    stage: reply.stage || '',
    kind: reply.kind || '',
    review: Boolean(reply.review),
    enReview: Boolean((reply.english && reply.english.review) || ready.en_review),
    hasEnglish: english,
    sectionName: caseItem.sectionName || 'بدون قسم',
    percent: opts.percent === null || opts.percent === undefined ? null : opts.percent,
    rawM: language === 'en' ? en.m : (ready.m || ''),
    rawF: language === 'en' ? en.f : (ready.f || ''),
    langFallback: false,
    fields: reply.fields || [],
    kindLabel: opts.kindLabel || '',
    variants: language === 'en' ? [] : (caseItem.replies || []).filter(r => !r.review && r.id.startsWith(reply.id + '-comp-')).map((r) => ({ id: r.id, label: r.compensationLabel || '', m: (r.ready && r.ready.m) || '', f: (r.ready && r.ready.f) || '' })),
    approximated: !source[wanted] && Boolean(source[other]),
    method: 'text',
    reason: ''
  };
}

/* الرد اللي هنعرضه للكيس: نفس اختيار البرنامج (نوع الجمهور، وبعدها النوع) */
function stageChoices(item,options) {
  const all=item.replies.filter(r=>!r.compensationLabel);
  if(all.length<2)return [];
  return all.map(r=>{
    const card=makeCard(item,r,{...options,single:true});
    return {label:[r.sourceCaseTitle && r.sourceCaseTitle!==item.title?r.sourceCaseTitle:"",r.title||r.stage||r.id].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(" · "),card:replyEligible(r,options.language) ? card : null};
  });
}
function replyFor(caseItem, gender, language) {
  const replies=caseItem.replies.filter(r=>replyEligible(r,language));
  const picked = pickReply({...caseItem,replies}, { gender });
  if (!picked) return null;
  return { reply: picked.reply, label: picked.label };
}

function countEnglishMissing(cases, language) {
  if (language !== 'en') return 0;
  let missing = 0;
  for (const caseItem of cases) {
    const eligible = caseItem.replies.filter(r => replyEligible(r,"ar"));
    if (!eligible.length) continue;
    if (!eligible.some(r => replyEligible(r,"en"))) missing += 1;
  }
  return missing;
}

/*
  بحث: بيرجّع أقرب ٨ أكياس للرسالة اللي اتلزقت، بنفس ترتيب محرك المطابقة.
*/
function search(library, options) {
  const opts = options || {};
  const all = (library && library.cases) || [];
  const audience = opts.audience === 'driver' ? 'driver' : 'customer';
  const language = opts.language === 'en' ? 'en' : 'ar';
  const cases = casesForAudience(all, audience);
  const query = String(opts.query || '').trim();
  const limit = Math.max(1, Math.min(20, Number(opts.limit) || 8));
  if (!query) return { cards: [], englishMissing: 0, total: 0 };

  const matcher = createMatcher(cases);
  const results = matcher.match(query, limit * 2);
  const cards = [];
  for (const result of results) {
    const caseItem = cases.find((c) => c.id === result.id);
    if (!caseItem) continue;
    const picked = replyFor(caseItem, opts.gender, language);
    if (!picked) continue;
    const card = makeCard(caseItem, picked.reply, {
      language, gender: opts.gender, percent: result.percent, kindLabel: picked.label
    });
    if (!card) continue;
    cards.push(card);
    if (cards.length >= limit) break;
  }
  return { cards, englishMissing: countEnglishMissing(cases, language), total: cases.length };
}

/*
  تصفّح: المكتبة كلها (أو قسم معيّن) من غير بحث، بحد أقصى limit كارت.
*/
function browse(library, options) {
  const opts = options || {};
  const all = (library && library.cases) || [];
  const audience = opts.audience === 'driver' ? 'driver' : 'customer';
  const language = opts.language === 'en' ? 'en' : 'ar';
  const cases = casesForAudience(all, audience,{groupFamilies:true});
  const limit = Math.max(1, Math.min(200, Number(opts.limit) || 40));
  const cards = [];
  for (const caseItem of cases) {
    const picked = replyFor(caseItem, opts.gender, language);
    if (!picked) continue;
    const card = makeCard(caseItem, picked.reply, {
      language, gender: opts.gender, percent: null, kindLabel: picked.label
    });
    if (!card) continue;
    cards.push(card);
    if (cards.length >= limit) break;
  }
  return { cards, englishMissing: countEnglishMissing(cases, language), total: cases.length };
}

module.exports = { stageChoices, search, browse, englishOf, hasEnglish, replyEligible };
