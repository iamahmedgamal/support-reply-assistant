'use strict';

const $ = (id) => document.getElementById(id);
let state = {
  view: 'gate', cards: [], selected: 0, pinned: true, audience: 'customer',
  name: '', customerFirstName: '', agentName: '', libraryAgentName: '', nameChoices: [], gender: '', genderReason: '', method: 'text',
  manual: false, manualCards: [], manualLang: 'ar', manualNote: '', manualQuery: '', manualBusy: false
};
let edited = false;

/* الكروت المعروضة دلوقتي: كروت الشاشة، أو نتايج البحث اليدوي لو البحث مفتوح */
function visibleCards() {
  if (state.manual) return state.manualCards || [];
  return state.cards || [];
}

function setView(view) {
  $('gate').classList.toggle('hidden', view !== 'gate');
  $('setup').classList.toggle('hidden', view !== 'setup');
  $('panel').classList.toggle('hidden', view !== 'panel');
}

/*
  بناء النص النهائي: صيغة الجنس + الاسم + أي فراغات معروفة.
  نفس القاعدة اللي في البرنامج، بس محلية عشان التعديل يبقى فوري.
*/
// Only vary courtesy phrases. All operational text stays verbatim.
const courtesy = [
  [/شكرًا لتواصلك معنا/u,'نشكرك على تواصلك معي'],
  [/شكراً لتواصلك معنا/u,'نشكرك على تواصلك معي'],
  [/نشكرك على تواصلك معي/u,'شكرًا لتواصلك معي'],
  [/حياك الله/u,'أهلًا وسهلًا'],
  [/من فضلك/u,'لو سمحت'],
  [/Thank you for contacting us/i,'Thanks for getting in touch with us'],
  [/Thank you for reaching out/i,'Thanks for reaching out'],
  [/We appreciate your patience/i,'Thank you for your patience']
];
/*
  نفس دوال الأسماء اللي في البرنامج (src/names.js) — نسخة للعرض بس،
  عشان الاسم يتغيّر في الكارت فورًا من غير ما نستنى قراءة جديدة.
*/
const NAME_PARTICLES = ['عبد', 'ابو', 'أبو', 'ام', 'أم', 'بن', 'بنت', 'آل'];
function firstName(value) {
  const clean = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const parts = clean.split(' ');
  if (parts.length > 1 && NAME_PARTICLES.indexOf(parts[0]) >= 0) return parts[0] + ' ' + parts[1];
  return parts[0];
}
function escapeRe(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function fillAgentName(body, libraryName, agentName) {
  let out = String(body == null ? '' : body);
  const from = String(libraryName == null ? '' : libraryName).trim();
  const to = String(agentName == null ? '' : agentName).trim();
  // الردود الجديدة بتحمل توكن بدل الاسم، والاسم بييجي من إعدادات الموظف.
  if (to) out = out.replace(/\{\{اسم الموظف\}\}/g, to);
  if (!from || !to || from === to) return out;
  const f = escapeRe(from);
  out = out.replace(new RegExp('(معك\\s+)' + f + '(?=[\\s،,.!]|$)', 'g'), function (m, before) { return before + to; });
  out = out.replace(new RegExp(f + '(\\s+من\\s+فريق)', 'g'), function (m, after) { return to + after; });
  out = out.replace(new RegExp("(\\b(?:I\\s*am|I['\u2019]m|This is)\\s+)" + f + '(?=[\\s,.]|$|\\s+from)', 'gi'), function (m, before) { return before + to; });
  out = out.replace(new RegExp(f + '(\\s+from\\b)', 'gi'), function (m, after) { return to + after; });
  return out;
}

let rewriteKey = '';
const fieldValues=new Map();
function clearDraft() {
  rewriteKey='';
  fieldValues.clear();
  $('reply-fields').replaceChildren();
  $('reply-fields').hidden=true;
  delete $('reply-fields').dataset.key;
}
function drawFields(preview) {
  const host=$('reply-fields');
  const key=preview?.fieldKey || '';
  if(host.dataset.key===key) return;
  host.dataset.key=key;
  host.replaceChildren();
  host.hidden=!preview?.tokens.length;
  for(const field of preview?.tokens || []) {
    const label=document.createElement('label');
    label.textContent=field;
    const box=document.createElement('input');
    box.dir='auto';box.autocomplete='off';box.maxLength=160;
    box.placeholder='اختياري · ('+fieldLabel(field)+')';
    box.value=fieldValues.get(key)?.get(field) || '';
    box.oninput=()=>{
      if(!fieldValues.has(key))fieldValues.set(key,new Map());
      fieldValues.get(key).set(field,box.value.trim());
      rewriteKey='';
      renderCards();
    };
    label.append(box);host.append(label);
  }
}
/*
  المتكلم في الرد هو الموظف، مش الشركة: «تواصلك معنا» بتبقى «تواصلك معي».
  (حكم أحمد، ١٩ ديسمبر ٢٠٢٦: «لازم تبقى إن أنا اللي بتواصل معاه».)
*/
function employeeVoice(text) {
  return String(text == null ? '' : text)
    .replace(/شكرًا لتواصلك معنا/g, 'شكرًا لتواصلك معي')
    .replace(/شكراً لتواصلك معنا/g, 'شكراً لتواصلك معي')
    .replace(/نشكرك على تواصلك معنا/g, 'نشكرك على تواصلك معي')
    .replace(/Thank you for contacting us/gi, 'Thank you for contacting me')
    .replace(/Thank you for reaching out to us/gi, 'Thank you for reaching out to me')
    .replace(/Thanks for getting in touch with us/gi, 'Thanks for getting in touch with me')
    .replace(/We appreciate your patience/gi, 'I appreciate your patience');
}
function reword(raw) {
  const rule = courtesy.find(([pattern]) => pattern.test(raw));
  return rule ? raw.replace(...rule) : raw;
}
/*
  سطر فاضي أو قيمة بلانك مش بتوصل للرد المنسوخ:
  مسافات زيادة وأقواس فاضية بتتشال، والسطور اللي فيها ترقيم لوحده بتتشال،
  والسطر الفاضي اللي بيفصل فقرات حقيقية بيفضل زي ما هو.
*/
function tidyReply(text) {
  const lines = String(text || '')
    .replace(/[ \t]+([،,.!؟:])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\(\s*\)/g, '')
    .replace(/[ \t]+$/gm, '')
    .split('\n')
    .filter((line) => line.trim() === '' || !/^[\s،,.!؟:\-–—]+$/.test(line));
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '').trim();
}
function keyFor(card,body) {
  return JSON.stringify([state.manual,state.customerText,state.gender,card.id,card.replyId,body]);
}
function fieldLabel(k, english=false) {
  const t=String(k).trim();
  if(!english)return t;
  const n=t.match(/^المبلغ\s+(\d+)$/);
  if(n)return "Amount "+n[1];
  const labels={"التاريخ":"Date","الوقت":"Time","تاريخ الرحلة":"Trip date","وقت الرحلة":"Trip time","تاريخ التحويل":"Transfer date","رقم الشكوى":"Complaint number","سبب الحظر":"Block reason","سبب المشكلة":"Issue reason","سبب زيادة السعر":"Fare increase reason","اسم المستند":"Document name","الغرض المفقود":"Lost item","عدد الرحلات":"Number of trips","عدد الرحلات المطلوبة":"Required trips","عدد الرحلات المكتملة":"Completed trips","عدد الساعات المطلوبة":"Required hours","عدد الساعات المكتملة":"Completed hours","معدل القبول المطلوب":"Required acceptance rate","معدل القبول الفعلي":"Actual acceptance rate","مدينة العرض":"Offer city","مدينة العمل":"Trip city","آخر أرقام الجوال":"Last digits of mobile number","من تاريخ":"From date","إلى تاريخ":"To date","تاريخ الطلب":"Request date","تاريخ انتهاء الفحص":"Inspection expiry date","تاريخ دورة التحويل":"Payout cycle date"};
  return labels[t]||t;
}

function compose(card) {
  if(card.choices?.length && !card.stageSelected) return {body:'',original:'',alternate:'',missing:['اختار الرسالة حسب المرحلة'],tokens:[],fieldKey:''};
  const gender = state.gender;
  let body = '';
  if (gender === 'f' && card.rawF) body = card.rawF;
  else if (gender === 'm' && card.rawM) body = card.rawM;
  else body = card.rawM || card.rawF || '';
  // اسم الموظف: استبدال وقت العرض بس — نص المكتبة ما بيتغيرش
  body = fillAgentName(body, state.libraryAgentName || state.agentName || '', state.agentName || '');
  // في الرد بنستخدم الاسم الأول للعميل، مش الاسم بالكامل
  const name = firstName(String(state.name || state.customerFirstName || '').trim());
  const arabicBody = /[\u0600-\u06FF]/.test(String(body).replace(/\{\{[^}]*\}\}/g, ''));
  const token = '\\{\\{\\s*اسم العميل\\s*\\}\\}|\\{\\{\\s*customer(_?name)?\\s*\\}\\}';
  if (name) {
    body = body.replace(new RegExp(token, 'gi'), () => name);
  } else {
    // مفيش اسم → تحية عامة: الفراغ بيتشال هو والفاصلة اللي جنبه
    body = dropNameToken(body, token);
  }
  const fieldKey=JSON.stringify([state.manual,card.id,card.replyId,body]);
  const tokens=[...new Set(Array.from(body.matchAll(/\{\{([^}]+)\}\}/g),m=>m[1].trim()))];
  const beforeFields=body;
  const missing=tokens.filter(k=>!fieldValues.get(fieldKey)?.get(k));
  const fill=raw=>raw.replace(/\{\{([^}]+)\}\}/g,(_,k)=>{
    const key=k.trim(),value=fieldValues.get(fieldKey)?.get(key);
    return value?String(value).replace(/[\u0660-\u0669\u06f0-\u06f9]/g,d=>String(d.charCodeAt(0)&15)):"("+fieldLabel(key,!arabicBody)+")";
  });
  body=fill(body);
  body=tidyReply(employeeVoice(body));
  const original = body;
  const alternate = tidyReply(employeeVoice(fill(reword(beforeFields))));
  const key = keyFor(card,body);
  const changed = rewriteKey === key && alternate !== body;
  return {tokens,fieldKey,body: changed ? alternate : body, original, key, changed, alternate, missing};

}

/*
  لو الاسم مش معروف (في أي لغة) بنشيل الفراغ بالكامل
  مع الفاصلة اللي حواليه، عشان الجملة تفضل سليمة.
*/
/* مفيش اسم: نشيل الفراغ من غير ما نكسر الجملة — «حياك الله عزيزي، شكرًا…» */
function dropNameToken(text, pattern) {
  let out = String(text || '');
  out = out.replace(new RegExp('([^\\s،,])\\s*(?:' + pattern + ')\\s*([،,])', 'g'), function (match, before) { return before + match.slice(-1); });
  out = out.replace(new RegExp('[ \\t]*[،,][ \\t]*(?:' + pattern + ')', 'g'), '،');
  out = stripPlaceholder(out, pattern);
  return out.replace(/[ \t]{2,}/g, ' ').trim();
}

function stripPlaceholder(text, pattern) {
  let out = String(text || '');
  out = out.replace(new RegExp('[ \t]*[,،][ \t]*(?:' + pattern + ')', 'g'), '');
  out = out.replace(new RegExp('(?:' + pattern + ')[ \t]*[,،][ \t]*', 'g'), '');
  out = out.replace(new RegExp(pattern, 'g'), '');
  out = out.replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+/, '').replace(/[ \t]+$/, '');
  if (/^[a-z]/.test(out)) out = out.charAt(0).toUpperCase() + out.slice(1);
  return out;
}

function renderCards() {
  const wrap = $('cards');
  wrap.innerHTML = '';
  const list = visibleCards();
  if (state.selected >= list.length) state.selected = 0;
  if(!list.length){
    const empty=document.createElement('section');empty.className='empty-workbench';
    const h=document.createElement('h2');h.textContent=state.manual?'ابحث عن رد':state.reading?'جارٍ قراءة المحادثة':state.stopped?'القراءة متوقفة':'ابدأ من المحادثة';
    const p=document.createElement('p');p.textContent=state.manual?'اكتب كلمة أو الصق رسالة، أو تصفّح الردود الموجودة.':state.reading?'سيظهر الرد هنا بعد قراءة الرسالة.':'اختر نافذة Beehive أو استخدم البحث اليدوي إذا كانت القراءة غير متاحة.';
    empty.append(h,p);
    if(!state.manual&&!state.reading){
      const actions=document.createElement('div');actions.className='empty-actions';
      const read=document.createElement('button');read.className='primary';read.textContent=state.stopped?'تشغيل القراءة':'إعادة قراءة الشاشة';read.onclick=()=>state.stopped?$('stop').click():window.app.readNow();
      const search=document.createElement('button');search.textContent='بحث يدوي';search.onclick=()=>$('manual-toggle').click();
      const browse=document.createElement('button');browse.textContent='تصفّح المكتبة';browse.onclick=()=>{$('manual-toggle').click();$('manual-browse').click()};
      actions.append(read,search,browse);empty.append(actions);
    }
    if(!state.manual && (state.nearMisses||[]).length){
      const box=document.createElement('div');box.className='near-miss';
      const h=document.createElement('div');h.className='near-title';h.textContent='أقرب حالات — مش اقتراحات، اختار بنفسك:';
      box.append(h);
      for(const n of state.nearMisses){
        const row=document.createElement('div');row.className='near-row';
        row.textContent=n.percent+'% · '+n.title+(n.section?' · '+n.section:'');
        box.append(row);
      }
      empty.append(box);
    }
    wrap.append(empty);
  }
  list.forEach((card, index) => {
    const composed = compose(card);
    const el = document.createElement('div');
    el.className = 'card' + (index === state.selected ? ' sel' : '');

    const head = document.createElement('div');
    head.className = 'head';
    const left = document.createElement('span');
    left.textContent = [card.sectionName,card.caseTitle || card.title].filter(Boolean).join(' / ');
    head.title = 'درجة ترتيب البحث حسب تشابه النص وسجل الاستخدام. راجع الحالة قبل النسخ.';
    const right = document.createElement('span');
    right.className = 'pct';
    right.title = 'درجة تشابه نصي تقديرية، وليست تأكيدًا لصحة الإجراء';
    // الرقم الخام بيتقري غلط («٥٤٪» = نص تطابق). بنقول الدرجة بكلام.
    const pct = Number(card.percent);
    right.textContent = !Number.isFinite(pct) ? '' : (pct >= 85 ? 'تطابق قوي' : pct >= 65 ? 'تطابق متوسط' : 'تطابق ضعيف');
    head.appendChild(left);
    head.appendChild(right);

    if(card.choices?.length){
      const buttons=document.createElement('div');buttons.className='var-row';
      for(const option of card.choices){
        const b=document.createElement('button');
        b.type='button';b.disabled=!option.card;
        b.textContent=option.label+(option.card?'':' · غير متاح باللغة دي أو محتاج مراجعة');
        b.className='var-chip'+(card.stageSelected && option.card?.replyId===card.replyId?' on':'');
        b.style.cssText='white-space:normal;height:auto;text-align:start';
        b.onclick=event=>{
          event.stopPropagation();clearDraft();state.selected=index;
          Object.assign(card,option.card,{choices:card.choices,reason:card.reason,stageSelected:true,selVariant:null,_origM:undefined,_origF:undefined});
          renderCards();
        };
        buttons.append(b);
      }
      el.append(buttons);
    }
    /* شرائح نسخ التعويض: الافتراضي هو الرد الأصلي */
    const varList = (card.variants || []).filter((v) => v && v.label);
    if (varList.length) {
      if (card._origM === undefined) { card._origM = card.rawM; card._origF = card.rawF; }
      const row = document.createElement('div');
      row.className = 'var-row';
      const mk = (label, v) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'var-chip' + ((card.selVariant || null) === v ? ' on' : '');
        b.textContent = label;
        b.onclick = (event) => {
          event.stopPropagation();
          state.selected=index;
          rewriteKey='';
          card.selVariant = v;
          if (v) { card.rawM = v.m; card.rawF = v.f; }
          else { card.rawM = card._origM; card.rawF = card._origF; }
          renderCards();
        };
        row.appendChild(b);
      };
      mk('الأصلي', null);
      varList.forEach((v) => mk(v.label, v));
      el.appendChild(row);
    }

    const body = document.createElement('div');
    body.className = 'body' + (card.selVariant ? ' expanded' : '');
    body.setAttribute('dir', 'auto');
    body.textContent = composed.body || (card.choices?.length?'اختار الرسالة المناسبة من المصدر. المطابقة للحالة فقط.':'');

    const foot = document.createElement('div');
    foot.className = 'foot-line';
    const kind = document.createElement('span');
    kind.textContent = card.kindLabel || '';
    const method = document.createElement('span');
    method.textContent = (composed.changed ? 'إعادة صياغة من ' : 'من المكتبة · ') + (card.replyTitle || card.replyId || card.id);
    foot.appendChild(kind);
    foot.appendChild(method);
    if (card.enReview) {
      const rev = document.createElement('span');
      rev.className = 'rev';
      rev.textContent = 'يحتاج مراجعة';
      rev.title = 'النسخة الإنجليزية من الرد ده متعلمة إنها محتاجة مراجعة بشرية';
      foot.appendChild(rev);
    }
    /* في البحث اليدوي بس: نوسم المسودات والردود اللي مالهاش إنجليزي — وسم نص، مش قفل */
    if (card.review) {
      const draft = document.createElement('span');
      draft.className = 'rev';
      draft.textContent = 'مسودة';
      draft.title = 'النص ده متعلّم كمسودة في المكتبة';
      foot.appendChild(draft);
    }
    if (state.manual && card.hasEnglish === false) {
      const noEn = document.createElement('span');
      noEn.className = 'rev';
      noEn.textContent = 'بلا إنجليزية';
      noEn.title = 'مفيش نسخة إنجليزية للرد ده في المكتبة';
      foot.appendChild(noEn);
    }

    el.appendChild(head);
    el.appendChild(body);
    el.appendChild(foot);
    if (composed.changed) {
      const original = document.createElement('div');
      original.className = 'compare';
      original.dir = 'auto';
      original.textContent = 'الأصل · ' + (card.replyId || card.id) + '\n' + composed.original;
      el.appendChild(original);
    }

    if (card.prov === 'draft') {
      const provenance=document.createElement('div');provenance.className='reason';
      provenance.textContent='صياغة إضافية · ليست نص المصدر';
      el.appendChild(provenance);
    }
    if (card.reason) {
      const reason = document.createElement('div');
      reason.className = 'reason';
      reason.textContent = card.reason;
      el.appendChild(reason);
    }
    if (composed.missing.length) {
      const missing = document.createElement('div');
      missing.className = 'missing';
      missing.textContent = 'حقول اختيارية ستظهر بين قوسين: ' + composed.missing.join('، ');
      el.appendChild(missing);
    }

    el.onclick = () => {
      state.selected = index;
      if (!state.manual) window.app.select(index);
      renderCards();
    };
    wrap.appendChild(el);
  });
  const active = list[state.selected];
  const preview = active && compose(active);
  drawFields(preview);
  $('copy').disabled = !active || active.review || (active.enReview && (state.manual ? state.manualLang : state.language)==='en') || !preview.body.trim() || (!state.manual && state.canCopy === false);
  const reBtn = $('rephrase');
  reBtn.disabled = !preview || preview.original === preview.alternate || !!active.review;
  reBtn.textContent = preview?.changed ? 'رجوع للأصل' : 'إعادة صياغة';
  reBtn.title = reBtn.disabled ? 'مفيش بديل لغوي آمن للنص ده' : 'تغيير التحية أو الشكر محليًا مع عرض الأصل';
}

function renderUpdate() {
  const bar = $('update-bar');
  const info = state.update || {};
  const show = Boolean(info.available) || info.status === 'error';
  bar.classList.toggle('hidden', !show);
  if (!show) return;
  bar.classList.toggle('error', info.status === 'error');
  const btn = $('update-btn');
  if (info.status === 'downloading') {
    $('update-text').textContent = 'جارٍ تنزيل التحديث…';
    btn.classList.add('hidden');
  } else if (info.status === 'ready') {
    // التثبيت بيحصل لوحده لما البرنامج يقفل — من غير ما المستخدم ينزّل أو يعمل حاجة
    $('update-text').textContent = 'التحديث اتنزّل' + (info.version ? ' (' + info.version + ')' : '') + ' وهيتثبّت لوحده أول ما تقفل البرنامج. لو مستعجل: «تثبيت الآن».';
    btn.classList.remove('hidden');
    btn.textContent = 'تثبيت الآن';
    $('update-log').classList.add('hidden');
    $('update-page').classList.toggle('hidden', Number(info.failures || 0) < 2);
  } else if (info.status === 'installing') {
    $('update-text').textContent = 'جارٍ تثبيت التحديث…';
    btn.classList.add('hidden');
  } else if (info.status === 'error') {
    $('update-text').textContent = (info.error || 'تعذّر إكمال التحديث') + (info.logPath ? ' — ملف السجل: ' + info.logPath : '');
    btn.classList.remove('hidden');
    btn.textContent = 'إعادة المحاولة';
    $('update-log').classList.toggle('hidden', !info.logPath);
    $('update-page').classList.toggle('hidden', Number(info.failures || 0) < 2);
  } else {
    $('update-text').textContent = 'فيه تحديث جديد — ' + (info.version || '') + ' · بينزّل في الخلفية';
    btn.classList.remove('hidden');
    btn.textContent = 'تحديث';
    $('update-log').classList.add('hidden');
    $('update-page').classList.toggle('hidden', Number(info.failures || 0) < 2);
  }
}

/* عدد الرسائل بالعربي: 1 رسالة، 2 رسالتين، 3-10 رسائل، 11+ رسالة. */
function turnsLabel(n) {
  if (n === 1) return 'رسالة واحدة';
  if (n === 2) return 'رسالتين';
  if (n >= 3 && n <= 10) return n + ' رسائل';
  return n + ' رسالة';
}

function renderSituation() {
  const box = $('situation');
  const scenario = state.scenario || null;
  const english = state.language === 'en';
  const label = scenario ? scenario.label : '';
  const stage = scenario ? scenario.stage : '';
  const next = '';
  const show = Boolean(stage || label || next);
  box.classList.toggle('hidden', !show);
  if (!show) return;
  $('sit-tag').textContent = label || 'الموقف';
  const turns = Number(scenario && scenario.turns) || 0;
  $('sit-turns').textContent = turns ? (turnsLabel(turns) + ' في المحادثة') : '';
  $('sit-stage').textContent = stage || '';
  $('sit-next-label').textContent = '';
  box.setAttribute('dir', 'rtl');
  $('sit-next').textContent = next || '';
}

function renderGenderNote() {
  const note = $('gender-note');
  const text = state.genderReason ? 'الجنس: مستنتج من نص الصفحة' : (state.gender ? '' : 'الجنس غير واضح من الصفحة');
  note.textContent = text;
  note.classList.toggle('hidden', !text);
}

function renderNameChoices() {
  const box = $('name-choices');
  const choices = (state.nameChoices || []).filter((c) => c.text && c.text !== state.name);
  box.classList.toggle('hidden', !choices.length || !box.dataset.open);
  box.innerHTML = '';
  for (const c of choices) {
    const b = document.createElement('button');
    b.textContent = c.text;
    b.onclick = () => {
      state.name = c.text;
      edited = true;
      $('name').value = c.text;
      box.dataset.open = '';
      box.classList.add('hidden');
      window.app.setName(c.text);
      renderCards();
    };
    box.appendChild(b);
  }
  $('name-more').classList.toggle('hidden', !choices.length);
}

function render(next) {
  if (next && !state.manual && (next.screenRevision !== state.screenRevision || next.customerText !== state.customerText || next.stopped)) clearDraft();
  if(next?.audience && next.audience !== state.audience) {
    clearDraft(); manualSequence++; state.manualCards=[];
    state.manualNote='ابحث تاني للمستلم الجديد';
  }
  if(next?.languageChoice) $('reply-language').value=next.languageChoice;
  const previousName = state.name;
  if(next && state.manual) next={...next,selected:state.selected};
  state = Object.assign(state, next || {});
  if (edited && next && next.name !== undefined && next.name === previousName) state.name = $('name').value;

  if (state.view === 'gate') setView('gate');
  else if (state.setup) setView('setup');
  else setView('panel');
  if (state.view === 'gate') {
    const field = $('password');
    if (field && document.activeElement !== field) field.focus();
    return;
  }

  /* البحث اليدوي: شاشة جوّه البانل، مابتمسّش قراءة الشاشة ولا حالة البرنامج */
  const manualOn = Boolean(state.manual);
  $('panel').classList.toggle('manual-mode', manualOn);
  $('manual').classList.toggle('hidden', !manualOn);
  $('manual-toggle').classList.toggle('on', manualOn);
  if (manualOn) {
    $('manual-lang').textContent = state.manualLang === 'en' ? 'English' : 'عربي';
    $('manual-note').textContent = state.manualNote || '';
  }

  const pinned = state.pinned !== false;
  $('pin').classList.toggle('on', pinned);
  $('pin').textContent = pinned ? 'مثبت' : 'تثبيت';

  for (const btn of document.querySelectorAll('.seg-btn')) {
    btn.classList.toggle('on', btn.dataset.audience === state.audience);
  }
  for (const btn of document.querySelectorAll('.gender')) {
    btn.classList.toggle('on', btn.dataset.gender === state.gender);
  }

  const statusText = $('status-text');
  if (statusText) {
    let label = state.customerText ? 'تمت القراءة' : 'في انتظار رسالة';
    if (state.stopped) label = 'متوقف';
    else if (state.reading) label = 'بيقرأ الصورة…';
    else if (state.setup) label = 'مستني المتصفح';
    else if (state.libraryStatus && state.libraryStatus.state === 'empty') label = 'المكتبة مش محمّلة';
    statusText.textContent = label;
    statusText.className = 'status-text' + (state.stopped ? ' off' : (state.reading ? ' busy' : ''));
  }

  const stopBtn = $('stop');
  if (stopBtn) {
    stopBtn.textContent = state.stopped ? 'تشغيل' : 'إيقاف';
    stopBtn.classList.toggle('on', Boolean(state.stopped));
  }

  const nameField = $('name');
  if (document.activeElement !== nameField) nameField.value = state.name || '';

  const agentField = $('agent-name');
  if (agentField && document.activeElement !== agentField) agentField.value = state.agentName || '';

  const picker=$('window-choice');
  const candidates=state.windowChoices||[];
  const signature=JSON.stringify(candidates);
  if(picker.dataset.signature!==signature){picker.dataset.signature=signature;picker.replaceChildren(new Option('اختيار تلقائي',''),...candidates.map((x,i)=>new Option((x.title||'Beehive')+' · '+(i+1),x.id)));}
  picker.value=state.selectedWindow||'';
  if(candidates.length>1&&!state.selectedWindow&&!settingsAutoShown){settingsAutoShown=true;$('settings').classList.remove('hidden');syncTabs();}
  const notice = $('notice');
  $("crop-preset").value=state.cropPreset||"standard";
  const showNotice = Boolean(state.message) && !state.needsSide;
  notice.classList.toggle('hidden', !showNotice);
  if (showNotice) notice.textContent = state.message;

  const teach = $('teach');
  teach.classList.toggle('hidden', !state.needsSide);
  if (state.needsSide) {
    $('side-right').textContent = 'العميل على اليمين — ' + (state.lastRight || 'لا يوجد نص');
    $('side-left').textContent = 'العميل على اليسار — ' + (state.lastLeft || 'لا يوجد نص');
  }

  const wrap = $('customer-wrap');
  renderSituation();
  renderUpdate();

  const hasCustomer = Boolean(state.customerText);
  wrap.classList.toggle('hidden', !hasCustomer);
  if (hasCustomer) $('customer').textContent = state.customerText;

  // وقت الرسالة اللي بترد عليها: من الصورة لو ظاهر، وإلا بنقول إنه مش ظاهر
  const target = state.answerTarget || null;
  const timeEl = $('answer-time');
  if (timeEl) timeEl.textContent = target ? (target.time || 'الوقت غير ظاهر') : '';

  const warn = $('read-warning');
  if (warn) {
    const bits = ['قُرئ من الشاشة فقط'];
    if (state.truncatedTop) bits.push('فيه رسائل فوق مش ظاهرة');
    if (state.uncertainReply) bits.push('فيه رسالة من جهة الفريق غير مؤكدة كَرَدّ عام — راجع المحادثة قبل النسخ');
    if (state.issueLabel) bits.push('تصنيف ظاهر (استرشادي): '+state.issueLabel);
    if(state.detectedAudience && state.detectedAudience!==state.audience)bits.push('الطرف الظاهر مختلف عن الطرف المختار — تأكد من جهة الرد');
    if(state.aiNote)bits.push(state.aiNote);
    if(state.nameNote)bits.push(state.nameNote);
    if (state.botWarning && !state.uncertainReply) bits.push('مش متأكد من رسايل البوت — راجع الرد قبل النسخ');
    warn.textContent = bits.join(' · ');
    warn.classList.toggle('hidden', !hasCustomer && !state.botWarning);
    warn.classList.toggle('warn', Boolean(state.botWarning || state.truncatedTop || state.uncertainReply || state.aiNote || (state.detectedAudience&&state.detectedAudience!==state.audience)));
  }

  const botTeach = $('bot-teach');
  if (botTeach) botTeach.classList.toggle('hidden', !state.botWarning);

  const badge = $('source');
  if (state.source === 'image') { badge.textContent = 'من الصورة'; badge.className = 'badge image'; }
  else if (state.source === 'tree') { badge.textContent = 'من الواجهة'; badge.className = 'badge tree'; }
  else { badge.textContent = ''; badge.className = 'badge'; }

  const methodBadge = $('method');
  if (state.cards.length && state.cards[0].method === 'ai') { methodBadge.textContent = 'مقترح'; methodBadge.className = 'badge ai'; }
  else if (state.cards.length) { methodBadge.textContent = 'مطابقة'; methodBadge.className = 'badge'; }
  else { methodBadge.textContent = ''; methodBadge.className = 'badge'; }

  const lib = state.libraryStatus || {};
  $('library').textContent = (lib.message || '') + (lib.count ? ' · ' + lib.count + ' حالة' : '');
  const sc = state.shortcuts || {};
  const shortcutsNote = (sc.read === false || sc.copy === false || sc.summon === false)
    ? ' · الاختصارات: ' + (sc.read === false ? 'Ctrl+Alt+R ' : '') + (sc.copy === false ? 'Ctrl+Alt+C ' : '') + (sc.summon === false ? 'Ctrl+Alt+Space ' : '') + 'مش متاحة'
    : '';
  $('details').textContent = (state.detail || '') + shortcutsNote;
  // النقطة: خضرا لما شغال، حمرا لما واقف أو مفيش عميل
  $('dot').className = 'dot ' + (state.stopped ? 'dead' : ((state.reading || hasCustomer) ? 'live' : 'dead'));

  renderGenderNote();
  renderNameChoices();
  renderCards();
  syncTabs();
}

$('window-choice').onchange=()=>window.app.chooseWindow($('window-choice').value);
window.app.onState(render);

$('login').onclick = async () => {
  const value = $('password').value;
  $('gate-error').textContent = '';
  $('login').disabled = true;
  const res = await window.app.login(value);
  $('login').disabled = false;
  if (!res || res.ok !== true) {
    $('gate-error').textContent = (res && res.error) || 'كلمة السر غير صحيحة.';
    return;
  }
  $('password').value = '';
};
$('min').onclick = () => { window.app.minimize(); };
$('update-log').onclick = () => { window.app.openLog(); };
$('update-page').onclick = () => { window.app.openRelease(); };

$('update-btn').onclick = async () => {
  const btn = $('update-btn');
  btn.disabled = true;
  const res = await window.app.applyUpdate();
  btn.disabled = false;
  if (res && res.ok !== true) {
    $('update-text').textContent = (res && res.error) || 'تعذّر إكمال التحديث';
  }
};

$('password').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('login').click(); });

$('name').addEventListener('input', (e) => {
  state.name = e.target.value;
  edited = true;
  window.app.setName(e.target.value);
  renderCards();
});
$('name').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); $('copy').click(); }
});
let agentNameTimer = null;
$('agent-name').addEventListener('input', (e) => {
  state.agentName = e.target.value;
  renderCards();
  if (agentNameTimer) clearTimeout(agentNameTimer);
  agentNameTimer = setTimeout(() => { window.app.setAgentName(state.agentName); }, 400);
});

$('name-more').onclick = () => {
  const box = $('name-choices');
  box.dataset.open = box.dataset.open ? '' : '1';
  renderNameChoices();
};

for (const btn of document.querySelectorAll('.gender')) {
  btn.onclick = () => {
    const value = btn.dataset.gender;
    state.gender = state.gender === value ? '' : value;
    edited = true;
    window.app.setGender(state.gender);
    renderGenderNote();
    renderCards();
  };
}

for (const btn of document.querySelectorAll('.seg-btn')) {
  btn.onclick = () => window.app.setAudience(btn.dataset.audience);
}

/* الاختصار Ctrl+Alt+C بينده الدالة دي من البرنامج نفسه */
window.__copySelected = () => $('copy').click();


$('setup-check').onclick = async () => {
  const btn = $('setup-check');
  btn.disabled = true;
  const res = await window.app.checkBrowser();
  btn.disabled = false;
  $('setup-error').textContent = res && res.ok ? '' : 'لسه ملقيتش نافذة كروم فيها بيهايف.';
};

$('bot-save').onclick = async () => {
  const value = String($('bot-label').value || '').trim();
  if (!value) return;
  await window.app.setBotLabel(value);
  $('bot-label').value = '';
};

$('stop').onclick = () => window.app.stop();

$('side-right').onclick = () => window.app.setSide('right');
$('side-left').onclick = () => window.app.setSide('left');
$('reside').onclick = () => window.app.setSide('');

$('rephrase').onclick = () => {
  const card = visibleCards()[state.selected];
  if (!card) return;
  const preview = compose(card);
  rewriteKey = preview.changed ? '' : preview.key;
  renderCards();
};

$('copy').onclick = async () => {
  const card = visibleCards()[state.selected];
  if (!card) return;
  const composed = compose(card);
  if ($('copy').disabled || !composed.body.trim()) return;
  await window.app.copy(composed.body);
  const btn = $('copy');
  const original = btn.textContent;
  btn.textContent = 'تم النسخ';
  setTimeout(() => { btn.textContent = original; }, 1200);
};

$('pin').onclick = async () => {
  const next = !(state.pinned !== false);
  await window.app.pin(next);
  state.pinned = next;
  $('pin').classList.toggle('on', next);
  $('pin').textContent = next ? 'مثبت' : 'تثبيت';
};

$('details-toggle').onclick = () => $('details').classList.toggle('hidden');
if ($('diag-btn')) $('diag-btn').onclick = async () => {
  const box = $('details');
  box.classList.remove('hidden');
  box.textContent = 'بجرّب الطرق التلاتة…';
  try {
    const res = await window.app.diagnose();
    box.textContent = (res && res.lines ? res.lines : ['مفيش نتيجة']).join('\n');
  } catch (e) {
    box.textContent = 'التشخيص فشل: ' + String((e && e.message) || e);
  }
};
$('quit').onclick = () => window.app.quit();

document.addEventListener('keydown', (e) => {
  if (state.view === 'gate') return;
  const tag = (e.target && e.target.tagName) || '';
  const typing = tag === 'INPUT' || tag === 'TEXTAREA';
  if (e.key === 'Enter' && !typing) { e.preventDefault(); $('copy').click(); return; }
  if (typing) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const list = visibleCards();
    if (!list.length) return;
    e.preventDefault();
    const delta = e.key === 'ArrowDown' ? 1 : -1;
    const next = (state.selected + delta + list.length) % list.length;
    state.selected = next;
    if (!state.manual) window.app.select(next);
    renderCards();
  }
});

/*
  البحث اليدوي في المكتبة (الفكرة اللي جات من Desk.html): نص ملزوق بدل الشاشة،
  تصفّح، وتبديل لغة. مفيش أي قواعد أو قفل على المستخدم — وسم نص بس.
*/
let manualTimer = null;
let manualSequence=0;
function runManualSearch() {
  const request = ++manualSequence;
  const query = String($('manual-q').value || '').trim();
  state.manualQuery = query;
  if (!query) {
    state.manualCards = [];
    state.manualNote = 'الصق رسالة العميل، أو دوس «تصفّح المكتبة».';
    renderCards();
    render();
    return;
  }
  state.manualBusy = true;
  state.manualNote = 'بيدوّر…';
  window.app.manualSearch({ text: query, audience: state.audience, language: state.manualLang, gender: state.gender })
    .then((res) => {
      if(request!==manualSequence)return;
      state.manualBusy = false;
      if (!res || res.ok !== true) { state.manualNote = 'تعذّر البحث'; render(); return; }
      state.manualCards = res.cards || [];
      state.selected = 0;
      if (!state.manualCards.length) {
        state.manualNote = res.englishMissing
          ? ('مفيش نسخة إنجليزية بين ' + res.englishMissing + ' رد. جرّب عربي أو تصفّح المكتبة.')
          : 'مفيش مطابقة واضحة. جرّب كلمات تانية أو تصفّح المكتبة.';
      } else {
        state.manualNote = 'نتايج من المكتبة: ' + state.manualCards.length;
      }
      renderCards();
      render();
    })
    .catch(() => { state.manualBusy = false; state.manualNote = 'تعذّر البحث'; render(); });
}

function runManualBrowse() {
  const request=++manualSequence;
  state.manualBusy = true;
  state.manualNote = 'بيفتح المكتبة…';
  window.app.manualBrowse({ audience: state.audience, language: state.manualLang, gender: state.gender })
    .then((res) => {
      if(request!==manualSequence)return;
      state.manualBusy = false;
      if (!res || res.ok !== true) { state.manualNote = 'تعذّر فتح المكتبة'; render(); return; }
      state.manualCards = res.cards || [];
      state.selected = 0;
      state.manualNote = state.manualCards.length
        ? ('المكتبة: ' + state.manualCards.length + ' من ' + res.total)
        : (res.englishMissing ? 'مفيش نسخة إنجليزية في المكتبة بالفلتر ده' : 'المكتبة فاضية');
      renderCards();
      render();
    })
    .catch(() => { state.manualBusy = false; state.manualNote = 'تعذّر فتح المكتبة'; render(); });
}

$('manual-toggle').onclick = () => {
  if (counterState.on) { counterState.on = false; counterRender(); if (state.manual) { syncTabs(); return; } }
  clearDraft(); state.manual = !state.manual;
  state.selected = 0;
  if (state.manual && !state.manualCards.length) {
    state.manualNote = 'الصق رسالة العميل، أو دوس «تصفّح المكتبة».';
  }
  renderCards();
  render();
  if (state.manual) $('manual-q').focus();
};

$('manual-close').onclick = () => { $('manual-toggle').click(); };

$('manual-q').addEventListener('input', () => {
  clearDraft(); manualSequence++; state.manualCards=[]; renderCards();
  clearTimeout(manualTimer);
  manualTimer = setTimeout(runManualSearch, 250);
});

$('manual-lang').onclick = () => {
  clearDraft(); manualSequence++; state.manualCards=[]; state.selected=0; renderCards();
  state.manualLang = state.manualLang === 'en' ? 'ar' : 'en';
  if (String($('manual-q').value || '').trim()) runManualSearch();
  else render();
};

$('manual-browse').onclick = () => runManualBrowse();

$('manual-clear').onclick = () => {
  clearDraft(); manualSequence++; $('manual-q').value = '';
  state.manualCards = [];
  state.manualQuery = '';
  state.selected = 0;
  state.manualNote = 'الصق رسالة العميل، أو دوس «تصفّح المكتبة».';
  renderCards();
  render();
  $('manual-q').focus();
};

$('reply-language').onchange=e=>window.app.replyLanguage(e.target.value);
window.app.boot();

const latinDigits = value => String(value).replace(/[\u0660-\u0669\u06f0-\u06f9]/g, d => String(d.charCodeAt(0) & 15));
// Keep source records, identifiers, credentials and raw exports intact.
function displayDigits(node) {
  if (node.nodeType === 3) {
    if (node.parentElement?.closest('script,style,textarea,[contenteditable=true]')) return;
    const value = latinDigits(node.data);
    if (node.data !== value) node.data = value;
  } else if (node.nodeType === 1) {
    for (const child of node.childNodes) displayDigits(child);
  }
}
if (typeof document !== 'undefined' && document.body) {
  displayDigits(document.body);
  new MutationObserver(records => {
    for (const r of records) {
      if (r.type === 'characterData') displayDigits(r.target);
      else for (const n of r.addedNodes) displayDigits(n);
    }
  }).observe(document.body,{subtree:true,childList:true,characterData:true});
  document.addEventListener('input', e => {
    const el = e.target;
    if (!el.matches('textarea,input[type=text],input[type=search],input:not([type])') || e.isComposing || el.autocomplete === 'username' || /pass|token|secret/i.test(el.id)) return;
    const next = latinDigits(el.value);
    if (next !== el.value) {
      const start = el.selectionStart, end = el.selectionEnd;
      el.value = next;
      if (start != null) el.setSelectionRange(start,end);
    }
  },true);
}

$("crop-preset").onchange=()=>window.app.cropPreset($("crop-preset").value);




/* ---------- عدّاد شكاوى الكابتن ---------- */
const counterState = { on: false, text: '', adjust: {}, rows: [] };
function counterRender() {
  $('counter').classList.toggle('hidden', !counterState.on);
  syncTabs();
  $('counter-toggle').classList.toggle('on', counterState.on);
  const box = $('counter-rows');
  box.replaceChildren(...counterState.rows.map(row => {
    const card = document.createElement('div');
    const now = row.steps.find(s => s.now);
    card.className = 'ccard' + (now && now.ban ? ' hot' : '') + (row.n ? '' : ' zero');
    const head = document.createElement('div'); head.className = 'chead';
    const name = document.createElement('b'); name.textContent = row.name;
    const num = document.createElement('span'); num.className = 'cnum';
    const minus = document.createElement('button'); minus.className = 'mini'; minus.textContent = '−';
    const plus = document.createElement('button'); plus.className = 'mini'; plus.textContent = '+';
    const n = document.createElement('b'); n.textContent = String(row.n);
    minus.onclick = () => { counterState.adjust[row.id] = (counterState.adjust[row.id] || 0) - 1; counterCount(); };
    plus.onclick = () => { counterState.adjust[row.id] = (counterState.adjust[row.id] || 0) + 1; counterCount(); };
    num.append(minus, n, plus); head.append(name, num); card.append(head);
    const steps = document.createElement('div'); steps.className = 'steps';
    for (const s of row.steps) {
      const st = document.createElement('span');
      st.className = 'step' + (s.now ? ' now' : '') + (s.ban ? ' ban' : '');
      st.textContent = (s.max == null ? s.min + '+' : (s.min === s.max ? s.min : s.min + '–' + s.max)) + ': ' + s.act;
      steps.append(st);
    }
    card.append(steps);
    if (now && row.caseTitle) {
      const go = document.createElement('button'); go.className = 'mini primary'; go.textContent = 'اعرض الرد: ' + row.caseTitle;
      go.onclick = () => {
        counterState.on = false; counterRender();
        const drv = document.querySelector('[data-audience="driver"]'); if (drv && !drv.classList.contains('on')) drv.click();
        if (!state.manual) $('manual-toggle').click();
        $('manual-q').value = row.caseTitle; $('manual-q').dispatchEvent(new Event('input'));
      };
      card.append(go);
    }
    const src = document.createElement('div'); src.className = 'muted small'; src.textContent = 'المصدر: ' + row.src;
    card.append(src);
    return card;
  }));
}
function counterCount() {
  window.app.countComplaints({ text: counterState.text, adjust: counterState.adjust })
    .then(res => { counterState.rows = (res && res.rows) || []; counterRender(); })
    .catch(() => {});
}
function counterWindows() {
  window.app.ratingsWindows().then(res => {
    const sel = $('counter-window'); const keep = sel.value;
    const first = sel.options[0];
    sel.replaceChildren(first, ...((res && res.windows) || []).map(w => { const o = document.createElement('option'); o.value = w.id; o.textContent = w.title; return o; }));
    if ([...sel.options].some(o => o.value === keep)) sel.value = keep;
  }).catch(() => {});
}
$('counter-toggle').onclick = () => {
  counterState.on = !counterState.on;
  if (counterState.on) { if (state.manual) { clearDraft(); state.manual = false; state.selected = 0; render(); } counterWindows(); counterCount(); }
  counterRender();
};
$('counter-close').onclick = () => { counterState.on = false; counterRender(); };
$('counter-refresh').onclick = counterWindows;
$('counter-text').addEventListener('input', () => { counterState.text = $('counter-text').value; counterState.adjust = {}; counterCount(); });
$('counter-read').onclick = () => {
  const id = $('counter-window').value;
  if (!id) { $('counter-note').textContent = 'اختار نافذة شاشة التقييمات الأول.'; return; }
  $('counter-note').textContent = 'بيقرا الشاشة…';
  window.app.readRatings({ id, adjust: {} }).then(res => {
    if (!res || !res.ok) { $('counter-note').textContent = (res && res.error) || 'القراءة ما نجحتش.'; return; }
    counterState.text = res.text; counterState.adjust = {}; $('counter-text').value = res.text;
    counterState.rows = res.rows || []; $('counter-note').textContent = 'اتقرت: ' + res.title; counterRender();
  }).catch(err => { $('counter-note').textContent = 'القراءة ما نجحتش: ' + (err && err.message || err); });
};


/* ---------- تابات الوضع والإعدادات (تصميم 3.1) ---------- */
let settingsAutoShown = false;
function syncTabs() {
  const manualOn = Boolean(state.manual), counterOn = Boolean(typeof counterState !== 'undefined' && counterState.on);
  $('tab-auto').classList.toggle('on', !manualOn && !counterOn);
  $('manual-toggle').classList.toggle('on', manualOn && !counterOn);
  $('counter-toggle').classList.toggle('on', counterOn);
  const panel = $('panel');
  panel.classList.toggle('counter-mode', counterOn);
  panel.classList.toggle('settings-open', !$('settings').classList.contains('hidden'));
  $('settings-toggle').classList.toggle('on', !$('settings').classList.contains('hidden'));
  const n = visibleCards().length;
  $('cards-label').textContent = manualOn ? (n ? 'نتايج البحث' : '') : (n ? (n === 1 ? 'الرد المقترح' : 'الردود المقترحة · ' + n) : '');
}
$('tab-auto').onclick = () => {
  if (counterState.on) { counterState.on = false; counterRender(); }
  if (state.manual) $('manual-toggle').click();
  syncTabs();
};
$('settings-toggle').onclick = () => { $('settings').classList.toggle('hidden'); syncTabs(); };
$('settings-close').onclick = () => { $('settings').classList.add('hidden'); syncTabs(); };
