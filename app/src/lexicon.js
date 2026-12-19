'use strict';

/*
  فهرس إنجليزي/عربي للشكاوى.
  المكتبة مفاتيحها عربي، والشكوى ممكن تيجي إنجليزي. بدل ما نترجم الشكوى
  (ترجمة بتغلط)، كل مدخل هنا بيحوّل عبارة إنجليزية لكلمات عربية موجودة
  فعلاً في المكتبة. الرد نفسه مايترجمش أبدًا.

  كل مدخل لازم كلماته العربية تكون موجودة في المكتبة — فيه تست بيتأكد.
*/
const ENTRIES = [
  { en: ['harassment', 'harassed', 'harass', 'sexual harassment'], ar: ['تحرش'] },
  // الحساب المقفول بسبب عدم دفع: لازم الكلمتين مع بعض، وإلا «حظر» لوحدها بتجيب «تم رفع الحظر».
  { en: ['blocked', 'suspended', 'suspension', 'deactivated'], also: ['pay', 'cash', 'debt', 'owe', 'non-payment', 'unpaid', 'evidence'], ar: ['حظر', 'لم يدفع', 'كاش'] },
  { en: ['account is blocked', 'account has been blocked', 'account blocked', 'blocked', 'suspended', 'suspension', 'deactivated'], ar: ['حظر'] },
  { en: ['did not pay', 'not paid', 'non-payment', 'unpaid', 'debt', 'owe', 'owes'], ar: ['لم يدفع'] },
  { en: ['cash', 'by cash', 'cash payment'], ar: ['كاش'] },
  { en: ['negative balance', 'balance'], ar: ['رصيد'] },
  { en: ['inappropriate behaviour', 'inappropriate behavior', 'behaved inappropriately', 'impolite', 'rude', 'disrespectful', 'bad behaviour', 'bad behavior'], ar: ['سلوك', 'غير مؤدب', 'سوء'] },
  { en: ['uncomfortable', 'felt uncomfortable', 'not comfortable'], ar: ['غير مرتاح', 'مضايق'] },
  { en: ['personal safety', 'felt unsafe', 'unsafe', 'afraid', 'scared'], ar: ['سلامة', 'أمان'] },
  { en: ['suspicious appearance', 'suspicious', 'strange appearance'], ar: ['مظهر', 'شكل'] },
  { en: ['cancelled the ride', 'cancel the ride', 'cancelled', 'canceled'], ar: ['ألغى', 'إلغاء'] },
  { en: ['did not feel confident', 'not confident'], ar: ['غير مرتاح'] },
  { en: ['on the phone', 'using phone', 'talking on phone'], ar: ['الهاتف', 'الجوال', 'الموبايل'] },
  { en: ['different route', 'longer route', 'took a different way'], ar: ['مسار'] },
  { en: ['refused to pay'], ar: ['لم يدفع'] },
  { en: ['late', 'delayed', 'delay', 'took too long', 'waiting'], ar: ['تأخير', 'متأخر'] },
  { en: ['lost item', 'left my phone', 'forgot my bag'], ar: ['مفقود', 'غرض'] }
];

function escapeRe(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// الشكوى إنجليزي؟ (حروف لاتينية أكتر من عربية)
function isMostlyLatin(text) {
  const t = String(text || '');
  const latin = (t.match(/[A-Za-z]/g) || []).length;
  const arabic = (t.match(/[\u0600-\u06FF]/g) || []).length;
  return latin > 0 && latin >= arabic * 2;
}

/*
  المداخل مرتبة من الأخص للأعم. بناخد أول مدخلين بس: الشكوى الطويلة لو
  دخلت بكل كلماتها، التغطية تنزل تحت الحد والمطابقة تفشل — والكلمات العامة
  (سلامة، شكل، إلغاء) مش اللي بتحدد الفئة.
*/
const MAX_ENTRIES = 1;
function arabicTerms(text) {
  const t = String(text || '');
  const out = [];
  let used = 0;
  for (const entry of ENTRIES) {
    if (used >= MAX_ENTRIES) break;
    const hasEn = entry.en.some((phrase) => new RegExp('(?:^|[^A-Za-z])' + escapeRe(phrase) + '(?:[^A-Za-z]|$)', 'i').test(t));
    const hasAlso = !entry.also || entry.also.some((phrase) => new RegExp('(?:^|[^A-Za-z])' + escapeRe(phrase) + '(?:[^A-Za-z]|$)', 'i').test(t));
    if (hasEn && hasAlso) {
      out.push.apply(out, entry.ar);
      used += 1;
    }
  }
  return Array.from(new Set(out));
}

/*
  استعلام المطابقة: لو الشكوى إنجليزي، بنستخدم الكلمات العربية اللي الفهرس
  لاقاها بدل النص الإنجليزي (النص الإنجليزي مش في المكتبة فبيخفّض التغطية).
*/
function queryFor(text) {
  const raw = String(text || '').trim();
  if (!isMostlyLatin(raw)) return raw;
  const terms = arabicTerms(raw);
  return terms.length ? terms.join(' ') : raw;
}

/*
  تغطية الفهرس للمكتبة الحقيقية. المكتبة بتتسحب بكلمة سر، فالتست في البناء
  مايقدرش يقراها — الفحص ده بيشتغل جوه الأداة على المكتبة المحمّلة فعلاً،
  وبيتعرض في التشخيص. أي مدخل مش موجود في المكتبة بيبان بالاسم.
*/
function coverage(cases, normalize) {
  const norm = typeof normalize === 'function' ? normalize : (x) => String(x || '');
  const corpus = norm((cases || []).map((c) => (c.title || '') + ' ' + (c.sectionName || '') + ' ' + (c.hubName || '')).join(' '));
  const missing = [];
  for (const entry of ENTRIES) {
    const hit = entry.ar.some((term) => corpus.includes(norm(term)));
    if (!hit) missing.push(entry.en[0] + ' -> ' + entry.ar.join(' / '));
  }
  return { entries: ENTRIES.length, missing };
}

module.exports = { ENTRIES, isMostlyLatin, arabicTerms, queryFor, coverage };
