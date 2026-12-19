'use strict';

/*
  مطابقة عربية بسيطة: تطبيع + مطابقة جزئية + تحمل غلطة حرف + سينونيمس.
  الملف ده نضيف (pure): بياخد نص ومكتبة وبيرجع نتايج، من غير أي شبكة أو ملفات.
*/

// تشكيل + علامات قرآنية + تطويل
const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

// أ إ آ ٱ → ا | ى → ي | ة → ه | ؤ → و | ئ → ي | ء → (بتتشال)
const LETTER_MAP = {
  '\u0623': '\u0627', // أ
  '\u0625': '\u0627', // إ
  '\u0622': '\u0627', // آ
  '\u0671': '\u0627', // ٱ
  '\u0649': '\u064A', // ى
  '\u0629': '\u0647', // ة
  '\u0624': '\u0648', // ؤ
  '\u0626': '\u064A', // ئ
  '\u0621': ''        // ء
};

const STOPWORDS = new Set([
  'في', 'من', 'الي', 'علي', 'عن', 'مع', 'ان', 'انا', 'انت', 'انتي', 'هو', 'هي', 'هم', 'هما',
  'احنا', 'انتم', 'كان', 'كانت', 'كانو', 'يكون', 'تكون', 'هذا', 'هذه', 'ذلك', 'تلك',
  'التي', 'الذي', 'اللي', 'ده', 'دي', 'دا', 'دول', 'مش', 'ما', 'لا', 'لم', 'لن', 'قد',
  'كل', 'بعض', 'عند', 'عندي', 'عنده', 'عندها', 'لو', 'اذا', 'او', 'ثم', 'بس', 'كمان',
  'جدا', 'اوي', 'يعني', 'برضو', 'بردو', 'هنا', 'هناك', 'الان', 'بين', 'حتي', 'اي', 'ايه',
  'يا', 'و', 'ف', 'ب', 'ك', 'ل', 'لي', 'له', 'لها', 'ليه', 'انه', 'انها', 'علشان', 'عشان', 'بحيث', 'كده', 'كدا',
  'the','a','an','to','of','in','on','at','for','and','or','is','are','was','were','i','my','me','you','your','it','this','that','have','has','had','with','from','please','thank','thanks',
  'السلام', 'عليكم', 'ورحمه', 'وبركاته', 'مرحبا', 'اهلا', 'وسهلا', 'شكرا', 'لو_سمحت'
]);

// سينونيمس بسيطة: أي كلمتين في نفس المجموعة بيتحسبوا متطابقين
const SYNONYM_GROUPS = [
  ['فلوس', 'مبلغ', 'مال', 'رصيد', 'محفظه', 'مستحقات', 'ارباح', 'عائد', 'كاش', 'حواله', 'دفع', 'سعر', 'تكلفه', 'قيمه', 'مصاري', 'مبالغ'],
  ['كابتن', 'سواق', 'سائق', 'درايفر', 'مندوب', 'كباتن'],
  ['حساب', 'اكونت', 'بروفايل', 'الصفحه'],
  ['تطبيق', 'ابليكيشن', 'برنامج', 'اب'],
  ['الغاء', 'الغي', 'اتلغي', 'ملغي', 'كنسل', 'الغيت', 'يلغي', 'الغت', 'ملغيه'],
  ['تاخير', 'متاخر', 'اتاخر', 'يتاخر', 'تاخر', 'متاخره'],
  ['مشكله', 'عطل', 'خلل', 'باظ', 'مابيفتحش', 'واقف', 'معلق', 'معطل', 'خربان', 'عطلان'],
  ['سرقه', 'سرق', 'اتسرق', 'يسرق', 'مسروق', 'سارق', 'نهب'],
  ['ضايع', 'مفقود', 'نسيت', 'نسيتها', 'نسيته', 'ضاعت'],
  ['تحرش', 'ايحاءات', 'مضايقات'],
  ['حادث', 'اصطدام', 'خبطه', 'تصادم', 'اصابات', 'اصابه'],
  ['تهديد', 'وعيد', 'ترهيب', 'تهديدات'],
  ['تعويض', 'استرداد', 'استرجاع', 'ريفند'],
  ['ايقاف', 'حظر', 'بلوك', 'تعليق', 'موقوف', 'تجميد', 'محظور'],
  ['وثايق', 'مستندات', 'رخصه', 'اوراق', 'استماره', 'تسجيل'],
  ['شكوي', 'اعتراض', 'تظلم', 'بلاغ', 'شكاوى'],
  ['راكب', 'عميل', 'عميله', 'مستخدم', 'زبون', 'عملاء'],
  ['سحب', 'تحويل', 'ايداع', 'بنك'],
  ['تقييم', 'ريتنج', 'نجوم', 'تقييمات'],
  ['سرعه', 'بيسرع', 'متهور', 'تهور', 'يسرع'],
  ['موبايل', 'هاتف', 'تليفون', 'جوال', 'شاشه'],
  ['عربيه', 'سياره', 'مركبه', 'سيارات', 'مركبات'],
  ['سكران', 'سكير', 'مسكر', 'خمر', 'كحول', 'مخدرات', 'مخدر', 'حشيش'],
  ['وسخ', 'وسخه', 'متسخ', 'قذر', 'قذره', 'ريحه', 'دخان', 'تدخين'],
  ['تكييف', 'مكيف', 'مكيفات', 'تبريد'],
  ['كلام', 'الفاظ', 'شتيمه', 'سب', 'اهانه'],
  ['رفض', 'رفضه', 'رافض'],
  ['خصم', 'اتخصم', 'محسوب', 'اتحسب', 'تحصيل'],
  ['اختلاف', 'مختلف', 'مختلفه'],
  ['مسار','طريق','مسلك','route'],
  ['انهاء','انهى','اغلاق','اغلق','finish','ended']
];

const SYNONYMS = new Map();
for (const group of SYNONYM_GROUPS) {
  const normalized = group.map((w) => normalizeWord(w)).filter(Boolean);
  for (const word of normalized) {
    if (!SYNONYMS.has(word)) SYNONYMS.set(word, new Set());
    for (const other of normalized) SYNONYMS.get(word).add(other);
  }
}

// مفتاح السينونيم بيتطبّع حروفه بس (من غير شيل «ال» أو واو العطف)
function normalizeWord(word) {
  return normalizeText(String(word)).replace(/\s+/g, '_');
}

function normalizeText(input) {
  if (input === null || input === undefined) return '';
  let s = String(input);
  s = s.replace(DIACRITICS, '');
  s = s.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)); // ٠-٩
  s = s.replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0)); // ۰-۹
  let out = '';
  for (const ch of s) out += Object.prototype.hasOwnProperty.call(LETTER_MAP, ch) ? LETTER_MAP[ch] : ch;
  out = out.toLowerCase();
  out = out.replace(/[^\p{L}\p{N}]+/gu, ' ');
  return out.trim();
}

// شيل «ال» وأخواتها من أول الكلمة
function stripPrefixes(token) {
  const prefixes = ['وال', 'بال', 'كال', 'فال', 'لل', 'ال'];
  for (const p of prefixes) {
    if (token.length - p.length >= 3 && token.startsWith(p)) return token.slice(p.length);
  }
  // و/ف العطف في الأول: «وتهور» → «تهور»
  if (token.length >= 4 && (token[0] === '\u0648' || token[0] === '\u0641')) {
    return token.slice(1);
  }
  return token;
}

/*
  التقطيع: بنشيل «ال» من الشكل الخام الأول (علشان «إلغاء» ما تبقاش «غا»)،
  وبعدين بنطبّع الحروف. يعني «والحساب» → «حساب» و«إلغاء» → «الغا».
*/
function tokenize(input) {
  if (input === null || input === undefined) return [];
  let raw = String(input).replace(DIACRITICS, '');
  raw = raw.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  raw = raw.replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
  raw = raw.toLowerCase();
  const pieces = raw.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const tokens = [];
  for (const piece of pieces) {
    const stripped = stripPrefixes(piece);
    const token = normalizeText(stripped).replace(/\s+/g, '');
    if (!token) continue;
    if (STOPWORDS.has(token) || STOPWORDS.has(normalizeText(piece))) continue;
    if (token.length < 2) continue;
    if (/^\d+$/.test(token)) continue;
    tokens.push(token);
  }
  return tokens;
}

// الحروف الصح اللي بتبان في الجذر (بنشيل حروف العلة)
function skeleton(token) {
  return token.replace(/[\u0627\u0648\u064A]/g, '');
}

function levenshtein(a, b, max) {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  let prev = new Array(lb + 1);
  let curr = new Array(lb + 1);
  for (let j = 0; j <= lb; j += 1) prev[j] = j;
  for (let i = 1; i <= la; i += 1) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= lb; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > max) return max + 1;
    const swap = prev;
    prev = curr;
    curr = swap;
  }
  return prev[lb];
}

function sameSynonym(a, b) {
  const set = SYNONYMS.get(a);
  return !!(set && set.has(b));
}

/*
  نسبة تشابه كلمة استعلام مع كلمة في الكيس:
  1    نفس الكلمة
  .95  سينونيم
  .78  واحدة جوه التانية (٣ حروف وأكثر)
  .72  نفس الجذر بعد شيل حروف العلة
  .66  غلطة حرف واحدة في الكلمات ٤ حروف وأكثر
*/
function stem(token) {
  if (token.length < 5) return '';
  const stripped = token.replace(/^(بي|بت|يت|تن|است|ان|ب|ت|ي|ن)/, '');
  return stripped.length >= 3 && stripped !== token ? stripped : '';
}

function tokenMatch(q, c) {
  if (!q || !c) return 0;
  if (q === c) return 1;
  if (sameSynonym(q, c)) return 0.95;
  const minLen = Math.min(q.length, c.length);
  const maxLen = Math.max(q.length, c.length);
  if (minLen >= 3) {
    if (q.includes(c) || c.includes(q)) return 0.78;
    const sq = skeleton(q);
    const sc = skeleton(c);
    if (sq.length >= 2 && sq === sc) return 0.72;
  }
  if (minLen >= 4 && maxLen - minLen <= 1 && levenshtein(q, c, 1) <= 1) return 0.66;
  // نفس الفعل ببادئة عامية (بيكلم / كلم)
  const stemQ = stem(q);
  const stemC = stem(c);
  for (const pair of [[stemQ, c], [stemC, q]]) {
    const st = pair[0];
    const other = pair[1];
    if (!st) continue;
    if (st === other) return 0.85;
    if (sameSynonym(st, other)) return 0.85;
    if (st.length >= 3 && other.length >= 3 && (st.includes(other) || other.includes(st))) return 0.7;
    if (skeleton(st).length >= 2 && skeleton(st) === skeleton(other)) return 0.68;
    if (st.length >= 4 && other.length >= 4 && levenshtein(st, other, 1) <= 1) return 0.62;
  }
  return 0;
}

/*
  كلمات الكيس: العنوان هو الأقوى، بعده الكلمات المفتاحية، وأضعف حاجة اسم
  السيكشن والمدخل (لأنها بتتكرر في مئات الأكياس).
*/
function caseTokens(caseItem) {
  const weights = new Map();
  const add = (source, weight) => {
    for (const token of tokenize(source)) {
      const current = weights.get(token) || 0;
      if (weight > current) weights.set(token, weight);
    }
  };
  add(caseItem.title || '', 1);
  for (const keyword of caseItem.keywords || []) add(keyword, 1);
  add(caseItem.sectionName || '', 0.6);
  add(caseItem.hubName || '', 0.35);
  if (Array.isArray(caseItem.replies)) {
    for (const reply of caseItem.replies) {
      // النسخة الإنجليزية بتتفهرس عشان العميل الإنجليزي يلاقي قالب
      const readyObj = reply.ready || {};
      const english = String(
        (reply.english && (reply.english.m || reply.english.f)) ||
        readyObj.en || readyObj.en_f ||
        (reply.original && (reply.original.m || reply.original.f)) || ''
      );
      if (reply.title) add(reply.title, 1);
      if (english) add(english.slice(0, 900), 0.4);
      if (TUNING.replyTextWeight > 0) {
        const body = (reply.ready && (reply.ready.m || reply.ready.f)) || '';
        add(body.slice(0, 600), TUNING.replyTextWeight);
      }
    }
  }
  return weights;
}

function buildIndex(cases) {
  const docs = new Map();
  const df = new Map();
  for (const caseItem of cases) {
    const tokens = caseTokens(caseItem);
    docs.set(caseItem.id, tokens);
    for (const token of tokens.keys()) df.set(token, (df.get(token) || 0) + 1);
  }
  return { docs, df, total: cases.length };
}

// أوزان قابلة للمعايرة (بتتظبط بالاختبارات، مش إعدادات للمستخدم)
const TUNING = {
  idfPower: 1,
  weightQueryCoverage: 0.4,
  weightMaxBest: 0.3,
  weightTitleCoverage: 0.3,
  replyTextWeight: 0.25,
  minScore: 0.3,
  minBestMatch: 0.8,
  minQueryCoverage: 0.5
};

/*
  بلاغات السلامة: تحرش/تهديد/اعتداء. أول رد لازم يسأل عن التفاصيل،
  وممنوع اعتذار أو إغلاق كأول اقتراح.
*/
const SAFETY_CASE = /سلامة|تحرش|تهديد|اعتداء|سلوك/i;
const SAFETY_TEXT = /تحرش|تهرش|تحرش\s*جنسي|اعتداء|تهديد|ضرب|تحقيق|بلاغ/i;
const APOLOGY = /نأسف|ناسف|نعتذر|نعتذر|اعتذار/;
const ASKS_DETAILS = /(نرجو|يرجى|نحتاج|زودنا|بلغنا|وضّح|وضح|اشرح|تفاصيل|متى|أين|اين|ماذا|إيه|ايه|كيف|من قام|اسم)/;

function isSafetyCase(caseItem) {
  const hay = [caseItem && caseItem.title, caseItem && caseItem.sectionName, caseItem && caseItem.hubName].join(' ');
  return SAFETY_CASE.test(hay) || SAFETY_TEXT.test(String((caseItem && caseItem.title) || ''));
}

function isApologyFirst(text) {
  const body = String(text || '');
  return APOLOGY.test(body) && !ASKS_DETAILS.test(body);
}

function idf(token, index) {
  const seen = index.df.get(token) || 0;
  return Math.pow(Math.log(1 + (index.total + 1) / (1 + seen)), TUNING.idfPower);
}

function scoreCase(queryTokens, docTokens, index) {
  if (!queryTokens.length || !docTokens.size) {
    return { score: 0, weightedCoverage: 0, maxBest: 0, titleCoverage: 0 };
  }
  const docArr = Array.from(docTokens.keys());
  let weighted = 0;
  let weightSum = 0;
  let maxBest = 0;
  const bestPerDocToken = new Map();

  for (const qToken of queryTokens) {
    const weight = idf(qToken, index);
    let best = 0;
    let bestDocToken = '';
    for (const dToken of docArr) {
      const match = tokenMatch(qToken, dToken);
      if (match > best) {
        best = match;
        bestDocToken = dToken;
        if (best === 1) break;
      }
    }
    weighted += weight * best;
    weightSum += weight;
    if (best > maxBest) maxBest = best;
    if (bestDocToken && best >= 0.6) {
      const previous = bestPerDocToken.get(bestDocToken) || 0;
      if (best > previous) bestPerDocToken.set(bestDocToken, best);
    }
  }

  // قد إيه من كلمات عنوان الكيس اتغطت من الرسالة (بيفرّق بين كيس عنوانه
  // مطابق تماماً وكيس تاني فيه نفس الكلمة وسط عنوان طويل)
  let titleWeight = 0;
  let titleMatched = 0;
  for (const [dToken, weight] of docTokens) {
    if (weight < 1) continue;
    const tokenWeight = idf(dToken, index);
    titleWeight += tokenWeight;
    if ((bestPerDocToken.get(dToken) || 0) >= 0.6) titleMatched += tokenWeight;
  }
  const titleCoverage = titleWeight ? titleMatched / titleWeight : 0;
  const weightedCoverage = weightSum ? weighted / weightSum : 0;
  const score = Math.min(
    1,
    TUNING.weightQueryCoverage * weightedCoverage + TUNING.weightMaxBest * maxBest + TUNING.weightTitleCoverage * titleCoverage
  );
  return { score, weightedCoverage, maxBest, titleCoverage };
}

/*
  matchCases(text, cases, limit) → [{id,title,sectionName,score,percent,...}]
  بيرجع أقرب أكياس مرتبة بالأقرب (افتراضي ٣).
  بيبني الفهرس كل مرة — للاستخدام المتكرر استعمل createMatcher.
*/
function matchCases(text, cases, limit = 3) {
  return createMatcher(cases).match(text, limit);
}

/*
  createMatcher(cases) بيبني الفهرس مرة واحدة وبعدها كل استعلام سريع.
*/
function createMatcher(cases, options) {
  const list = Array.isArray(cases) ? cases : [];
  const index = list.length ? buildIndex(list) : null;
  const boost = (options && options.boost) || null;
  return {
    cases: list,
    match(text, limit = 3, options) {
      return runMatch(text, list, index, limit, boost, options);
    }
  };
}

function runMatch(text, list, index, limit = 3, boost = null, options = null) {
  if (!list.length || !index) return [];
  const queryTokens = Array.from(new Set(tokenize(text)));
  if (!queryTokens.length) return [];
  const phrase = normalizeText(text);
  const scored = [];
  for (const caseItem of list) {
    const docTokens = index.docs.get(caseItem.id) || new Map();
    const result = scoreCase(queryTokens, docTokens, index);
    let score = result.score;
    const titleNorm = normalizeText(caseItem.title || '');
    if (phrase.length >= 6 && titleNorm.length >= 6 && (titleNorm.includes(phrase) || phrase.includes(titleNorm))) {
      score = Math.min(1, score + 0.08);
    }
    // الأكياس اللي استخدمها قبل كده بتاخد دفعة صغيرة، مش بتغلب تطابق واضح
    const usageBoost = boost && typeof boost === 'function' ? Number(boost(caseItem.id)) || 0 : 0;
    if (usageBoost > 0) score = Math.min(1, score + 0.06 * usageBoost);
    // كلمة واحدة في العنوان مش دليل: لازم تطابق فعلي في الرسالة نفسها
    // relaxed: لعرض أقرب الحالات لما مفيش اقتراح — مش للاقتراح نفسه
    const relaxed = Boolean(options && options.relaxed);
    const accepted = relaxed || (score >= TUNING.minScore && result.maxBest >= TUNING.minBestMatch && result.weightedCoverage >= TUNING.minQueryCoverage);
    if (accepted) scored.push({ caseItem, score, maxBest: result.maxBest });
  }
  scored.sort((a, b) => b.score - a.score || b.maxBest - a.maxBest || String(a.caseItem.title).localeCompare(String(b.caseItem.title), 'ar'));
  return scored.slice(0, limit).map((entry) => {
    const caseItem = entry.caseItem;
    const replies = (caseItem.replies || []).map((reply) => ({
      id: reply.id,
      kind: reply.kind,
      review: Boolean(reply.review),
      fields: reply.fields || [],
      hasCompensation: Boolean(reply.hasCompensation),
      compensationLabel: reply.compensationLabel || ''
    }));
    return {
      id: caseItem.id,
      title: caseItem.title,
      sectionName: caseItem.sectionName || 'بدون قسم',
      hubName: caseItem.hubName || '',
      score: Number(entry.score.toFixed(3)),
      percent: Math.max(1, Math.min(100, Math.round(entry.score * 100))),
      replies
    };
  });
}

// Generic follow-ups are not issue evidence. Recover the earlier complaint from visible customer turns.
const GREETING_ONLY=/^(?:السلامعليكم(?:ورحمةالله)?|عليكالسلام|صباحالخير|صباحالنور|مساءالخير|مساءالنور|اهلا(?:وسهلا)?|هلا|هاي|hi|hello|thanks|thankyou)$/;
function isFollowup(text){
  const n=normalizeText(text);
  // تحية لوحدها مش شكوى: لو اتحسبت في الاستعلام بتخفّض التغطية وتضيّع المطابقة.
  if(GREETING_ONLY.test(String(n).replace(/\s+/g,'').trim())) return true;
  // Only self-contained acknowledgements and generic requests are follow-ups.
  // Negations or "still" followed by specific complaint details remain new evidence.
  return !n || /^(?:(?:ما زلت|مازلت|لا زلت|لسه|لازال|لا زال) (?:احتاج|بحتاج|اريد|ابغى|محتاج|محتاجه) (?:الي )?(?:مساعده|للمساعده|مساعدتك|رد|حل)|(?:احتاج|اريد|ابغى|ابي) (?:الي )?(?:مساعده|للمساعده|مساعدتك)|(?:i )?(?:still )?(?:need|want) (?:your )?(?:help|support)|any update|still waiting|i am waiting|انا منتظر|انتظر الرد|ارجو الرد|ارجو المساعده|hello|hi|اهلا|مرحبا|شكرا|thanks|thank you|نعم|لا|yes|no|تمام|اوكي)(?: (?:please|لو سمحت|من فضلك|شكرا))?$/i.test(n);
}
// سطر الوقت/التاريخ («Today, 13:22 · الاسم») مش كلام عميل ولا فريق — بيتشال من الاستعلام.
const STAMP_LINE=/(?:^|[\s·|,،-])(?:today|yesterday|أمس|اليوم)\s*[,،·]?\s*\d{1,2}[:.]\d{2}|^\d{1,2}[:.]\d{2}(?:\s*[ap]m)?$/i;
const lexicon=require('./lexicon');
function complaintQuery(text,lines){
  const current=String(text||'').trim();
  const rows=(lines||[]).filter(l=>l && ['customer','team'].includes(l.role) && !STAMP_LINE.test(String(l.text||'')));
  const lastTeam=rows.findLastIndex(l=>l.role==='team');
  const run=rows.slice(lastTeam+1).filter(l=>l.role==='customer'&&!isFollowup(l.text)).map(l=>String(l.text).trim()).filter(Boolean);
  // Use the active unanswered turn, not unrelated earlier resolved complaints.
  if(run.length)return lexicon.queryFor(run.slice(-8).join(' '));
  if(!isFollowup(current))return lexicon.queryFor(current);
  // A generic follow-up can refer back to the nearest previous substantive customer turn.
  const previous=rows.slice(0,lastTeam<0?rows.length:lastTeam).filter(l=>l.role==='customer'&&!isFollowup(l.text)).at(-1);
  return lexicon.queryFor(String(previous?.text||'').trim());
}
function rankEvidence(byChat,byIssue){
  const issueIds=new Set((byIssue||[]).map(c=>c.id));
  // The tag never introduces a candidate unsupported by the complaint.
  const list=(byChat||[]).map(c=>({...c,reason:issueIds.has(c.id)?'محتوى المحادثة يؤيد التصنيف الظاهر':'مطابقة محتوى المحادثة',tagAgrees:issueIds.has(c.id)}));
  const strongest=Math.max(0,...list.map(c=>Number(c.percent)||0));
  return list.sort((a,b)=>(b.percent+(b.tagAgrees?3:0))-(a.percent+(a.tagAgrees?3:0)))
    .filter(c=>c.percent>=Math.max(35,strongest-20)).slice(0,3);
}
module.exports = { isSafetyCase, isApologyFirst, TUNING, 
  TUNING, complaintQuery, rankEvidence, isFollowup,
  createMatcher,
  matchCases,
  normalizeText,
  tokenize,
  tokenMatch,
  levenshtein,
  skeleton,
  SYNONYM_GROUPS
};
