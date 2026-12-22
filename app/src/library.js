'use strict';

/*
  المكتبة: بتنزّل من اللينك وقت التشغيل، بتتحفظ نسخة محلية، والبرنامج بيشتغل
  أوفلاين من النسخة المحلية. مفيش أي طلب شبكة تاني غير طلب المكتبة نفسه.

  شكل المكتبة اللي بيجي من /api/library.json (format: bolt-support-library, schema: 1):
  {
    format, schema, generated_at, agent_name, name_token,
    counts: { hubs, sections, cases, replies },
    hubs:     [{ id, name, desc, order, cases:<عدد> }],
    sections: [{ id, name, hub, order, cases:<عدد> }],
    cases:    [{ id, title, section:<id>, hub:<id>, order, source, review, procedure,
                 replies: [{ id, title, kind:'captain'|'rider'|'notice', stage,
                             ready:{ m, f }, original:{ m, f } | null,
                             fields:[], compensation:object|null, review:boolean }] }]
  }
  التطبيع تحت متسامح شوية: بيقبل section كنص أو أوبجكت، وready كنص أو {m,f}،
  وcases جوه hub لو الشكل اتغيّر.
*/

const fs = require('fs');
const path = require('path');

const KIND_LABELS = {
  rider: 'رد للعميل',
  captain: 'رد للكابتن',
  notice: 'تنبيه',
  staff: 'رد داخلي'
};

const KIND_ORDER = ['rider', 'captain', 'notice'];

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function firstText(...values) {
  for (const value of values) {
    const found = text(value);
    if (found) return found;
  }
  return '';
}

function audienceForKind(kind) {
  return kind === 'captain' ? 'driver' : 'customer';
}

function normalizeAudience(value, fallback) {
  const raw = text(value).toLowerCase();
  if (['customer', 'client', 'rider', 'عميل', 'العملاء', 'ردود العملاء'].indexOf(raw) >= 0) return 'customer';
  if (['driver', 'captain', 'سواق', 'السواق', 'كابتن'].indexOf(raw) >= 0) return 'driver';
  return fallback || 'customer';
}

function normalizeKind(value) {
  const raw = text(value).toLowerCase();
  if (['rider', 'customer', 'client', 'عميل', 'العميل', 'راكب'].includes(raw)) return 'rider';
  if (['captain', 'driver', 'كابتن', 'الكابتن', 'سواق', 'سائق'].includes(raw)) return 'captain';
  if (['notice', 'alert', 'تنبيه', 'اشعار'].includes(raw)) return 'notice';
  if (['staff', 'internal', 'داخلي', 'للموظفين'].includes(raw)) return 'staff';
  return raw || '';
}

function kindLabel(kind) {
  return KIND_LABELS[kind] || 'رد';
}

// ready ممكن يبقى نص واحد، أو {m, f}، أو {male, female}
function normalizeVariant(value) {
  if (typeof value === 'string') return { m: value.trim(), f: value.trim() };
  if (value && typeof value === 'object') {
    return {
      m: firstText(value.m, value.male, value.masculine, value['مذكر']),
      f: firstText(value.f, value.female, value.feminine, value['مؤنث'])
    };
  }
  return { m: '', f: '' };
}

function normalizeReplies(rawCase, caseId) {
  let rawReplies = rawCase.replies || rawCase.answers || rawCase.responses;
  if (!rawReplies && (rawCase.ready || rawCase.body || rawCase.text || rawCase.reply)) {
    rawReplies = [rawCase];
  }
  if (typeof rawReplies === 'string') rawReplies = [{ ready: rawReplies }];
  if (rawReplies && !Array.isArray(rawReplies) && typeof rawReplies === 'object') rawReplies = [rawReplies];

  const replies = [];
  (Array.isArray(rawReplies) ? rawReplies : []).forEach((rawReply, index) => {
    if (!rawReply) return;
    if (typeof rawReply === 'string') {
      const body = rawReply.trim();
      if (body) {
        replies.push({
          id: `${caseId}-r${index + 1}`,
          kind: 'rider',
          title: '',
          ready: { m: body, f: body },
          original: { m: '', f: '' },
          review: false,
          hasCompensation: false,
          fields: []
        });
      }
      return;
    }
    if (typeof rawReply !== 'object') return;
    const ready = normalizeVariant(
      rawReply.ready !== undefined
        ? rawReply.ready
        : firstText(rawReply.body, rawReply.text, rawReply.content, rawReply.reply, rawReply.answer) || ''
    );
    if (!ready.m && !ready.f) return;
    const original = normalizeVariant(rawReply.original);
    // الإنجليزي في المكتبة الحية جوّه ready: en / en_f / en_review
    const rawReady = (rawReply.ready && typeof rawReply.ready === 'object') ? rawReply.ready : {};
    const enText = firstText(rawReady.en, rawReady.en_m, rawReply.en, rawReply.english?.m);
    const enFemText = firstText(rawReady.en_f, rawReady.en_female, rawReply.en_f, rawReply.english?.f);
    const enReview = Boolean(rawReady.en_review || rawReply.en_review || rawReply.english?.review);
    const fields = Array.isArray(rawReply.fields) ? rawReply.fields.map(text).filter(Boolean) : [];
    const compensation = rawReply.compensation;
    const replyId = firstText(rawReply.id, rawReply.replyId) || `${caseId}-r${index + 1}`;
    const kind = normalizeKind(rawReply.kind || rawReply.target);
    const base = {
      id: replyId,
      kind,
      audience: audienceForKind(kind),
      title: text(rawReply.title),
      workflowRank: Number.isFinite(rawReply.workflow_rank) ? rawReply.workflow_rank : Number.isFinite(rawReply.workflowRank) ? rawReply.workflowRank : 999,
      prov: text(rawReply.prov),
      stage: text(rawReply.stage),
      ready,
      original,
      english: (enText || enFemText) ? { m: enText || enFemText, f: enFemText || enText, review: enReview } : null,
      review: Boolean(rawReply.review || rawReply.missing || rawReply.prov === 'ours'),
      hasCompensation: Boolean(rawReply.hasCompensation || (compensation && typeof compensation === 'object' && Object.keys(compensation).length)),
      compensationLabel: text(rawReply.compensationLabel),
      fields
    };
    replies.push(base);

    // خيارات التعويض: كل خيار نص رد كامل، فبيتضاف كرد إضافي بنفس النوع
    if (compensation && typeof compensation === 'object') {
      let optionIndex = 0;
      for (const [label, variant] of Object.entries(compensation)) {
        const readyVariant = normalizeVariant(
          variant && typeof variant === 'object' && (variant.m || variant.f || variant.ready)
            ? variant.ready || variant
            : variant
        );
        if (!readyVariant.m && !readyVariant.f) continue;
        optionIndex += 1;
        replies.push({
          id: `${replyId}-comp-${optionIndex}`,
          kind,
          title: `${base.title || ''} — ${label}`.trim(),
          ready: readyVariant,
          original: { m: '', f: '' },
          review: base.review,
          hasCompensation: false,
          compensationLabel: label,
          fields: base.fields
        });
      }
    }
  });

  // ترتيب الردود زي ما هي واصلة من المكتبة: مفيش فرز داخلي بيعيد ترتيبها
  return replies;
}

/*
  التطبيع متسامح عن قصد: بيقبل الشكل الحالي، وأي شكل قريب منه،
  لأن الشكل بيتطور في الداشبورد.
*/
function caseAudience(rawCase, replies) {
  if (rawCase && rawCase.audience) return normalizeAudience(rawCase.audience, null);
  let customer = 0;
  let driver = 0;
  for (const r of replies || []) {
    if (r.audience === 'driver') driver += 1; else customer += 1;
  }
  return driver > customer ? 'driver' : 'customer';
}

function normalizeLibrary(raw) {
  const root = Array.isArray(raw) ? { cases: raw } : raw && typeof raw === 'object' ? raw : null;
  if (!root) throw new Error('الملف ليس ملف مكتبة صالحًا');

  let rawCases = Array.isArray(root.cases)
    ? root.cases
    : Array.isArray(root.items)
      ? root.items
      : Array.isArray(root.templates)
        ? root.templates
        : [];
  if (!rawCases.length && Array.isArray(root.hubs)) {
    for (const hub of root.hubs) {
      if (hub && Array.isArray(hub.cases)) rawCases = rawCases.concat(hub.cases);
    }
  }
  if (!rawCases.length) throw new Error('المكتبة لا تحتوي على أي حالة');

  const hubs = new Map();
  for (const hub of Array.isArray(root.hubs) ? root.hubs : []) {
    if (!hub || typeof hub !== 'object') continue;
    const id = firstText(hub.id, hub.slug, hub.key, hub.name);
    if (id) hubs.set(id, { id, name: firstText(hub.name, hub.title, id) });
  }

  const sections = new Map();
  for (const section of Array.isArray(root.sections) ? root.sections : []) {
    if (!section) continue;
    if (typeof section === 'string') {
      sections.set(section, { id: section, name: section, hubId: '' });
      continue;
    }
    const id = firstText(section.id, section.slug, section.key, section.name);
    if (!id) continue;
    sections.set(id, {
      id,
      name: firstText(section.name, section.title, id),
      hubId: firstText(section.hub, section.hubId, section.hub_id)
    });
  }

  const cases = [];
  for (const rawCase of rawCases) {
    if (!rawCase || typeof rawCase !== 'object') continue;
    const id = firstText(rawCase.id, rawCase.caseId, rawCase.case_id, rawCase.slug, rawCase.key);
    const title = firstText(rawCase.title, rawCase.name, rawCase.question, rawCase.summary, rawCase.label);

    let sectionId = '';
    let sectionName = '';
    if (rawCase.section && typeof rawCase.section === 'object') {
      sectionId = firstText(rawCase.section.id, rawCase.section.slug, rawCase.section.name);
      sectionName = firstText(rawCase.section.name, rawCase.section.title);
    } else {
      sectionId = firstText(rawCase.section, rawCase.sectionId, rawCase.section_id, rawCase.category);
    }
    const knownSection = sectionId ? sections.get(sectionId) : null;
    if (knownSection) {
      sectionName = sectionName || knownSection.name;
    }
    if (!sectionName) sectionName = sectionId || 'بدون قسم';

    let hubId = '';
    if (rawCase.hub && typeof rawCase.hub === 'object') hubId = firstText(rawCase.hub.id, rawCase.hub.name);
    else hubId = firstText(rawCase.hub, rawCase.hubId, rawCase.hub_id);
    if (!hubId && knownSection) hubId = knownSection.hubId;
    const hubName = (hubId && hubs.get(hubId) ? hubs.get(hubId).name : '') || firstText(rawCase.hubName) || '';

    let keywords = rawCase.keywords || rawCase.tags || rawCase.keys || rawCase.kw || [];
    if (typeof keywords === 'string') keywords = keywords.split(/[,،|]/);
    if (!Array.isArray(keywords)) keywords = [];
    keywords = keywords.map(text).filter(Boolean);

    const replies = normalizeReplies(rawCase, id || `case-${cases.length + 1}`);
    if (!title && !id) continue;
    cases.push({
      id: id || `case-${cases.length + 1}`,
      title: title || id,
      familyId: firstText(rawCase.family_id, rawCase.familyId),
      familyTitle: firstText(rawCase.family_title, rawCase.familyTitle),
      familyRank: Number.isFinite(rawCase.family_rank) ? rawCase.family_rank : Number.isFinite(rawCase.familyRank) ? rawCase.familyRank : 999,
      sectionId,
      sectionName,
      hubId,
      hubName,
      keywords,
      audience: caseAudience(rawCase, replies),
      replies
    });
  }

  if (!cases.length) throw new Error('المكتبة تحتوي على حالات دون أي عنوان صالح');

  return {
    format: text(root.format),
    version: String(root.schema || root.version || 1),
    generated: firstText(root.generated_at, root.generated, root.updatedAt),
    demo: Boolean(root.demo || (root.meta && root.meta.demo)),
    nameToken: firstText(root.name_token, root.nameToken) || '{{اسم العميل}}',
    agentName: firstText(root.agent_name, root.agentName, root.meta && root.meta.agent_name),
    counts: root.counts && typeof root.counts === 'object' ? root.counts : null,
    hubs: Array.from(hubs.values()),
    sections: Array.from(sections.values()),
    cases
  };
}

/*
  اختيار الرد: بنحاول نجيب نفس النوع (عميل/كابتن) اللي المستخدم عايزه،
  وبعدين نفس النوع المطلوب (مذكر/مؤنث)، وبعدين أي حاجة متاحة.
*/
function pickReply(caseItem, options) {
  const opts = options || {};
  const replies = (caseItem && caseItem.replies) || [];
  if (!replies.length) return null;

  let chosen = null;
  if (opts.replyId) chosen = replies.find((reply) => reply.id === opts.replyId) || null;
  if (!chosen && opts.kind) chosen = replies.find((reply) => reply.kind === opts.kind) || null;
  if (!chosen) chosen = replies[0];

  const wanted = opts.gender === 'female' ? 'f' : 'm';
  const other = wanted === 'f' ? 'm' : 'f';
  const body = chosen.ready[wanted] || chosen.ready[other] || '';
  return {
    reply: chosen,
    body,
    kind: chosen.kind,
    label: kindLabel(chosen.kind),
    genderUsed: chosen.ready[wanted] ? wanted : other,
    approximated: !chosen.ready[wanted]
  };
}

function replyForGender(caseItem, gender) {
  const picked = pickReply(caseItem, { gender });
  if (!picked) return null;
  return { id: picked.reply.id, gender: picked.genderUsed === 'f' ? 'female' : 'male', body: picked.body, kind: picked.kind };
}

/*
  لو المكتبة مفيهاش نسخة بالنوع المطلوب (نادراً)، بنحوّل النص تحويل بسيط
  (تحية + أشهر الأفعال) وبنقول في الواجهة إنه تحويل تقريبي.
*/
const FEMININE_WORDS = [
  ['عزيزي', 'عزيزتي'], ['شريكنا', 'شريكتنا'], ['عميلنا', 'عميلتنا'],
  ['تقدر', 'تقدرين'], ['تريد', 'تريدين'], ['تحتاج', 'تحتاجين'], ['تحب', 'تحبين'],
  ['تعرف', 'تعرفين'], ['تفضل', 'تفضلين'], ['تقوم', 'تقومين'], ['تستلم', 'تستلمين'],
  ['تسدد', 'تسددين'], ['تتواصل', 'تتواصلين'], ['تشوف', 'تشوفين'], ['تلاحظ', 'تلاحظين'],
  ['تأكد', 'تأكدي'], ['تواصل', 'تواصلي'], ['أرسل', 'أرسلي'], ['ارسل', 'ارسلي'],
  ['راجع', 'راجعي'], ['اضغط', 'اضغطي'], ['اختر', 'اختاري'], ['أدخل', 'أدخلي'],
  ['سجل', 'سجلي'], ['جرب', 'جربي'], ['انتظر', 'انتظري'], ['اتبع', 'اتبعي'],
  ['يمكنك', 'يمكنكِ'], ['لك', 'لكِ'], ['عليك', 'عليكِ'], ['معك', 'معكِ']
];

function feminize(body) {
  let out = String(body || '');
  for (const [male, female] of FEMININE_WORDS) {
    const re = new RegExp(`(^|[^\\p{L}])${male}(?=$|[^\\p{L}])`, 'gu');
    out = out.replace(re, (match, before) => `${before}${female}`);
  }
  return out;
}

/*
  اسم العميل: المكتبة بتسيب {{اسم العميل}}، وبعض النصوص القديمة فيها (الاسم).
*/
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

function fillReply(body, customerName) {
  let out = String(body || '');
  const name = text(customerName);
  const arabicBody = /[\u0600-\u06FF]/.test(String(body || '').replace(/\{\{[^}]*\}\}/g, ''));
  const token = '\\{\\{\\s*اسم العميل\\s*\\}\\}|\\{\\{\\s*customer(_?name)?\\s*\\}\\}';
  if (name) {
    out = out.replace(new RegExp(token, 'gi'), name);
  } else {
    // مفيش اسم → تحية عامة: نشيل الفراغ والفاصلة اللي جنبه
    out = out.replace(new RegExp('([^\\s،,])\\s*(?:' + token + ')\\s*([،,])', 'g'), function (match, before) { return before + match.slice(-1); });
    out = stripPlaceholder(out, token);
  }
  if (name) out = out.replace(/\(\s*الاسم\s*\)/g, name);
  else out = out.replace(/\(\s*الاسم\s*\)/g, '');
  out = out.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+$/, '');
  return out;
}

class LibraryStore {
  constructor(options) {
    const opts = options || {};
    this.dir = opts.dir;
    this.cachePath = path.join(this.dir, 'library.json');
    this.url = opts.url || '';
    this.password = opts.password || '';
    this.timeoutMs = opts.timeoutMs || 20000;
    this.library = null;
    this.status = {
      state: 'empty',
      message: 'لا توجد مكتبة محفوظة بعد',
      count: 0,
      source: '',
      lastSync: '',
      demo: false
    };
  }

  setConfig(url, password) {
    if (typeof url === 'string' && url) this.url = url;
    if (typeof password === 'string') this.password = password;
  }

  setLibrary(library, source) {
    this.library = library;
    const isDemo = source === 'demo' || Boolean(library.demo);
    let message;
    if (source === 'demo') message = 'مكتبة تجريبية (5 حالات) — لم يكتمل التنزيل بعد';
    else if (source === 'cache') message = 'يعمل من النسخة المحلية';
    else message = 'المكتبة محدّثة';
    this.status = {
      state: isDemo ? 'demo' : source === 'cache' ? 'offline' : 'ok',
      message,
      count: library.cases.length,
      source,
      lastSync: this.status.lastSync || '',
      demo: isDemo
    };
    return this.status;
  }

  loadCache() {
    try {
      const raw = fs.readFileSync(this.cachePath, 'utf8');
      const library = normalizeLibrary(JSON.parse(raw));
      this.setLibrary(library, 'cache');
      return library;
    } catch (err) {
      return null;
    }
  }

  hasLibrary() {
    return Boolean(this.library && this.library.cases && this.library.cases.length);
  }

  async fetchRemote() {
    if (!this.url) throw new Error('لا يوجد رابط للمكتبة في الإعدادات');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const headers = { accept: 'application/json', 'user-agent': 'SupportReplyAssistant/1.0' };
      if (this.password) headers['x-bolt-password'] = this.password;
      const response = await fetch(this.url, { headers, signal: controller.signal, redirect: 'error' });
      if (response.status === 401 || response.status === 403) {
        throw new Error('كلمة السر غير صحيحة أو ناقصة');
      }
      if (response.status === 404) throw new Error('مسار المكتبة غير موجود (404)');
      if (!response.ok) throw new Error(`استجاب الخادم بالرمز ${response.status}`);
      const body = await response.text();
      let parsed;
      try {
        parsed = JSON.parse(body);
      } catch (err) {
        throw new Error('البيانات الواردة من الخادم غير صالحة');
      }
      return normalizeLibrary(parsed);
    } finally {
      clearTimeout(timer);
    }
  }

  saveCache(library) {
    fs.mkdirSync(this.dir, { recursive: true });
    const tmp = `${this.cachePath}.tmp`;
    const payload = JSON.stringify({
      format: library.format,
      schema: Number(library.version) || 1,
      generated_at: library.generated,
      demo: library.demo,
      name_token: library.nameToken,
      agent_name: library.agentName,
      counts: library.counts,
      hubs: library.hubs,
      sections: library.sections,
      cases: library.cases
    });
    fs.writeFileSync(tmp, payload, 'utf8');
    fs.renameSync(tmp, this.cachePath);
  }

  async sync() {
    try {
      const library = await this.fetchRemote();
      this.saveCache(library);
      this.setLibrary(library, 'remote');
      this.status.lastSync = new Date().toISOString();
      return { ok: true, status: this.status };
    } catch (err) {
      const message = err && err.name === 'AbortError' ? 'استغرق الطلب وقتًا طويلًا وانقطع الاتصال' : String((err && err.message) || err);
      if (!this.hasLibrary()) this.loadCache();
      this.status = Object.assign({}, this.status, {
        state: this.hasLibrary() ? 'offline' : 'error',
        message: this.hasLibrary() ? 'يعمل من النسخة المحلية' : message
      });
      return { ok: false, error: message, status: this.status };
    }
  }
}

module.exports = {
  LibraryStore,
  normalizeLibrary,
  normalizeKind,
  kindLabel,
  pickReply,
  replyForGender,
  feminize,
  fillReply
};

/*
  بترجّع الأكياس الخاصة بجمهور معيّن (عميل ولا سواق). لو مفيش ولا واحد
  للجمهور المطلوب، بترجّع الكل عشان الشاشة متبقاش فاضية من غير سبب.
*/
const relatedCases = [
  ['s6-04','s6-05','s6-06'], ['s6-01','s6-02','s6-03'],
  ['s7-01','s7-03'], ['s4-03','s11-02'], ['s4-04','s11-12','s11-13'],
  // اعتذار للعميل واعتذار للكابتن: نفس الحالة من الناحيتين، كارت واحد (٢٢ ديسمبر ٢٠٢٦).
  ['s8-01','s8-06','s8-07','s9-01','s9-07','s9-08']
];
function casesForAudience(cases, audience, options={}) {
  const list = Array.isArray(cases) ? cases : [];
  const wanted = audience === 'driver' ? 'driver' : 'customer';
  const kind = wanted === 'driver' ? 'captain' : 'rider';
  const seen = new Set();
  return list.flatMap(c => {
    const legacy=relatedCases.find(g=>g.includes(c.id));
    const dynamic=options.groupFamilies&&c.familyId;
    const groupKey=dynamic?"family:"+c.familyId:legacy;
    if(groupKey && seen.has(groupKey))return [];
    if(groupKey)seen.add(groupKey);
    const family=dynamic?list.filter(x=>x.familyId===c.familyId):legacy?legacy.map(id=>list.find(x=>x.id===id)).filter(Boolean):[c];
    let replies = family.flatMap(x=>(x.replies||[]).map(r=>({...r,sourceCaseTitle:x.title,sourceCaseId:x.id}))).filter(r => r.kind === kind ||
      (!r.kind && (c.audience || 'customer') === wanted));
    if(dynamic)replies.sort((a,b)=>(a.workflowRank??999)-(b.workflowRank??999));
    const title=dynamic&&c.familyTitle?c.familyTitle:family[0].title.replace(/\s*[-–]\s*(عميل|كابتن)$/, "");
    return replies.length ? [{...c,title,keywords:[...(Array.isArray(c.keywords)?c.keywords:[]),...family.slice(1).map(x=>x.title)], audience:wanted, replies}] : [];
  });
}

module.exports.casesForAudience = casesForAudience;
