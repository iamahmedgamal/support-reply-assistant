'use strict';

/*
  بياخد اللي UIA رجّعه من نافذة كروم ويستخرج منه:
  - هل لقى منطقة المحتوى (Document)
  - النصوص اللي شكلها رسايل، مرتّبة من فوق لتحت، ومين على يمين ومين على شمال
  مش بيقول مين العميل: الشكل لوحده مش دليل، والتخمين ممنوع.
*/

const CONTROL = {
  document: /ControlType\.Document/i,
  text: /ControlType\.Text/i
};

/*
  بعض الصفحات بترجّع الرسالة الواحدة متقطّعة على كذا عنصر (سطر سطر). بنلزق
  الأجزاء اللي على نفس الناحية وفوق بعضها مباشرة، عشان المطابقة تشوف الرسالة
  كاملة مش آخر سطر منها بس.
*/
const ENDS_MESSAGE = /[.!?؟…]\s*$/;

function medianHeight(cands) {
  const hs = (cands || []).map((c) => Number(c.h)).filter((h) => h > 0).sort((a, b) => a - b);
  if (!hs.length) return 0;
  return hs[Math.floor(hs.length / 2)];
}

function mergeBlocks(cands, box) {
  // الحدود بتتقاس بارتفاع السطر مش ببكسل ثابت: تكبير الشاشة عند أحمد بيغيّر المقاس
  const h = medianHeight(cands);
  const maxGap = Math.max(2, Math.round(h * 0.25));
  const maxShift = Math.max(3, Math.round(h * 0.5));
  const out = [];
  for (const c of cands) {
    const prev = out[out.length - 1];
    if (prev && prev.side === c.side) {
      const prevBottom = prev.tp + prev.h;
      const gap = c.tp - prevBottom;
      const overlap = Math.min(prev.l + prev.w, c.l + c.w) - Math.max(prev.l, c.l);
      const minWidth = Math.min(prev.w, c.w);
      // سطر مكسور: اللي فوقه بعرض قريب من اللي تحته (مش سطر قصير خلص)
      const wrapsOn = Number(prev.w) >= Number(c.w) * 0.6;
      const continues = !ENDS_MESSAGE.test(String(prev.text || ''));
      if (gap <= maxGap && overlap > minWidth * 0.5 && Math.abs(prev.l - c.l) <= maxShift && continues && wrapsOn) {
        prev.text = prev.text + ' ' + c.text;
        prev.l = Math.min(prev.l, c.l);
        prev.w = Math.max(prev.l + prev.w, c.l + c.w) - prev.l;
        prev.h = (c.tp + c.h) - prev.tp;
        prev.parts = prev.parts + 1;
        continue;
      }
    }
    out.push({ text: c.text, side: c.side, l: c.l, tp: c.tp, w: c.w, h: c.h, type: c.type, parts: 1 });
  }
  return out;
}

/*
  المُرسل: بعض الفقاعات بيبقى فوقها أو جواها اسم المُرسل. لما الاسم ده يبقى
  من أسماء البوت، الفقاعة كلها بتتعلّم إنها بوت وبتتشال من أي حساب.
  والوقت بيتقرا من نص السطر لو ظاهر، وما بيتخترعش لو مش موجود.
*/
// A bare brand or bot word at the start of a complaint is still customer text, not a sender label.
const BOT_LEAD = /^(بولت|ألفريد بيرد|الفريد بيرد|ألفريد|alfred(\s+bird)?|bolt|bird|bot|assistant|system|نظام|مساعد)\s*[:\-–—]\s*/i;
const TIME_TOKEN = /(?:^|\s)((?:[01]?\d|2[0-3])[:.][0-5]\d(?:\s*(?:am|pm|ص|م))?)(?:\s|$)/i;

function annotate(blocks, box) {
  const width = (box && box.w) || 0;
  for (const b of blocks) {
    let text = String(b.text || '').trim();
    const bot = BOT_LEAD.exec(text);
    if (bot && text.length > bot[0].length) {
      b.label = bot[1];
      b.bot = true;
      text = text.slice(bot[0].length).trim();
      if (!text) text = b.text;
    }
    const time = TIME_TOKEN.exec(text);
    if (time) b.time = time[1].trim();
    b.text = text;
    // عرض الفقاعة بالنسبة للمحتوى: بيفرق بين ليب قصير وفقاعة كاملة
    b.ratio = width ? b.w / width : 0;
  }
  return blocks;
}

function inside(r, box, margin = 0) {
  return r.l >= box.l - margin && r.tp >= box.tp - margin &&
    r.l + r.w <= box.l + box.w + margin && r.tp + r.h <= box.tp + box.h + margin;
}

function analyzeUia(raw, options) {
  const opts = options || {};
  const out = {
    ok: false,
    reason: '',
    windowTitle: (raw && raw.windowTitle) || '',
    uiaMs: (raw && raw.ms) || 0,
    rawCount: (raw && raw.count) || 0,
    textCount: 0,
    docFound: false,
    docRect: null,
    messageLike: 0,
    left: 0,
    right: 0,
    middle: 0,
    lastLeft: null,
    lastRight: null,
    lines: [],
    sample: [],
    signals: []
  };

  if (!raw || raw.ok !== true) {
    out.reason = (raw && raw.error) ? String(raw.error) : 'لا يوجد ناتج من قراءة الصفحة.';
    return out;
  }

  const nodes = Array.isArray(raw.nodes) ? raw.nodes : [];
  out.rawCount = raw.count || nodes.length;

  const usable = nodes.filter((n) => n && typeof n.n === 'string' && n.n.trim().length >= 1 &&
    Number(n.w) > 0 && Number(n.h) > 0);

  // منطقة المحتوى: أول عنصر نوعه Document هو صفحة الويب نفسها
  let doc = null;
  for (const n of usable) {
    if (CONTROL.document.test(String(n.t || '')) && Number(n.w) > 200 && Number(n.h) > 200) {
      if (!doc || Number(n.w) * Number(n.h) > Number(doc.w) * Number(doc.h)) doc = n;
    }
  }
  if (doc) {
    out.docFound = true;
    out.docRect = { l: Number(doc.l), tp: Number(doc.tp), w: Number(doc.w), h: Number(doc.h) };
    out.signals.push('لقيت منطقة المحتوى في الشجرة');
  } else {
    out.signals.push('لا يوجد مستند في الصفحة');
  }

  const scope = doc ? usable.filter((n) => inside({ l: Number(n.l), tp: Number(n.tp), w: Number(n.w), h: Number(n.h) }, out.docRect, 4)) : [];
  out.textCount = scope.length;
  out.sample = scope.slice(0, 25).map((n) => ({
    text: String(n.n).slice(0, 120),
    type: String(n.t || '').replace('ControlType.', ''),
    w: Number(n.w),
    h: Number(n.h)
  }));

  if (!doc) {
    out.reason = out.rawCount > 0
      ? 'الصفحة تحوي عناصر، لكن لا توجد فيها منطقة محتوى، أي أن المتصفح لم يفتح شجرة الوصول للمحتوى.'
      : 'الصفحة فارغة. المتصفح لم يُرجع أي محتوى.';
    return out;
  }

  const box = out.docRect;
  const cands = [];
  for (const n of scope) {
    const text = String(n.n).replace(/\s+/g, ' ').trim();
    if (text.length < 2 || text.length > 1500) continue;
    const l = Number(n.l), tp = Number(n.tp), w = Number(n.w);
    const ratio = w / box.w;
    const minRatio = opts.chatCrop ? 0.025 : opts.ocr ? 0.12 : 0.06;
    const maxRatio = opts.chatCrop ? 0.98 : opts.ocr ? 0.98 : 0.9;
    if (ratio < minRatio || ratio > maxRatio) continue;
    if (opts.ocr && text.length < 4) continue;
    const leftGap = l - box.l;
    const rightGap = (box.l + box.w) - (l + w);
    let side = 'middle';
    if (leftGap + 20 < rightGap) side = 'left';
    else if (rightGap + 20 < leftGap) side = 'right';
    cands.push({ text, side, l, tp, w, h: Number(n.h), type: String(n.t || '').replace('ControlType.', '') });
  }

  cands.sort((a, b) => (a.tp - b.tp) || (a.l - b.l));
  const blocks = annotate(mergeBlocks(cands, box), box);
  out.lines = blocks.slice(0, 200);
  out.messageLike = blocks.length;
  out.left = blocks.filter((c) => c.side === 'left').length;
  out.right = blocks.filter((c) => c.side === 'right').length;
  out.middle = blocks.filter((c) => c.side === 'middle').length;

  const lefts = blocks.filter((c) => c.side === 'left');
  const rights = blocks.filter((c) => c.side === 'right');
  if (lefts.length) out.lastLeft = lefts[lefts.length - 1].text;
  if (rights.length) out.lastRight = rights[rights.length - 1].text;

  if (out.messageLike >= 3 && out.left >= 1 && out.right >= 1) {
    out.signals.push('النصوص متقسمة يمين وشمال زي محادثة');
  } else if (out.messageLike >= 3) {
    out.signals.push('فيه نصوص متكررة بس كلها في ناحية واحدة');
  }

  out.ok = out.messageLike >= 1;
  if (!out.ok) out.reason = 'وُجدت منطقة المحتوى، لكن لا توجد فيها نصوص تشبه الرسائل.';
  return out;
}

module.exports = { analyzeUia, annotate, BOT_LEAD };
