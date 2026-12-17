'use strict';

/*
  بيبني السياق اللي الموديل بيشوفه: المحادثة كلها بالترتيب بأسماء المتكلمين،
  وردود أحمد نفسها معلّمة، وبيانات البانل الجانبي لو ظاهرة على الشاشة.
  لو المحادثة طويلة، بيتقصّر من النص بالملخص المرتّب مش بالقطع من الأول:
  أول دورين زي ما هما + سطر لكل دور في النص + آخر ٨ أدوار زي ما هما.
*/

const AGENT_LABEL_AR = 'أنا (أحمد)';
const AGENT_LABEL_EN = 'Me (agent)';

function orderedTurns(lines, customerSide) {
  const side = customerSide === 'left' ? 'left' : 'right';
  const rows = (Array.isArray(lines) ? lines : [])
    .filter((l) => l && typeof l.text === 'string' && l.text.trim())
    .map((l, i) => ({ side: l.side || 'middle', role: l.role || '', text: String(l.text).trim(), tp: Number(l.tp) || i, i, l: Number(l.l) }));
  rows.sort((a, b) => (a.tp - b.tp) || (a.i - b.i));
  const out = [];
  for (const r of rows) {
    // البوت واللي مش معروف مايدخلوش السياق: البوت مستبعد من أي حساب
    if (['bot','unknown','internal','uncertain-team'].includes(r.role)) continue;
    if (r.role === 'customer') { out.push({ side: 'customer', text: r.text, l: r.l }); continue; }
    if (r.role === 'team') { out.push({ side: 'agent', text: r.text, l: r.l }); continue; }
    if (r.side !== 'left' && r.side !== 'right') continue;
    out.push({ side: r.side === side ? 'customer' : 'agent', text: r.text, l: r.l });
  }
  return out;
}

function buildTranscript(analysis, opts) {
  const options = opts || {};
  const maxChars = Number(options.maxChars) || 12000;
  const all = (analysis && analysis.lines) || [];
  const cols = options.columns || null;
  // سطور البانل الجانبي بتقع في عمود بعيد عن عمود المحادثة؛ بنستبعدها من النص
  const kept = (cols && (Number.isFinite(cols.customer) || Number.isFinite(cols.agent)))
    ? all.filter((l) => {
        const l0 = Number(l.l);
        const nearCustomer = Number.isFinite(cols.customer) && Math.abs(l0 - cols.customer) <= 170;
        const nearAgent = Number.isFinite(cols.agent) && Math.abs(l0 - cols.agent) <= 170;
        return nearCustomer || nearAgent;
      })
    : all;
  const turns = orderedTurns(kept, options.customerSide);
  const name = String(options.customerName || '').trim();
  const english = options.language === 'en';
  const customerLabel = name || (english ? 'Customer' : 'العميل');
  const agentLabel = english ? AGENT_LABEL_EN : AGENT_LABEL_AR;

  const customerTurns = turns.filter((t) => t.side === 'customer').length;
  const agentTurns = turns.filter((t) => t.side === 'agent').length;

  const render = (t, limit) => {
    const who = t.side === 'customer' ? customerLabel : agentLabel;
    const body = limit && t.text.length > limit ? t.text.slice(0, limit).trim() + '…' : t.text;
    return who + ': ' + body;
  };

  let text = turns.map((t) => render(t)).join('\n');
  let truncated = false;
  let dropped = 0;

  if (text.length > maxChars && turns.length > 10) {
    truncated = true;
    const head = turns.slice(0, 2);
    const tail = turns.slice(-8);
    const middle = turns.slice(2, turns.length - 8);
    const headText = head.map((t) => render(t)).join('\n');
    const tailText = tail.map((t) => render(t)).join('\n');
    const marker = english
      ? '… (' + middle.length + ' earlier turns condensed in order below)'
      : '… (' + middle.length + ' دور أقدم مختصرين بالترتيب تحت)';
    // بنجرّب نختصر الوسط بشدة أقل لحد ما يدخل، ونمسح من الأقدم بس لو لزم
    for (const limit of [600, 400, 250, 160, 110]) {
      const lines = middle.map((t) => '• ' + render(t, limit));
      let mid = lines.join('\n');
      dropped = 0;
      while (mid.length + headText.length + tailText.length > maxChars && lines.length > 1) {
        lines.shift();
        dropped += 1;
        mid = lines.join('\n');
      }
      if (mid.length + headText.length + tailText.length <= maxChars) {
        text = headText + '\n' + marker + '\n' + mid + '\n' + tailText;
        break;
      }
    }
  }

  return {
    text: text.trim(),
    turns: turns.length,
    customerTurns,
    agentTurns,
    lastCustomer: (turns.filter((t) => t.side === 'customer').pop() || {}).text || '',
    customerText: turns.filter((t) => t.side === 'customer').map((t) => t.text).join(' \n '),
    agentText: turns.filter((t) => t.side === 'agent').map((t) => t.text).join(' \n '),
    truncated,
    dropped
  };
}

const FIELD_LABELS = [
  'order status', 'status', 'state', 'type', 'persona', 'customer type', 'tier', 'safety level',
  'brand', 'source', 'reputation', 'city', 'country', 'language', 'order id', 'order', 'case', 'case id',
  'الحالة', 'النوع', 'الشخص', 'المدينة', 'البلد', 'اللغة', 'العلامة', 'المصدر', 'الطلب', 'رقم الطلب'
];

function cleanValue(v) {
  return String(v).replace(/\s+/g, ' ').trim().slice(0, 90);
}

/*
  بيقرا من سطور الصفحة أي حقل شكله «اسم: قيمة» أو سطر معروف زي «مفتوحة»/«Closed».
  مش بيخمّن: بيرجّع بس اللي ظاهر.
*/
function panelMeta(lines) {
  const src = (Array.isArray(lines) ? lines : []).filter((l) => l && typeof l.text === 'string' && l.text.trim());
  const rows = src.map((l) => String(l.text).replace(/\s+/g, ' ').trim());
  const out = {};
  for (const line of src) {
    const key = String(line.text).replace(/\s+/g, ' ').trim().replace(/[:：]$/, '').toLowerCase();
    if (!FIELD_LABELS.some((k) => key === k)) continue;
    let best = null;
    for (const other of src) {
      if (other === line) continue;
      if (Math.abs(Number(other.tp) - Number(line.tp)) > 12) continue;
      if (Math.abs(Number(other.l) - Number(line.l)) < 8) continue;
      if (!best || Math.abs(Number(other.l) - Number(line.l)) < Math.abs(Number(best.l) - Number(line.l))) best = other;
    }
    if (best && !out[key]) {
      const val = cleanValue(best.text);
      if (val && !/^https?:/i.test(val)) out[key] = val;
    }
  }
  for (const raw of rows) {
    const m = raw.match(/^([^:：]{2,28})[:：]\s*(.+)$/);
    if (m) {
      const key = m[1].trim().toLowerCase();
      const val = cleanValue(m[2]);
      if (val && val.length >= 1 && !/^https?:/i.test(val) && FIELD_LABELS.some((k) => key === k || key.includes(k))) {
        if (!out[key]) out[key] = val;
      }
      continue;
    }
    if (/^(open|closed|pending|مفتوحة|مقفولة|مغلقة|قيد الانتظار)$/i.test(raw)) {
      if (!out['status']) out['status'] = raw;
    }
  }
  return out;
}

module.exports = { buildTranscript, panelMeta, orderedTurns };

