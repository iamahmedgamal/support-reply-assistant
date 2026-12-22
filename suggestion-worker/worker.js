/*
  bolt-ai — اختيار الرد من المكتبة بالفهم.
  بياخد: نص المحادثة + بيانات الحالة + ٨ مرشحين من المطابقة النصية.
  بيرجّع: template_id من المرشحين بس + الفراغات + سبب قصير.
  الأمان: نفس كلمة سر المكتبة في هيدر x-bolt-password، والتحقق بسؤال المكتبة.
*/

// مفيش أي جلب للمكتبة من الـ worker: التحقق محلي ببصمة SHA-256، والمرشحين بيوصلوا في الطلب.
const DEFAULT_MODEL = '@cf/google/gemma-4-26b-a4b-it';

/* الأوريجينات المسموح لها: الداشبورد بس. تطبيق ويندوز مش محتاج CORS أصلًا (مفيش Origin).
   تقدر تزوّد غيرها من env.ALLOWED_ORIGINS بفاصلة. */
const DEFAULT_ORIGINS = ['https://bolt-support-templates.ahmedgamalhq.workers.dev'];
const CORS = {
  'access-control-allow-origin': DEFAULT_ORIGINS[0],
  'vary': 'origin',
  'access-control-allow-headers': 'content-type, x-bolt-password',
  'access-control-allow-methods': 'POST, OPTIONS'
};
function applyCors(request, env) {
  const list = String((env && env.ALLOWED_ORIGINS) || DEFAULT_ORIGINS.join(','))
    .split(',').map((x) => x.trim()).filter(Boolean);
  const origin = request.headers.get('origin') || '';
  CORS['access-control-allow-origin'] = list.includes(origin) ? origin : list[0];
}

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign({ 'content-type': 'application/json; charset=utf-8' }, CORS)
  });
}

// كاش للنجاح بس. الفشل مايتكاشش خالص عشان محاولة واحدة فاشلة ما تقفلش البوابة ٥ دقايق.
const authCache = new Map();
const AUTH_OK_TTL = 5 * 60 * 1000;

async function sha256hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function sameHash(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function authorized(password, env) {
  if (!password) return { ok: false, reason: 'missing' };
  const configured = env && env.PASSWORD_SHA256;
  if (!configured) return { ok: false, reason: 'not_configured' };
  const hit = authCache.get(password);
  if (hit && Date.now() - hit.at < AUTH_OK_TTL) return { ok: true };
  const mine = await sha256hex(password);
  if (sameHash(mine, String(configured).toLowerCase())) {
    authCache.set(password, { at: Date.now() });
    return { ok: true };
  }
  return { ok: false, reason: 'bad_password_local' };
}

function readPassword(request, body) {
  const header = request.headers.get('x-bolt-password');
  if (header && header.trim()) return { password: header.trim(), seen: 'x-bolt-password' };
  const auth = request.headers.get('authorization') || '';
  if (/^bearer\s+/i.test(auth)) return { password: auth.replace(/^bearer\s+/i, '').trim(), seen: 'authorization' };
  if (body && typeof body.password === 'string' && body.password.trim()) return { password: body.password.trim(), seen: 'body' };
  return { password: '', seen: 'none' };
}


function outputText(out) {
  if (!out) return '';
  const direct = out.response || out.result || out.text;
  if (typeof direct === 'string' && direct.trim()) return direct;
  const choice = out.choices && out.choices[0];
  const fromChoice = choice && choice.message && choice.message.content;
  if (typeof fromChoice === 'string' && fromChoice.trim()) return fromChoice;
  if (Array.isArray(out.output) && out.output.length) {
    const parts = out.output.map((x) => (typeof x === 'string' ? x : (x && (x.content || x.text)) || '')).join('');
    if (parts.trim()) return parts;
  }
  return '';
}

function parseLoose(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const cleaned = raw.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  try { return JSON.parse(cleaned); } catch (err) {}
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    const slice = cleaned.slice(start, end + 1);
    try { return JSON.parse(slice); } catch (err) {}
    try { return JSON.parse(slice.replace(/,\s*}/g, '}').replace(/,\s*]/g, ']')); } catch (err) {}
  }
  return null;
}

function trimMessages(messages) {
  // نسخة أخف للطوارئ: ربع الحجم
  return messages.map((m) => ({ role: m.role, content: String(m.content || '').slice(0, Math.max(200, Math.floor(String(m.content || '').length / 4))) }));
}

// سلسلة محاولات: json_object → عادي → عادي بمحث مخفّض
async function runModel(env, model, messages, options) {
  const o = options || {};
  const attempts = [
    { tag: 'json_object', params: { messages, max_completion_tokens: o.maxTokens || 1400, temperature: o.temperature == null ? 0.2 : o.temperature, response_format: { type: 'json_object' } } },
    { tag: 'plain', params: { messages, max_completion_tokens: o.maxTokens || 1400, temperature: o.temperature == null ? 0.2 : o.temperature } },
    { tag: 'trimmed', params: { messages: trimMessages(messages), max_completion_tokens: o.maxTokens || 1400, temperature: o.temperature == null ? 0.2 : o.temperature } }
  ];
  const trace = [];
  for (const attempt of attempts) {
    let out = null;
    try {
      out = await env.AI.run(model, attempt.params);
    } catch (err) {
      trace.push({ attempt: attempt.tag, threw: String((err && err.message) || err).slice(0, 160) });
      continue;
    }
    const text = outputText(out);
    trace.push({
      attempt: attempt.tag,
      chars: text.length,
      usage: (out && out.usage) || null
    });
    if (text.trim()) return { text, tag: attempt.tag, trace };
  }
  return { text: '', tag: 'none', trace };
}

function buildMessages(input) {
  const language = input.language === 'en' ? 'en' : 'ar';
  if (input.mode === 'rephrase') {
    const avoid = (input.avoid || []).filter((x) => String(x || '').trim()).slice(0, 8);
    const avoidLines = avoid.length
      ? avoid.map((x, i) => (i + 1) + '. ' + String(x).slice(0, 400)).join('\n')
      : '(لا يوجد)';
    return [
      { role: 'system', content: [
        'أنت مساعد ردود دعم. المطلوب نفس المعنى بصياغة مختلفة تمامًا.',
        'قواعد صارمة:',
        '1) ممنوع تكرار أي جملة افتتاحية أو ختامية موجودة في الردود أدناه.',
        '2) ممنوع نسخ صياغة الردود أدناه؛ غيّر التركيب وترتيب الجمل واختيار الكلمات.',
        '3) حافظ على نفس المعنى والمعلومات والأرقام والوعود بدقة. ممنوع إضافة أي وعد جديد.',
        '4) نفس اللغة: ' + (language === 'en' ? 'إنجليزي بالكامل' : 'عربي فصيح رسمي (سعودي) بالكامل، بلا أي كلمة عامية'),
        '5) ممنوع أي إشارة إلى أنك مساعد أو نموذج. الرد جاهز للنسخ إلى العميل.',
        'شكل الرد: {"reply_text":"..."}'
      ].join('\n') },
      { role: 'user', content: [
        'المحادثة:',
        String(input.conversation || '').slice(0, 12000),
        '',
        'القالب اللي بنعيد صياغته:',
        String(input.reply || '').slice(0, 1200),
        '',
        'ردود سبق ذكرها في نفس المحادثة (ممنوع تكرار صياغتها):',
        avoidLines,
        '',
        'اسم العميل: ' + String(input.customer_name || '').slice(0, 60),
        'النوع: ' + String(input.audience || 'customer')
      ].join('\n') }
    ];
  }
  const langRules = language === 'en'
    ? [
        'العميل بيتكلم إنجليزي: الرد لازم يكون إنجليزي بالكامل، من غير أي كلمة عربية.',
        'اسم العميل يفضل إنجليزي زي ما هو مكتوب في الصفحة. ممنوع تحوّله عربي.'
      ]
    : [
        'العميل يتكلم عربي: الرد لازم يكون عربي فصيح رسمي (سعودي) بالكامل، من غير أي كلمة إنجليزية زائدة ومن غير أي مفردات عامية.',
        'لو اسم العميل مكتوب إنجليزي في الصفحة، حوّله لعربي بالاسم الأول بس (Mohamed → محمد). لو عربي سيبه زي ما هو.'
      ];
  const candidates = input.candidates
    .map((c, i) => {
      const bits = [
        (i + 1) + '. id=' + c.id,
        'القسم: ' + (c.section || '-'),
        'الحالة: ' + (c.case_title || c.title || '-'),
        'الرد اسمه: ' + (c.reply_title || '-'),
        'النوع: ' + (c.kind || '-'),
        'المرحلة: ' + (c.stage || '-')
      ];
      return bits.join(' | ') + '\n   نص الرد: ' + (c.reply || '-');
    })
    .join('\n');
  const metaLines = Object.entries(input.meta || {})
    .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
    .map(([k, v]) => k + ': ' + String(v).slice(0, 120))
    .join('\n');

  const system = [
    'أنت مساعد لموظف دعم في بولت داخل السعودية، يخاطب العملاء بالعربي الفصيح الرسمي.',
    'مهمتك: قراءة محادثة العميل، وفهم المشكلة، واختيار أنسب قالب رد من قائمة مرشحين جاهزة، وتعبئة الفراغات.',
    'قواعد صارمة:',
    '1) يجب اختيار id واحد من القائمة حرفيًا. وإن لم يوجد قالب مناسب إطلاقًا، فأعِد template_id فارغًا "".',
    '2) ممنوع اختلاق أرقام أو أسماء أو وعود غير موجودة في المحادثة أو بيانات الحالة.',
    '3) الفراغات اللي تعرفها رجّعها في fields بمفاتيح قصيرة إنجليزية: customer_name، order_id، date، amount، compensation.',
    '4) الرد النهائي JSON بس، من غير أي كلام قبله أو بعده.',
    '5) reason: سطر واحد بالعربي دائمًا — «سبب الاختيار» يُكتب بالعربي حتى لو كانت المحادثة بالإنجليزية.',
    '7) gender: "m" لو العميل راجل، "f" لو ست، وفاضي "" لو مش واضح. gender_reason: الكلمة اللي بنيت عليها.',
    '8) stage: جملة واحدة تحدد موقف الحالة الآن (مثال: «تأخر مرة أخرى بعد وعدين سابقين»).',
    '9) next_step: خطوة عملية واحدة يقوم بها أحمد بعد هذا الرد (مثال: «الاتصال بالفرع وتأكيد الموعد»).',
    '10) customer_name: الاسم كما هو مكتوب في الصفحة (أو محوَّل إلى العربية إن كانت المحادثة عربية). وإن لم يكن مكتوبًا فاتركه "".',
    'شكل الرد: {"template_id":"...","customer_name":"...","gender":"m","gender_reason":"...","fields":{},"reason":"..."}'
  ].concat(langRules).join('\n');

  const user = [
    'لغة المحادثة: ' + (language === 'en' ? 'إنجليزي' : 'عربي'),
    'بيانات الحالة:',
    metaLines || '(لا يوجد)',
    '',
    'محادثة العميل (آخر الرسايل):',
    input.conversation,
    '',
    'المرشحين:',
    candidates,
    '',
    'اختار id واحد من المرشحين واملا اللي تقدر عليه، وارجع JSON بس.'
  ].join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user }
  ];
}

function parseJson(text) {
  const raw = String(text || '').trim();
  const first = raw.indexOf('{');
  const last = raw.lastIndexOf('}');
  if (first < 0 || last <= first) return null;
  const slice = raw.slice(first, last + 1);
  try {
    return JSON.parse(slice);
  } catch (err) {
    try {
      return JSON.parse(slice.replace(/,\s*}/g, '}').replace(/,\s*]/g, ']'));
    } catch (err2) {
      return null;
    }
  }
}

export default {
  async fetch(request, env) {
    applyCors(request, env);
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === '/health') {
      return json({
        ok: true,
        service: 'bolt-ai',
        version: 'auth-5-name-ar',
        passwordHashConfigured: Boolean(env && env.PASSWORD_SHA256),
        model: (env && env.MODEL) || DEFAULT_MODEL
      });
    }
    if (url.pathname === '/api/check') {
      const seenHeader = request.headers.has('x-bolt-password') ? 'x-bolt-password'
        : (request.headers.get('authorization') ? 'authorization' : 'none');
      const raw = request.headers.get('x-bolt-password');
      let checkBody = null;
      try { checkBody = await request.json(); } catch (err) { checkBody = null; }
      const cred = readPassword(request, checkBody);
      const gate = await authorized(cred.password, env);
      return json({
        ok: gate.ok,
        header_present: seenHeader,
        header_length: raw ? raw.length : 0,
        header_has_spaces: raw ? /\s/.test(raw) : false,
        header_non_ascii: raw ? /[^\x20-\x7e]/.test(raw) : false,
        used_channel: cred.seen,
        password_length: cred.password ? cred.password.length : 0,
        reason: gate.ok ? 'ok' : gate.reason,
        fetches_library: false,
        hash_configured: Boolean(env && env.PASSWORD_SHA256)
      }, gate.ok ? 200 : 401);
    }
    if (url.pathname !== '/api/suggest' && url.pathname !== '/api/name') return json({ ok: false, error: 'not found' }, 404);
    if (request.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);

    let body = null;
    try {
      body = await request.json();
    } catch (err) {
      body = null;
    }

    const cred = readPassword(request, body);
    const gate = await authorized(cred.password, env);
    if (!gate.ok) {
      if (gate.reason === 'missing') {
        return json({ ok: false, error: 'missing_password', hint: 'ابعتها في هيدر x-bolt-password' }, 401);
      }
      if (gate.reason === 'not_configured') {
        return json({ ok: false, error: 'not_configured', hint: 'لازم سر PASSWORD_SHA256 على الـ worker' }, 500);
      }
      return json({ ok: false, error: 'unauthorized', seen: cred.seen }, 401);
    }

    if (!body) return json({ ok: false, error: 'bad json' }, 400);
    // تحويل اسم لاتيني لعربي: الاسم بس بيوصل هنا، من غير أي محادثة.
    if (url.pathname === '/api/name') {
      const name = String(body.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!name) return json({ ok: false, error: 'missing_name' }, 400);
      const modelName = env.MODEL || DEFAULT_MODEL;
      const startedName = Date.now();
      const nameMessages = [
        { role: 'system', content: [
          'مهمتك تحوّل اسم شخص مكتوب بحروف لاتينية إلى كتابته العربية الشائعة.',
          'قواعد:',
          '1) رجّع الاسم الأول بس، من غير لقب العيلة.',
          '2) الكتابة العربية المتعارف عليها: Ahmed → أحمد، Mohamed → محمد، Nazli → نازلي.',
          '3) ممنوع تترجم معنى الاسم؛ ده تحويل حروف مش ترجمة، وبحروف عربية بس (ممنوع أي حرف لاتيني أو سيريلي).',
          '4) لو النص مش اسم شخص، أو حرف واحد، أو اختصار، أو مش متأكد: رجّع سلسلة فاضية.',
          '5) الإجابة JSON بس: {"ar":"..."}'
        ].join('\n') },
        { role: 'user', content: name }
      ];
      const nameRun = await runModel(env, modelName, nameMessages, { maxTokens: 60, temperature: 0.1 });
      const nameParsed = parseLoose(nameRun.text);
      const ar = String((nameParsed && nameParsed.ar) || '').replace(/\s+/g, ' ').trim().slice(0, 30);
      const letters = ar.match(/\p{L}/gu) || [];
      const allArabic = letters.length > 0 && letters.every((ch) => /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(ch));
      if (!allArabic) {
        return json({ ok: true, ar: '', reason: 'not_a_name', model: modelName, ms: Date.now() - startedName });
      }
      return json({ ok: true, ar, model: modelName, attempt: nameRun.tag, ms: Date.now() - startedName });
    }
    if (String(body.mode || '') === 'rephrase') {
      const model0 = env.MODEL || DEFAULT_MODEL;
      const started0 = Date.now();
      const msgs = buildMessages({
        mode: 'rephrase',
        conversation: String(body.conversation || '').slice(0, 12000),
        reply: String(body.reply || '').slice(0, 1200),
        avoid: Array.isArray(body.avoid) ? body.avoid : [],
        customer_name: String(body.customer_name || '').slice(0, 60),
        language: String(body.language || '').slice(0, 4),
        audience: body.audience === 'driver' ? 'driver' : 'customer'
      });
      const run0 = await runModel(env, model0, msgs, { maxTokens: 1400, temperature: 0.8 });
      const parsed0 = parseLoose(run0.text);
      const replyText = parsed0 && typeof parsed0.reply_text === 'string' ? parsed0.reply_text.trim() : '';
      if (!replyText) {
        return json({ ok: false, error: run0.text.trim() ? 'model returned no reply_text' : 'model returned empty text', attempt: run0.tag, trace: run0.trace, raw: String(run0.text).slice(0, 200) }, 502);
      }
      return json({ ok: true, mode: 'rephrase', reply_text: replyText.slice(0, 1500), model: model0, attempt: run0.tag, ms: Date.now() - started0 });
    }
    const conversation = String((body && body.conversation) || '').slice(0, 12000);
    const candidates = Array.isArray(body && body.candidates) ? body.candidates.slice(0, 12) : [];
    if (!conversation.trim() || !candidates.length) return json({ ok: false, error: 'missing input' }, 400);

    const model = env.MODEL || DEFAULT_MODEL;
    const started = Date.now();
    const language = String((body && body.language) || '').slice(0, 4);
    const messages = buildMessages({
      conversation,
      meta: (body && body.meta) || {},
      candidates,
      language,
      scenario: (body && body.scenario) || null
    });
    const run = await runModel(env, model, messages, { maxTokens: 1400, temperature: 0.2 });
    const text = run.text;
    const parsed = parseLoose(text);
    if (!parsed || typeof parsed !== 'object') {
      return json({
        ok: false,
        error: text.trim() ? 'model returned non-json' : 'model returned empty text',
        model,
        attempt: run.tag,
        trace: run.trace,
        raw: String(text).slice(0, 300)
      }, 502);
    }
    const id = String(parsed.template_id || '').trim();
    if (!candidates.some((c) => String(c.id) === id)) {
      return json({ ok: false, error: 'template_id not in candidates', raw: String(text).slice(0, 300) }, 502);
    }
    const fields = parsed.fields && typeof parsed.fields === 'object' ? parsed.fields : {};
    const gender = String(parsed.gender || '').toLowerCase() === 'f' ? 'f' : (String(parsed.gender || '').toLowerCase() === 'm' ? 'm' : '');
    return json({
      ok: true,
      template_id: id,
      fields,
      customer_name: String(parsed.customer_name || '').slice(0, 60),
      gender,
      gender_reason: String(parsed.gender_reason || '').slice(0, 120),
      stage: String(parsed.stage || '').slice(0, 200),
      next_step: String(parsed.next_step || '').slice(0, 300),
      reason: String(parsed.reason || '').slice(0, 300),
      model,
      ms: Date.now() - started
    });
  }
};
