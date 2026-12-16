'use strict';

const { scrub, scrubMeta, scrubNames, detectNames } = require('./scrub');

/*
  الفهم السحابي: البرنامج بيبعت للمساعد اللي على الـ worker (نفس اللي بيخدم
  المكتبة) نص المحادثة + بيانات الحالة + ٨ مرشحين، والـ worker هو اللي بيكلم
  الموديل بمفتاحه. مفيش مفتاح على جهاز أحمد.

  قواعد:
  - مهلة قصيرة (٦ ثواني): لو الموديل اتأخر، منسيبش المستخدم مستني.
  - الموديل مسموحله يختار id من المرشحين بس. أي id غريب = رفض.
  - أي فشل بيرجّع ok:false، والبرنامج بيكمل بالمطابقة النصية.
*/

const DEFAULT_TIMEOUT = 6000;

function aiEndpoint(libraryUrl, override) {
  if (override) return String(override);
  try {
    const u = new URL(libraryUrl);
    return u.origin + '/api/suggest';
  } catch (err) {
    return '';
  }
}

async function suggestWithAi(options) {
  const opts = options || {};
  const endpoint = opts.endpoint || '';
  const started = Date.now();
  if (!endpoint) return { ok: false, error: 'لا يوجد رابط للمساعد', ms: 0 };
  const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : DEFAULT_TIMEOUT;
  const candidates = Array.isArray(opts.candidates) ? opts.candidates : [];
  if (!candidates.length) return { ok: false, error: 'لا توجد ردود مرشحة', ms: 0 };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  // زر الإيقاف في البانل بيقطع النداء في نفس اللحظة
  if (opts.signal && typeof opts.signal.addEventListener === 'function') {
    if (opts.signal.aborted) controller.abort();
    else opts.signal.addEventListener('abort', () => controller.abort());
  }
  // خطوتين: الأسماء المعروفة من الصفحة، وبعدها أي اسم لاقيناه جوه النص نفسه
  const scrubbedOnce = scrubNames(scrub(String(opts.conversation || '')), opts.names);
  const safeConversation = scrubNames(scrubbedOnce, detectNames(scrubbedOnce));
  try {
    const headers = { 'content-type': 'application/json', accept: 'application/json' };
    if (opts.password) headers['x-bolt-password'] = opts.password;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        // قبل أي نداء: نشيل الإيميل والتليفون ورقم الأوردر وأي رقم تسلسلي
        // الاسم مايتبعتش للسيرفر: بيتشال من النص، والبرنامج بيملا خانته محليًا
        conversation: safeConversation.slice(0, 12000),
        meta: scrubMeta(opts.meta || {}),
        scenario: opts.scenario || null,
        audience: opts.audience === 'driver' ? 'driver' : 'customer',
        language: opts.language || '',
        candidates: candidates.map((c) => ({
          id: c.id,
          title: c.title,
          case_title: c.caseTitle || c.title || '',
          reply_title: c.replyTitle || '',
          stage: c.stage || '',
          kind: c.kind || '',
          section: c.sectionName || '',
          review: Boolean(c.review),
          has_english: Boolean(c.hasEnglish),
          reply: String(c.rawM || c.body || '').slice(0, 700)
        }))
      }),
      signal: controller.signal
    });
    if (response.status === 401 || response.status === 403) {
      return { ok: false, error: 'رفض المساعد كلمة السر', ms: Date.now() - started };
    }
    if (!response.ok) {
      const errBody = await response.json().catch(() => null);
      const code = errBody && errBody.error ? String(errBody.error) : '';
      let message = 'استجاب المساعد بالرمز ' + response.status;
      if (code === 'library_unreachable') message = 'المساعد لا يستطيع الوصول إلى المكتبة الآن';
      else if (code === 'library_network_error') message = 'المساعد لا يستطيع الوصول إلى المكتبة (مشكلة شبكة)';
      else if (code === 'missing_password') message = 'كلمة سر المكتبة غير مُرسلة';
      return { ok: false, error: message, code, ms: Date.now() - started };
    }
    const body = await response.json().catch(() => null);
    if (!body || body.ok !== true) {
      return { ok: false, error: (body && body.error) ? String(body.error) : 'رد غير مفهوم من المساعد', ms: Date.now() - started };
    }
    const id = String(body.template_id || '');
    const known = candidates.some((c) => c.id === id);
    if (!known) {
      return { ok: false, error: 'اختار المساعد ردًّا غير مدرج في المرشحين', ms: Date.now() - started };
    }
    const rawFields = (body.fields && typeof body.fields === 'object') ? body.fields : {};
    // أي خانة اسمها اسم بتتجاهل: الاسم بيتحط محليًا من الصفحة
    const fields = {};
    for (const [key, value] of Object.entries(rawFields)) {
      if (/name|اسم/i.test(key)) continue;
      fields[key] = value;
    }
    const gender = ['m', 'f'].indexOf(String(body.gender || '')) >= 0 ? String(body.gender) : '';
    return {
      ok: true,
      templateId: id,
      fields,
      gender,
      genderReason: String(body.gender_reason || '').slice(0, 120),
      customerName: '',
      rejectedName: '',
      reason: arabicReason(String(body.reason || '')),
      stage: String(body.stage || '').slice(0, 200),
      nextStep: String(body.next_step || '').slice(0, 300),
      model: String(body.model || ''),
      ms: Date.now() - started
    };
  } catch (err) {
    const aborted = err && err.name === 'AbortError';
    return { ok: false, error: aborted ? 'تجاوز المساعد المهلة الزمنية' : String((err && err.message) || err), ms: Date.now() - started };
  } finally {
    clearTimeout(timer);
  }
}

/*
  بيملا الفراغات المعروفة في نص الرد. أي فراغ مش معروف بيفضل زي ما هو،
  والكارت بيقول إن فيه فراغ ناقص بدل ما يخبّيه.
*/
/*
  فلتر الاسم: الاسم اللي راجع من الموديل لازم يتقاطع مع واحد من المرشحين
  اللي طلعوا من الصفحة. لو مش متقاطع، بنرفضه ومبنخترعش.
*/
function normalizeAr(value) {
  return String(value || '')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0600-\u06FFA-Za-z ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function detectLanguage(text) {
  const value = String(text || '');
  const arabic = (value.match(/[\u0600-\u06FF]/g) || []).length;
  const latin = (value.match(/[A-Za-z]/g) || []).length;
  const total = arabic + latin;
  if (!total) return '';
  if (arabic / total >= 0.2) return 'ar';
  if (latin / total >= 0.5) return 'en';
  return '';
}

function isArabic(value) {
  return /[\u0600-\u06FF]/.test(String(value || ''));
}

/*
  نفس الحروف: تشابه ٦٠٪ على الأقل.
  حروف مختلفة (اسم لاتيني اتحوّل عربي): بنقبل لو عدد الكلمات واحد وطول كل
  كلمة قريب. ده بيمنع الأسماء البعيدة وبيسمح بالتحويل الصوتي.
*/
function sameScriptAccept(target, cand) {
  const tLetters = new Set(target.replace(/ /g, '').split(''));
  const cLetters = new Set(cand.replace(/ /g, '').split(''));
  let shared = 0;
  for (const ch of tLetters) if (cLetters.has(ch)) shared += 1;
  return shared / Math.max(1, tLetters.size) >= 0.6;
}

const FIRST_LETTER = {
  'ا': 'aeiou', 'أ': 'aeiou', 'إ': 'aeiou', 'آ': 'a', 'ع': 'aeiou', 'ب': 'b',
  'ت': 't', 'ث': 'ts', 'ج': 'jg', 'ح': 'h', 'خ': 'kx', 'د': 'd', 'ذ': 'dz',
  'ر': 'r', 'ز': 'z', 'س': 'sc', 'ش': 'sc', 'ص': 's', 'ض': 'd', 'ط': 't',
  'ظ': 'z', 'غ': 'g', 'ف': 'f', 'ق': 'kq', 'ك': 'kc', 'ل': 'l', 'م': 'm',
  'ن': 'n', 'ه': 'h', 'و': 'wvou', 'ي': 'yi', 'ى': 'a', 'ة': 't', 'ء': 'ae'
};

function firstLetterFits(arabicWord, latinWord) {
  const ar = String(arabicWord || '').trim().charAt(0);
  const la = String(latinWord || '').trim().charAt(0).toLowerCase();
  if (!ar || !la) return false;
  const allowed = FIRST_LETTER[ar];
  if (!allowed) return false;
  return allowed.indexOf(la) >= 0;
}

function crossScriptAccept(clean, candidate) {
  let a = String(clean).trim().split(/\s+/).filter(Boolean);
  let b = String(candidate).trim().split(/\s+/).filter(Boolean);
  if (!a.length || !b.length) return false;
  if (a.length === 1 && b.length > 1) b = [b[0]];
  if (b.length === 1 && a.length > 1) a = [a[0]];
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const diff = Math.abs(a[i].length - b[i].length);
    if (diff > 3) return false;
    const arabicFirst = isArabic(a[i]);
    if (arabicFirst && !firstLetterFits(a[i], b[i])) return false;
    if (!arabicFirst && !firstLetterFits(b[i], a[i])) return false;
  }
  return true;
}

/*
  إعادة صياغة نفس الرد بكلام تاني، مع تجنّب كل صياغة اتقالت قبل كده.
*/
async function rephraseReply(opts) {
  const o = opts || {};
  const endpoint = o.endpoint || '';
  const started = Date.now();
  if (!endpoint) return { ok: false, error: 'لا يوجد رابط للمساعد', ms: 0 };
  const timeoutMs = Number(o.timeoutMs) > 0 ? Number(o.timeoutMs) : DEFAULT_TIMEOUT;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = { 'content-type': 'application/json', accept: 'application/json' };
    if (o.password) headers['x-bolt-password'] = o.password;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        mode: 'rephrase',
        conversation: scrubNames(scrubNames(scrub(String(o.conversation || '')), o.names), detectNames(String(o.conversation || ''))).slice(0, 12000),
        reply: scrubNames(scrubNames(scrub(String(o.reply || '')), o.names), detectNames(String(o.reply || ''))).slice(0, 1200),
        avoid: Array.isArray(o.avoid) ? o.avoid.slice(0, 8) : [],
        language: o.language || '',
        audience: o.audience === 'driver' ? 'driver' : 'customer'
      }),
      signal: controller.signal
    });
    if (response.status === 401 || response.status === 403) {
      return { ok: false, error: 'رفض المساعد كلمة السر', ms: Date.now() - started };
    }
    if (!response.ok) return { ok: false, error: 'استجاب المساعد بالرمز ' + response.status, ms: Date.now() - started };
    const body = await response.json().catch(() => null);
    if (!body || body.ok !== true || !body.reply_text) {
      return { ok: false, error: (body && body.error) ? String(body.error) : 'لم تُرجع إعادة الصياغة نصًا جديدًا', ms: Date.now() - started };
    }
    return { ok: true, text: String(body.reply_text).slice(0, 1500), ms: Date.now() - started };
  } catch (err) {
    const aborted = err && err.name === 'AbortError';
    return { ok: false, error: aborted ? 'تجاوز المساعد المهلة الزمنية' : String((err && err.message) || err), ms: Date.now() - started };
  } finally {
    clearTimeout(timer);
  }
}

// سبب الاختيار لازم يظهر عربي؛ لو رجع إنجليزي بنستبدله بجملة عربية عامة
function arabicReason(text) {
  const value = String(text || '').trim().slice(0, 300);
  if (!value) return '';
  const letters = value.replace(/[^\p{L}]/gu, '');
  const arabic = (value.match(/[\u0600-\u06FF]/g) || []).length;
  if (!letters.length) return value;
  return arabic / letters.length >= 0.5 ? value : 'الاختيار مبني على حالة المحادثة ومرحلتها.';
}

function pickAcceptedName(name, candidates, language) {
  const clean = String(name || '').trim();
  if (!clean) return '';
  const list = Array.isArray(candidates) ? candidates : [];
  if (!list.length) return '';
  const target = normalizeAr(clean);
  if (!target) return '';
  if (language === 'en' && isArabic(clean)) return '';
  for (const c of list) {
    const raw = String(c.text || c);
    const cand = normalizeAr(raw);
    if (!cand) continue;
    if (cand === target) return clean;
    if (cand.indexOf(target) >= 0 || target.indexOf(cand) >= 0) return clean;
    if (isArabic(clean) !== isArabic(raw)) {
      if (crossScriptAccept(clean, raw)) return clean;
      continue;
    }
    if (sameScriptAccept(target, cand)) return clean;
  }
  return '';
}

/*
  في الإنجليزي مفيش "حضرتك": لو الاسم مش معروف بنشيل الفراغ بالكامل
  مع الفاصلة اللي حواليه، عشان الجملة تفضل سليمة.
*/
function stripPlaceholder(text, pattern) {
  let out = String(text || '');
  out = out.replace(new RegExp('[ \t]*[,،][ \t]*(?:' + pattern + ')', 'g'), '');
  out = out.replace(new RegExp('(?:' + pattern + ')[ \t]*[,،][ \t]*', 'g'), '');
  out = out.replace(new RegExp(pattern, 'g'), '');
  out = out.replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+/, '').replace(/[ \t]+$/, '');
  if (/^[a-z]/.test(out)) out = out.charAt(0).toUpperCase() + out.slice(1);
  return out;
}

function applyFields(body, fields, customerName) {
  let out = String(body || '');
  const map = Object.assign({}, fields || {});
  const name = String(customerName || map.customer_name || map['اسم العميل'] || '').trim();
  const replaceToken = (token, value) => {
    const safe = String(value == null ? '' : value);
    const pattern = new RegExp('\\{\\{\\s*' + token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\}\\}', 'g');
    out = out.replace(pattern, safe);
  };
  for (const [key, value] of Object.entries(map)) {
    if (value == null || value === '') continue;
    replaceToken(key, value);
  }
  if (name) {
    replaceToken('اسم العميل', name);
    replaceToken('customer', name);
  } else {
    const arabicBody = /[\u0600-\u06FF]/.test(String(out).replace(/\{\{[^}]*\}\}/g, ''));
    const token = '\\{\\{\\s*اسم العميل\\s*\\}\\}|\\{\\{\\s*customer(_?name)?\\s*\\}\\}';
    if (arabicBody) replaceToken('اسم العميل', 'حضرتك');
    else out = stripPlaceholder(out, token);
  }
  const missing = (out.match(/\{\{[^}]+\}\}/g) || []).map((t) => t.replace(/[{}]/g, '').trim());
  return { body: out, missing };
}

module.exports = { rephraseReply, suggestWithAi, applyFields, aiEndpoint, pickAcceptedName, detectLanguage, DEFAULT_TIMEOUT };
