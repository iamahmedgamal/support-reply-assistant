'use strict';

/*
  تصنيف سطور الشاشة اللي جات من OCR: عميل / فريقنا / بوت / غير معروف،
  الرسالة اللي محتاجة رد، وأسماء العميل المحتملة.

  مفيش PowerShell ولا أي قراءة من المتصفح هنا: القراءة كلها في screen-ocr.js.
*/

/*
  تصنيف كل سطر: عميل / فريقنا / بوت / غير معروف.
  الجهة بتحسم عميل ولا فريقنا، والبوت بيغلب الجهة.
  اللي مش معروف مايتحسبش رد مننا أبدًا.
*/
const TEAM_PHRASE = /(فريق بولت|فريق السلامة|معك\s+\S+\s+من\s+فريق|تشرفنا بخدمتك|فريق الدعم)/;

function classifyLines(analysis, customerSide, botLabels, identity) {
  const side = customerSide === 'right' ? 'right' : 'left';
  const extra = (Array.isArray(botLabels) ? botLabels : [])
    .map((x) => String(x == null ? '' : x).trim().toLowerCase())
    .filter(Boolean);
  const lines = (analysis && Array.isArray(analysis.lines)) ? analysis.lines : [];
  const who = identity || {};
  const customerName = String(who.customerName || '').replace(/\s+/g, ' ').trim();
  const agentName = String(who.agentName || '').replace(/\s+/g, ' ').trim();
  const escape = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // الاسم الكامل أو أول اسم بس: الرسالة بتحيي العميل باسمه الأول عادةً
  const nameVariants = (full) => {
    const parts = String(full || '').split(' ').filter(Boolean);
    return [...new Set([full, parts[0]].filter((v) => v && v.length >= 3))];
  };
  const nameList = nameVariants(customerName);
  const agentList = nameVariants(agentName);
  const build = (list) => list.length ? new RegExp('(^|[^\\p{L}])(' + list.map(escape).join('|') + ')([^\\p{L}]|$)', 'u') : null;
  const nameRe = build(nameList);
  const agentRe = build(agentList);
  return lines.map((l) => {
    const label = String(l && l.label ? l.label : '').trim().toLowerCase();
    const text = String(l && l.text ? l.text : '');
    const isBot = (l && l.bot === true) || (label && extra.indexOf(label) >= 0);
    let role = 'unknown';
    if (l.internalNote) role = 'internal';
    else if (isBot) role = 'bot';
    else if (l && l.side === side) role = 'customer';
    else if (l && (l.side === 'left' || l.side === 'right')) role = (l.screenOnly || analysis.screenOnly) && !l.confirmedPublic ? 'uncertain-team' : 'team';
    /*
      المكان مش الدليل الوحيد: اسم العميل من رأس الحالة، واسم الموظف أو صيغة
      الفريق، بيصحّحوا التصنيف لو بيهايف غيّر الشكل. لو الاتنين ظهروا في نفس
      السطر → «مش متأكد» بدل ما نخمّن.
    */
    // In the actual window-OCR path, message body mentions are not speaker metadata.
    // A rider can write "فريق بولت لم يساعدني" or mention an employee; an employee can
    // greet the rider by name. Do not use either to close an unanswered customer turn.
    // Only an explicitly marked public bubble on the taught team side counts as a reply.
    const screenOnly = Boolean(l && l.screenOnly || analysis && analysis.screenOnly);
    if (!screenOnly && role !== 'internal' && role !== 'bot' && text) {
      const teamPhrase = TEAM_PHRASE.test(text) || Boolean(agentRe && agentRe.test(text));
      const customerNamed = Boolean(nameRe && nameRe.test(text));
      if (teamPhrase && customerNamed) role = 'uncertain-team';
      else if (teamPhrase) role = 'team';
      else if (customerNamed) role = 'customer';
    }
    return Object.assign({}, l, { role });
  });
}

/*
  الهدف: آخر رسالة من العميل لسه مفيش رد من فريقنا بعدها.
  البوت مش رد، وغير المعروف مش رد.
*/
function pendingReply(lines) {
  const list = (Array.isArray(lines) ? lines : []).slice().sort((a,b)=>Number(a.tp)-Number(b.tp));
  let lastCustomer=null,lastTeam=null,latestRun=[],uncertain=false;
  for(const l of list){
    if(l.role==='customer'){lastCustomer=l;latestRun.push(l.text);uncertain=false;}
    else if(l.role==='team'){lastTeam=l;latestRun=[];uncertain=false;}
    else if(l.role==='uncertain-team'&&lastCustomer)uncertain=true;
  }
  if(!lastCustomer)return {pending:false,reason:'no-customer',target:null,answeredBy:null,contextText:''};
  const answered=Boolean(lastTeam)&&Number(lastTeam.tp)>Number(lastCustomer.tp);
  return {pending:!answered,reason:answered?'answered':uncertain?'unverified-team':'open',target:lastCustomer,
    contextText:latestRun.slice(-8).join(' ').trim()||lastCustomer.text,uncertain,
    answeredBy:answered?lastTeam:null};
}

/* ---------- استخراج الاسم والجنس من اللي اتقرا ---------- */

const LABELS = {
  name: /^(persona|customer|client|name|full ?name|اسم العميل|الاسم|العميل|اسم)\s*:?\s*$/i,
  persona: /^(persona|الجنس|النوع|gender)\s*:?\s*$/i
};

const GENDER_WORDS = /^(male|female|man|woman|mr|ms|mrs|ذكر|أنثى|انثى|رجل|امرأة|ست)\b/i;
const COMPANY_WORDS = /(شركة|مؤسسة|مطعم|متجر|مقهى|مخبز|مجموعة|مصنع|كافتيريا|company|llc|ltd|inc|restaurant|cafe|store|shop|market|group|trading)/i;
const PLACE_WORDS = /(السعودية|السعوديه|جدة|جده|الرياض|الدمام|مكة|مكه|المدينة|المدينه|مصر|القاهرة|القاهره|الجيزة|الجيزه|الإسكندرية|الاسكندريه|الإمارات|الامارات|دبي|أبوظبي|ابوظبي|الكويت|قطر|البحرين|عمان|الأردن|الاردن|saudi|jeddah|riyadh|dammam|cairo|egypt|dubai|qatar|kuwait|jordan)/i;
const SOURCE_ORDER = { 'label-inline': 0, 'label-row': 0, pair: 1, 'above-message': 2, sidebar: 3 };

// كلمات البانل الجانبي مش أسماء أشخاص
const PANEL_WORDS = /^(order status|status|state|type|persona|customer type|tier|safety level|brand|source|reputation|city|country|language|order id|order|case|case id|delayed|delivered|cancelled|canceled|open|closed|pending|high|low|medium|gold|silver|bronze|الحالة|النوع|الشخص|المدينة|البلد|اللغة|العلامة|المصدر|الطلب|متأخر|ملغي|مغلق|مفتوح)$/i;

function looksLikeName(value) {
  const t = String(value || '').trim();
  if (t.length < 2 || t.length > 40) return false;
  if (/[@\d]/.test(t)) return false;
  if (/https?:|www\./i.test(t)) return false;
  if (GENDER_WORDS.test(t)) return false;
  if (/[،,]/.test(t)) return false;
  if (PLACE_WORDS.test(t)) return false;
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length < 1 || words.length > 4) return false;
  if (LABELS.name.test(t) || LABELS.persona.test(t)) return false;
  if (PANEL_WORDS.test(t)) return false;
  // «اسم الحقل: القيمة» مش اسم شخص
  if (/^[^:：]{2,28}[:：]\s*\S/.test(t)) return false;
  return /[\u0600-\u06FFA-Za-z]/.test(t);
}

function chatColumn(lines) {
  if (!lines.length) return null;
  const buckets = new Map();
  for (const line of lines) {
    const center = line.l + line.w / 2;
    const key = Math.round(center / 100);
    if (!buckets.has(key)) buckets.set(key, { count: 0, min: center, max: center });
    const b = buckets.get(key);
    b.count += 1;
    b.min = Math.min(b.min, center);
    b.max = Math.max(b.max, center);
  }
  let best = null;
  for (const b of buckets.values()) if (!best || b.count > best.count) best = b;
  if (!best) return null;
  return { min: best.min - 160, max: best.max + 160 };
}

function sameRow(a, b, tolerance) {
  return Math.abs(a.tp - b.tp) <= (tolerance || 14);
}

function inlineValue(text) {
  const idx = String(text).search(/[:：]/);
  if (idx < 0) return '';
  return String(text).slice(idx + 1).trim();
}

// Names are identity metadata, never conversation content. No guesses from a short message.
// OCR only passes the separate case-details crop here.
function nameCandidates(analysis) {
  const p=analysis?.identity;
  if(!p || !p.name || !looksLikeName(p.name))return [];
  return [{text:p.name,source:p.label||'case-details'}];
}

function personaGender(analysis) {
  const lines = (analysis && Array.isArray(analysis.lines)) ? analysis.lines : [];
  const words = [
    { re: /\b(male|man|mr)\b/i, gender: 'm' },
    { re: /\b(female|woman|ms|mrs)\b/i, gender: 'f' },
    { re: /(ذكر|رجل)/, gender: 'm' },
    { re: /(أنثى|انثى|امرأة|ست)/, gender: 'f' }
  ];
  const inspect = (text) => {
    for (const w of words) if (w.re.test(text)) return w.gender;
    return '';
  };
  for (const line of lines) {
    if (!LABELS.persona.test(line.text)) continue;
    const inline = inlineValue(line.text);
    if (inline) {
      const g = inspect(inline);
      if (g) return { gender: g, evidence: inline };
    }
    let best = null;
    for (const other of lines) {
      if (other === line || !sameRow(other, line)) continue;
      if (!best || Math.abs(other.l - line.l) < Math.abs(best.l - line.l)) best = other;
    }
    if (best) {
      const g = inspect(best.text);
      if (g) return { gender: g, evidence: best.text };
    }
  }
  return { gender: '', evidence: '' };
}

module.exports = { classifyLines, pendingReply, nameCandidates, personaGender };

