'use strict';

/*
  قبل أي نداء للسيرفر: بنشيل معرّفات العميل من النص.
  الإيميل، التليفون، رقم الأوردر، وأي رقم تسلسلي طويل → بدائل واضحة.
  اللي الموديل محتاجه فعلاً (وصف المشكلة، الميعاد، المبلغ) بيفضل زي ما هو.
*/

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// تليفون: من ٩ لـ ١٥ رقم، ممكن يبقى فيه + ومسافات وشرطات وأقواس
const PHONE = /(?:\+|00)[\d\u0660-\u0669][\d\u0660-\u0669\s().-]{7,18}[\d\u0660-\u0669]/g;
// أي رقم طويل: ١١ رقم أو أكتر = تليفون، من ٦ لـ ١٠ = رقم أوردر/تسلسلي
const LONG_NUMBER = /\b[\d\u0660-\u0669]{6,}\b/g;
const SERIAL = /\b[A-Z]{2,}[A-Z0-9-]{2,}\d{3,}\b/g;
// بطاقة: ١٣ لـ ١٩ رقم، بمسافات أو شرطات
const CARD = /\b(?:\d[ -]?){13,19}\b/g;

function digitCount(text) {
  return (String(text).match(/[\d\u0660-\u0669]/g) || []).length;
}

function scrub(text) {
  let out = String(text == null ? '' : text);
  out = out.replace(EMAIL, '[email]');
  out = out.replace(SERIAL, '[id]');
  out = out.replace(CARD, '[card]');
  out = out.replace(PHONE, '[phone]');
  out = out.replace(LONG_NUMBER, (match) => (digitCount(match) >= 11 ? '[phone]' : '[order id]'));
  return out;
}

// بيانات البانل: بنشيل القيم اللي هي معرّفات، وبنسيب الحالة والنوع والمدينة
// الحقول اللي بنحتفظ بمعناها (مش معرّفات) حتى لو اسمها فيه كلمة قريبة
const KEEP_FIELDS = /(status|state|type|persona|tier|safety|city|country|language|brand|source|reputation|الحالة|النوع|الشخص|المدينة|البلد|اللغة|العلامة|المصدر)/i;
const ID_FIELDS = /(email|e-mail|mail|phone|mobile|tel|order|orderid|order id|case id|caseid|ref|reference|tracking|serial|account|iban|card|address|street|building|floor|apt|apartment|zip|postal|إيميل|ايميل|بريد|تليفون|تلفون|هاتف|جوال|موبايل|أوردر|اوردر|طلب|رقم الطلب|رقم الاوردر|مرجع|حساب|بطاقة|عنوان|شارع|عمارة|شقة|دور|رمز بريدي|رمز البريد)/i;

function scrubMeta(meta) {
  const out = {};
  for (const [key, value] of Object.entries(meta || {})) {
    const text = String(value == null ? '' : value);
    if (KEEP_FIELDS.test(key)) out[key] = scrub(text);
    else out[key] = ID_FIELDS.test(key) ? '[redacted]' : scrub(text);
  }
  return out;
}

/*
  الاسم مايطلعش للسيرفر: بنشيله من النص قبل أي نداء.
  بنستبدل كل شكل من أشكاله اللي طلعت من الصفحة.
*/
function scrubNames(text, names) {
  let out = String(text == null ? '' : text);
  const list = (Array.isArray(names) ? names : [])
    .map((n) => String(n == null ? '' : n).trim())
    .filter((n) => n.length >= 2)
    .sort((a, b) => b.length - a.length);
  for (const name of list) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(escaped, 'gi'), '[name]');
  }
  return out;
}

/*
  كشف الأسماء اللي جوه النص نفسه: الاسم ممكن يبان في المحادثة مش في خانة الاسم بس.
  لاتيني: كلمتين أو تلاتة بحرف كبير (مع استثناء كلمات الواجهة والشركات).
  عربي: اللي بييجي بعد «أنا / اسمي / معاك».
*/
const NAME_STOP = /^(customer|support|google|chrome|beehive|windows|order|case|status|driver|rider|bolt|english|arabic|monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i;
function detectNames(text) {
  const s = String(text == null ? '' : text);
  const found = new Set();
  const latin = s.match(/\b[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,}){1,2}\b/g) || [];
  for (const hit of latin) {
    if (hit.split(/\s+/).some((w) => NAME_STOP.test(w))) continue;
    found.add(hit);
  }
  const arabic = s.match(/(?:أنا|انا|اسمي|اسمى|معك|معاك|معايا)\s+[\u0600-\u06FF]{2,}(?:\s+[\u0600-\u06FF]{2,})?/g) || [];
  for (const hit of arabic) {
    const tail = hit.replace(/^(?:أنا|انا|اسمي|اسمى|معك|معاك|معايا)\s+/, '').trim();
    if (tail.length >= 4) found.add(tail);
  }
  return Array.from(found);
}

/*
  سطر سجل بلا محتوى عميل: مفيش نص كيس، مفيش اسم، مفيش رقم.
  بنسيب الشكل التقني (اسم ملف، كود، رمز HTTP) ونشيل أي كلام عربي وأي رقم.
*/
function scrubLog(text) {
  let out = String(text == null ? '' : text);
  out = scrub(out);
  out = out.replace(/[\u0600-\u06FF][\u0600-\u06FF\s،.:؛!؟"'«»()\-]*/g, '[نص] ');
  out = out.replace(/\d+/g, '#');
  out = out.replace(/\s{2,}/g, ' ').trim();
  return out.slice(0, 400);
}

module.exports = { scrub, scrubMeta, scrubNames, scrubLog, detectNames };
