'use strict';

const { scrubLog } = require('./scrub');

/*
  القراءة من شجرة الوصول: بنشغّل سكريبت PowerShell بيرجّع شجرة النافذة،
  وبعدين بنستخرج النصوص اللي شكلها رسايل. مفيش تخمين: لو مش عارف مين العميل
  بيرجّع إنه مش عارف، والواجهة بتقول كده.
*/

const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const { analyzeUia } = require('./analyze');

function psScript(name) {
  // في النسخة المثبتة السكريبتات برّه الأرشيف في resources/ps، وفي التطوير جوّه src/ps
  const packaged = path.join(process.resourcesPath || '', 'ps', name);
  try {
    if (process.resourcesPath && fs.existsSync(packaged)) return packaged;
  } catch (err) { /* نكمل على مسار التطوير */ }
  return path.join(__dirname, 'ps', name);
}

function runPS(script, args, timeoutMs) {
  return new Promise((resolve) => {
    const outFile = path.join(os.tmpdir(), 'beehive-' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.json');
    const argv = ['-NoProfile', '-NonInteractive', 
      '-File', psScript(script), '-OutFile', outFile].concat(args || []);
    let settled = false;
    let child = null;
    const finish = (payload) => {
      if (settled) return;
      settled = true;
      try { fs.unlinkSync(outFile); } catch (err) { /* مفيش ملف */ }
      resolve(payload);
    };
    try {
      child = spawn('powershell.exe', argv, { windowsHide: true });
    } catch (err) {
      finish({ ok: false, error: 'لم يُعثر على محرّك القراءة على الجهاز' });
      return;
    }
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
    child.on('error', (err) => {
      finish({ ok: false, error: 'لم يُعثر على محرّك القراءة على الجهاز' });
    });
    const timer = setTimeout(() => {
      try { child.kill(); } catch (err) { /* اتقفل */ }
      finish({ ok: false, error: 'استغرقت القراءة أكثر من ' + Math.round(timeoutMs / 1000) + ' ثانية.' });
    }, timeoutMs);
    child.on('close', (code) => {
      clearTimeout(timer);
      let data = null;
      try { data = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch (err) { data = null; }
      if (data) return finish(data);
      const tail = (stderr || '').trim().slice(-800);
      finish({ ok: false, error: scrubLog(tail) || ('توقف محرّك القراءة بالرمز ' + code + ' دون إخراج نتيجة.') });
    });
  });
}

async function listBrowserWindows() {
  const res = await runPS('list-windows.ps1', [], 25000);
  if (!res || res.ok !== true) return { ok: false, error: (res && res.error) || 'تعذّر إحصاء نوافذ المتصفح', windows: [] };
  return { ok: true, windows: res.windows || [] };
}

function isBeehiveWindow(w) {
  const t = String((w && w.title) || '').toLowerCase();
  return t.indexOf('beehive') >= 0 || t.indexOf('بيهيف') >= 0;
}

function pickWindow(windows) {
  let best = null;
  let bestScore = -1;
  for (const w of windows) {
    const t = String(w.title || '').toLowerCase();
    let score = 0;
    if (isBeehiveWindow(w)) score += 1000;
    if (w.foreground) score += 100;
    score += Math.round((Number(w.width) * Number(w.height)) / 100000);
    if (score > bestScore) { bestScore = score; best = w; }
  }
  return best;
}

async function readOcr(hwnd, opts) {
  const o = opts || {};
  const args = ['-Scale', String(o.scale || 2)];
  if (o.imagePath) args.unshift('-ImagePath', String(o.imagePath));
  else args.unshift('-Hwnd', String(hwnd));
  return await runPS('ocr.ps1', args, o.timeoutMs || 45000);
}

/*
  بنحوّل سطور الصورة لنفس شكل شجرة الوصول، عشان التحليل (التجميع والناحيتين)
  يكون واحد في الحالتين. المستطيل المرجعي هو نافذة كروم.
*/
function analysisFromOcr(ocr, winRect, options) {
  const opts = options || {};
  if (!ocr || ocr.ok !== true || !Array.isArray(ocr.lines) || !ocr.lines.length) {
    return { ok: false, reason: (ocr && ocr.error) ? String(ocr.error) : 'القراءة من الصورة مجابتش نص.' };
  }
  const w = (winRect && winRect.width) || 0;
  const h = (winRect && winRect.height) || 0;
  const nodes = [{ n: 'document', t: 'ControlType.Document', l: 0, tp: 0, w, h }];
  const skip = opts.excludeRect || null;
  let skipped = 0;
  for (const line of ocr.lines) {
    const text = String(line.text || '').replace(/\s+/g, ' ').trim();
    if (text.length < 2) continue;
    if (skip) {
      // سطور البانل بتاعنا نفسه: بنشيلها قبل أي تحليل عشان ما تتقريش كرسايل
      const lx = Number(line.l) || 0, ty = Number(line.tp) || 0;
      const lw = Number(line.w) || 0, lh = Number(line.h) || 0;
      const cx = lx + lw / 2;
      const cy = ty + lh / 2;
      const insidePanel = cx >= skip.x && cx <= skip.x + skip.width && cy >= skip.y && cy <= skip.y + skip.height;
      if (insidePanel) { skipped += 1; continue; }
    }
    nodes.push({ n: text, t: 'ControlType.Text', l: Number(line.l) || 0, tp: Number(line.tp) || 0, w: Number(line.w) || 0, h: Number(line.h) || 0 });
  }
  const analysis = analyzeUia({ ok: true, count: nodes.length, nodes, windowTitle: '' }, { ocr: true });
  analysis.ocrSkipped = skipped;
  return analysis;
}

async function readConversation(hwnd, opts) {
  const o = opts || {};
  const raw = await runPS('uia-dump.ps1', [
    '-Hwnd', String(hwnd),
    '-MaxNodes', String(o.maxNodes || 6000),
    '-MaxDepth', String(o.maxDepth || 45),
    '-WarmupMs', String(o.warmupMs == null ? 1800 : o.warmupMs)
  ], o.timeoutMs || 20000);
  const analysis = analyzeUia(raw);
  return { raw, analysis };
}

/*
  بيرجّع رسالة العميل الأخيرة حسب الناحية اللي المستخدم علّمها.
  لو مفيش تعليم، بيرجّع null ومعه الناحيتين عشان الواجهة تسأله مرة واحدة.
*/
function pickCustomerMessage(analysis, side) {
  if (!analysis || analysis.ok !== true) {
    return { ok: false, reason: analysis && analysis.reason ? analysis.reason : 'تعذّرت قراءة المحادثة.' };
  }
  const sides = { right: analysis.lastRight, left: analysis.lastLeft };
  if (side !== 'right' && side !== 'left') {
    return {
      ok: false,
      needsSide: true,
      reason: 'لم تُحدَّد جهة العميل. حدّدها مرة واحدة.',
      lastRight: analysis.lastRight,
      lastLeft: analysis.lastLeft
    };
  }
  const text = sides[side];
  if (!text) {
    return { ok: false, reason: 'لا توجد رسائل على الجهة المحددة.' };
  }
  return { ok: true, text, side };
}

/*
  تصنيف كل سطر: عميل / فريقنا / بوت / غير معروف.
  الجهة بتحسم عميل ولا فريقنا، والبوت بيغلب الجهة.
  اللي مش معروف مايتحسبش رد مننا أبدًا.
*/
function classifyLines(analysis, customerSide, botLabels) {
  const side = customerSide === 'right' ? 'right' : 'left';
  const extra = (Array.isArray(botLabels) ? botLabels : [])
    .map((x) => String(x == null ? '' : x).trim().toLowerCase())
    .filter(Boolean);
  const lines = (analysis && Array.isArray(analysis.lines)) ? analysis.lines : [];
  return lines.map((l) => {
    const label = String(l && l.label ? l.label : '').trim().toLowerCase();
    const isBot = (l && l.bot === true) || (label && extra.indexOf(label) >= 0);
    let role = 'unknown';
    if (l.internalNote) role = 'internal';
    else if (isBot) role = 'bot';
    else if (l && l.side === side) role = 'customer';
    else if (l && (l.side === 'left' || l.side === 'right')) role = (l.screenOnly || analysis.screenOnly) && !l.confirmedPublic ? 'uncertain-team' : 'team';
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

function nameCandidates(analysis, customerText) {
  const lines = (analysis && Array.isArray(analysis.lines)) ? analysis.lines : [];
  const found = [];
  const seen = new Set();
  const push = (value, source, line) => {
    const t = String(value || '').replace(/\s+/g, ' ').trim();
    if (!looksLikeName(t)) return;
    const key = t.replace(/\s+/g, '');
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ text: t, source, side: line ? line.side : '', tp: line ? line.tp : 0 });
  };
  const isLabel = (t) => LABELS.name.test(t) || LABELS.persona.test(t);
  const partner = (line) => {
    let best = null;
    for (const other of lines) {
      if (other === line || !sameRow(other, line)) continue;
      if (Math.abs(other.l - line.l) < 8) continue;
      if (!best || Math.abs(other.l - line.l) < Math.abs(best.l - line.l)) best = other;
    }
    return best;
  };

  for (const line of lines) {
    if (!isLabel(line.text)) continue;
    const inline = inlineValue(line.text);
    if (inline) { push(inline, 'label-inline', line); continue; }
    const other = partner(line);
    if (other) push(other.text, 'label-row', other);
  }

  for (const line of lines) {
    if (isLabel(line.text)) continue;
    if (!partner(line)) continue;
    push(line.text, 'pair', line);
  }

  const target = String(customerText || '').trim();
  const customerBlock = target ? lines.find((l) => String(l.text || '').trim() === target) : null;
  // سطور المحادثة = اللي على نفس حرف رسالة العميل. الباقي (البانل الجانبي) برّه.
  const chatBlocks = customerBlock
    ? lines.filter((l) => Math.abs(l.l - customerBlock.l) <= 140)
    : lines.filter((l) => l.side === 'right');
  const chatSet = new Set(chatBlocks);
  const firstMessage = chatBlocks.slice().sort((a, b) => a.tp - b.tp)[0] || null;

  if (firstMessage) {
    let above = null;
    for (const line of chatBlocks) {
      if (line === firstMessage) continue;
      const gap = firstMessage.tp - (line.tp + line.h);
      if (gap >= -4 && gap <= 34 && (!above || line.tp > above.tp)) above = line;
    }
    if (above) push(above.text, 'above-message', above);
  }

  if (firstMessage) {
    const outside = lines
      .filter((l) => !chatSet.has(l) && l.tp < firstMessage.tp - 6 && !isLabel(l.text))
      .sort((a, b) => a.tp - b.tp);
    for (const line of outside) {
      if (found.length >= 3) break;
      if (looksLikeName(line.text)) push(line.text, 'sidebar', line);
    }
  }

  found.sort((a, b) => {
    const ao = SOURCE_ORDER[a.source] == null ? 9 : SOURCE_ORDER[a.source];
    const bo = SOURCE_ORDER[b.source] == null ? 9 : SOURCE_ORDER[b.source];
    if (ao !== bo) return ao - bo;
    const ac = COMPANY_WORDS.test(a.text) ? 1 : 0;
    const bc = COMPANY_WORDS.test(b.text) ? 1 : 0;
    if (ac !== bc) return ac - bc;
    return a.tp - b.tp;
  });
  // اسم شركة مش اسم عميل: بنستبعده نهائيًا لو فيه بديل من شخص
  const people = found.filter((c) => !COMPANY_WORDS.test(c.text));
  return people.slice(0, 3);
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

module.exports = { listBrowserWindows, pickWindow, isBeehiveWindow, readConversation, readOcr, analysisFromOcr, pickCustomerMessage, classifyLines, pendingReply, nameCandidates, personaGender };

