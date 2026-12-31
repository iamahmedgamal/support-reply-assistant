import * as R from './rules.js';

const $ = s => document.querySelector(s);
const S = {
  lib: null, rev: '', idx: new Map(), prefs: { fav: [], recent: [] },
  view: 'hub-safety', q: '', aud: 'all', lang: 'ar', fem: false,
  sec: null, openFam: new Set(), arrange: false, adding: null, caseId: null, rIdx: 0, fields: {}, editing: false, counterText: '', counterAdj: {}, copyForce: false,
};
const KIND = { rider: 'عميل', captain: 'كابتن', notice: 'إشعار' };

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(String(k)));
  return el;
}
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2200); }

async function api(path, opts = {}) {
  const res = await fetch(path, { credentials: 'same-origin', headers: opts.body ? { 'content-type': 'application/json' } : {}, ...opts });
  if (res.status === 401 && path !== '/api/login') { showLogin(); throw new Error('unauthorized'); }
  const type = res.headers.get('content-type') || '';
  const data = type.includes('json') ? await res.json() : await res.text();
  if (!res.ok) { const e = new Error((data && data.error) || res.status); e.status = res.status; e.data = data; throw e; }
  return { data, res };
}

// ---------- boot ----------
function showLogin() { $('#app').hidden = true; $('#login').hidden = false; $('#pw').focus(); }
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const err = $('#loginErr'); err.hidden = true;
  try { await api('/api/login', { method: 'POST', body: JSON.stringify({ password: $('#pw').value }) }); $('#pw').value = ''; await load(); }
  catch (x) { err.textContent = x.status === 429 ? 'محاولات كتير. جرّب بعد ١٠ دقايق.' : 'كلمة السر غلط.'; err.hidden = false; }
});
$('#logout').addEventListener('click', async () => { await api('/api/logout', { method: 'POST' }).catch(() => {}); showLogin(); });

async function load(quiet) {
  const { data, res } = await api('/api/library.json');
  S.lib = data; S.rev = res.headers.get('x-bolt-library-revision') || '';
  S.idx = new Map(S.lib.cases.map(c => [c.id, R.indexCase(c)]));
  try { S.prefs = (await api('/api/prefs')).data; } catch { }
  S.prefs.fav ||= []; S.prefs.recent ||= [];
  $('#login').hidden = true; $('#app').hidden = false;
  if (quiet) return;
  const hash = decodeURIComponent(location.hash.slice(1));
  const hc = hash && S.lib.cases.find(c => c.id === hash); if (hc) { S.caseId = hc.id; S.view = hc.hub; S.sec = hc.section; }
  render();
}
api('/api/session').then(() => load()).catch(() => showLogin());

// ---------- controls ----------
function seg(id, key, map = v => v) {
  $(id).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    for (const x of $(id).children) x.classList.toggle('on', x === b);
    S[key] = map(b.dataset.v); render();
  });
}
seg('#genSeg', 'fem', v => v === 'f'); seg('#audSeg', 'aud');
$('#audSeg').addEventListener('click', () => { if (S.sec && !hubSections(S.view).some(x => x.id === S.sec)) { S.sec = null; render(); } });
$('#q').addEventListener('input', e => { S.q = e.target.value; renderList(); });
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { const first = $('#list .row'); if (first) first.click(); } });
document.addEventListener('keydown', e => {
  if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('#q').focus(); $('#q').select(); }
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !S.editing) { e.preventDefault(); copyReply(); }
});
window.addEventListener('hashchange', () => { const id = decodeURIComponent(location.hash.slice(1)); if (id && id !== S.caseId && S.lib?.cases.some(c => c.id === id)) { const hc = caseById(id); S.caseId = id; S.view = hc.hub; S.sec = hc.section; S.rIdx = 0; S.editing = false; render(); } });

async function savePrefs() { try { S.prefs = (await api('/api/prefs', { method: 'PUT', body: JSON.stringify(S.prefs) })).data; } catch { } }
function toggleFav(id) { const f = new Set(S.prefs.fav); f.has(id) ? f.delete(id) : f.add(id); S.prefs.fav = [...f]; savePrefs(); render(); }
function pushRecent(id) { S.prefs.recent = [id, ...S.prefs.recent.filter(x => x !== id)].slice(0, 40); savePrefs(); }

// ---------- data helpers ----------
const caseById = id => S.lib.cases.find(c => c.id === id);
const needsReview = c => c.review || c.replies.some(r => r.review);
const audOk = c => S.aud === 'all' || c.replies.some(r => r.kind === S.aud);
function visibleReplies(c) { const rs = c.replies.filter(r => S.aud === 'all' || r.kind === S.aud || r.kind === 'notice'); return rs.length ? rs : c.replies; }
function textOf(r) { const rd = r.ready || {}; return S.lang === 'en' ? (S.fem ? rd.en_f || rd.en : rd.en) || '' : (S.fem ? rd.f || rd.m : rd.m) || ''; }

function casesForView() {
  let list = S.lib.cases;
  if (S.q.trim()) {
    return list.filter(audOk).map(c => [R.score(S.idx.get(c.id), S.q), c]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 80).map(x => x[1]);
  }
  if (S.view === 'fav') list = S.prefs.fav.map(caseById).filter(Boolean);
  else if (S.view === 'recent') list = S.prefs.recent.map(caseById).filter(Boolean);
  else if (S.view === 'review') list = list.filter(needsReview);
  else list = list.filter(c => c.hub === S.view);
  return list.filter(audOk);
}


// ---------- structure: add / rename / reorder ----------
async function structure(op, okMsg) {
  try {
    const { data } = await api('/api/structure', { method: 'POST', body: JSON.stringify({ ...op, rev: S.rev }) });
    const keep = { view: S.view, sec: S.sec, caseId: S.caseId };
    await load(true); Object.assign(S, keep);
    if (okMsg) toast(okMsg); render(); return data.id;
  } catch (e) {
    if (e.status === 409) { toast('المكتبة اتغيرت من مكان تاني. بحمّل آخر نسخة…'); await load(); }
    else toast('ما اتحفظش: ' + e.message);
  }
}
function ask(label, value = '') { const v = prompt(label, value); return v && v.trim() ? v.trim() : null; }
// drag to reorder: children of `box` matching sel carry data-id; onDone(ids)
function sortable(box, sel, onDone) {
  let drag = null;
  for (const el of box.querySelectorAll(sel)) {
    el.draggable = true; el.classList.add('dragable');
    el.addEventListener('dragstart', e => { drag = el; el.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', el.dataset.id); e.stopPropagation(); });
    el.addEventListener('dragend', () => { el.classList.remove('dragging'); drag = null; });
    el.addEventListener('dragover', e => {
      if (!drag || drag === el || drag.parentNode !== el.parentNode) return; e.preventDefault(); e.stopPropagation();
      const r = el.getBoundingClientRect(); const grid = getComputedStyle(el.parentNode).display === 'grid';
      const after = grid ? e.clientX < r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
      el.parentNode.insertBefore(drag, after ? el.nextSibling : el);
    });
    el.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); onDone([...el.parentNode.querySelectorAll(':scope > ' + sel)].map(x => x.dataset.id)); });
  }
}
const sortedHubs = () => [...S.lib.hubs].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
function newTemplateForm(secId, famId) {
  const sc = S.lib.sections.find(x => x.id === secId);
  const safety = sc.hub === 'hub-safety';
  const box = $('#detail');
  const title = h('input', { placeholder: 'مثال: العميل بلّغ عن غرض مفقود — أول رد' });
  const kind = h('select', {}, h('option', { value: 'rider' }, 'للعميل'), h('option', { value: 'captain' }, 'للكابتن'));
  kind.value = S.aud === 'captain' ? 'captain' : 'rider';
  const dir = h('select', {}, h('option', { value: 'inbound' }, 'رد على رسالة منه (فيه شكرًا لتواصلك)'), h('option', { value: 'outbound' }, 'إحنا اللي بنبدأ التواصل'));
  const body = h('textarea', { placeholder: 'اكتب نص الرد بالعربي بس (من غير التحية والختام، هيتضافوا لوحدهم). استخدم {{تاريخ الرحلة}} مثلًا للحقول.', dir: 'rtl' });
  const st = h('div', {});
  const go2 = h('button', { class: 'btn primary', onclick: async () => {
    if (!title.value.trim() || !body.value.trim()) { st.replaceChildren(h('div', { class: 'notice bad' }, 'اكتب العنوان والنص.')); return; }
    go2.disabled = true; st.replaceChildren(h('div', { class: 'notice' }, 'بيجهّز المؤنث والإنجليزي…'));
    const o = { captain: kind.value === 'captain', safety, inbound: dir.value === 'inbound' };
    const ar = R.arFix(body.value.trim());
    let fb = ar, en = '';
    try { const { data } = await api('/api/translate', { method: 'POST', body: JSON.stringify({ ar, kind: kind.value }) }); fb = data.f || ar; en = data.en || ''; } catch { toast('الترجمة ما اشتغلتش، اتحفظ العربي بس'); }
    const ready = { m: R.arFrame(ar, { ...o, female: false }), f: R.arFix(R.arFrame(fb, { ...o, female: true })) };
    ready.en = en ? R.teamEn(R.enFrame(en, o)) : ''; ready.en_f = ready.en; if (en) R.alignPlaceholders(ready);
    const id = await structure({ op: 'addCase', section: secId, family: famId || null, title: title.value.trim(), kind: kind.value, direction: dir.value, ready }, 'اتضاف التمبلت ✓');
    if (id) { S.adding = null; S.caseId = id; S.rIdx = 0; render(); }
    go2.disabled = false;
  } }, 'إضافة');
  box.replaceChildren(h('h2', { class: 'd-title' }, 'تمبلت جديد في: ' + secName(sc)),
    h('div', { class: 'form' }, h('label', {}, 'العنوان'), title, h('label', {}, 'لمين'), kind, h('label', {}, 'نوع الرسالة'), dir, h('label', {}, 'النص'), body),
    st, h('div', { class: 'actions' }, go2, h('button', { class: 'btn ghost', onclick: () => { S.adding = null; renderDetail(); } }, 'إلغاء')));
  title.focus();
}

// ---------- render ----------
function render() { renderNav(); if (S.view === 'counter') renderCounter(); else if (S.view === 'backups') renderBackups(); else { renderList(); renderDetail(); } }

const secName = s => (s.name || s.id).replace(/^قسم /, '').replace('الاسعار', 'الأسعار');
function hubSections(hub) { return S.lib.sections.filter(s => s.hub === hub && (S.lib.cases.some(c => c.section === s.id && audOk(c)) || (S.arrange || /^sec-u/.test(s.id)) && !S.lib.cases.some(c => c.section === s.id))).sort((a, b) => a.order - b.order); }
function go(view, sec = null) { S.adding = null; S.view = view; S.sec = sec; S.q = ''; $('#q').value = ''; S.editing = false; const ss = hubSections(view); if (!sec && ss.length === 1) S.sec = ss[0].id; render(); $('#list').scrollTop = 0; }
function renderNav() {
  const n = id => S.lib.cases.filter(c => c.hub === id && audOk(c)).length;
  const item = (id, label, count) => h('button', { class: 'nav-item' + (S.view === id && !S.q && !S.sec ? ' on' : S.view === id && !S.q ? ' open' : ''), onclick: () => go(id) }, h('span', {}, label), count != null ? h('span', { class: 'n' }, count) : null);
  const sub = (hub, sc) => h('button', { class: 'nav-item sub' + (S.view === hub && S.sec === sc.id && !S.q ? ' on' : ''), onclick: () => go(hub, sc.id) }, h('span', {}, secName(sc)), h('span', { class: 'n' }, S.lib.cases.filter(c => c.section === sc.id && audOk(c)).length));
  const hubs = sortedHubs();
  const hubBox = h('div', { class: 'hubs' }, hubs.map(x => {
    const ss = hubSections(x.id); const b = item(x.id, x.name, n(x.id));
    const subs = S.view === x.id && (ss.length > 1 || S.arrange) ? h('div', { class: 'subs' }, ss.map(sc => { const e = sub(x.id, sc); e.dataset.id = sc.id; return e; })) : null;
    const g = h('div', { class: 'hub-g', 'data-id': x.id }, b, subs);
    if (subs && S.arrange) sortable(subs, '.nav-item.sub', ids => structure({ op: 'orderSections', hub: x.id, ids }, 'اتحفظ الترتيب'));
    return g;
  }));
  if (S.arrange) sortable(hubBox, '.hub-g', ids => structure({ op: 'orderHubs', ids }, 'اتحفظ الترتيب'));
  $('#navMain').replaceChildren(
    item('fav', '★ المفضلة', S.prefs.fav.length), item('recent', 'آخر ما استخدمته', S.prefs.recent.length),
    h('div', { class: 'nav-title row2' }, h('span', {}, 'الأقسام'), h('button', { class: 'mini' + (S.arrange ? ' on' : ''), title: 'رتّب وعدّل الأقسام والتمبلتس', onclick: () => { S.arrange = !S.arrange; render(); } }, S.arrange ? 'خلصت ✓' : '✎ رتّب')),
    hubBox,
    S.arrange ? h('button', { class: 'nav-item add', onclick: async () => { const nm = ask('اسم القسم الجديد (هيظهر في الجنب):'); if (nm) { const id = await structure({ op: 'addHub', name: nm }, 'اتضاف القسم ✓'); if (id) go(id); } } }, '+ قسم جديد') : '',
  );
  $('#navTools').replaceChildren(
    h('div', { class: 'nav-title' }, 'أدوات'),
    item('review', 'محتاج مراجعة', S.lib.cases.filter(needsReview).length),
    item('counter', 'عدّاد شكاوى الكابتن'),
    item('backups', 'النسخ الاحتياطية'),
  );
  $('#libInfo').textContent = `${S.lib.counts.cases} حالة · ${S.lib.counts.replies} رد · آخر تحديث ${new Date(S.lib.generated_at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}`;
}

function caseTags(c) {
  const kinds = [...new Set(c.replies.map(r => r.kind))];
  const tags = kinds.map(k => h('span', { class: 'tag ' + k }, KIND[k] || k));
  if (c.replies.length > 1) tags.push(h('span', { class: 'tag' }, c.replies.length + ' ردود'));
  if (/حظر|إيقاف/.test(c.title)) tags.push(h('span', { class: 'tag ban' }, 'حظر'));
  if (needsReview(c)) tags.push(h('span', { class: 'tag review' }, 'مراجعة'));
  if (S.prefs.fav.includes(c.id)) tags.push(h('span', { class: 'tag star' }, '★'));
  return tags;
}

const isHub = v => S.lib.hubs.some(x => x.id === v);
const rowOf = c => h('button', { class: 'row' + (c.id === S.caseId ? ' on' : ''), 'data-id': c.id, onclick: () => openCase(c.id) }, h('span', { class: 't' }, c.title), h('span', { class: 'm' }, caseTags(c)));
function crumb() {
  const hub = S.lib.hubs.find(x => x.id === S.view), sc = S.lib.sections.find(x => x.id === S.sec);
  const multi = hubSections(S.view).length > 1;
  return h('div', { class: 'crumb' },
    h('button', { class: 'lnk', onclick: () => go(S.view) , disabled: !multi || !sc }, hub.name),
    sc && multi ? [h('span', { class: 'sep' }, '‹'), h('b', {}, secName(sc))] : null);
}
function renderCats(box) {
  const tiles = hubSections(S.view).map(sc => {
    const cs = S.lib.cases.filter(c => c.section === sc.id && audOk(c));
    const fams = [...new Set(cs.map(c => c.family_title || c.title))];
    return h('button', { class: 'cat', 'data-id': sc.id, onclick: () => !S.arrange && go(S.view, sc.id) },
      h('span', { class: 'cat-h' }, h('b', {}, secName(sc)), h('span', { class: 'n' }, cs.length)),
      h('span', { class: 'cat-f' }, fams.slice(0, 5).join(' · ') + (fams.length > 5 ? ` · +${fams.length - 5}` : '')));
  });
  const hub = S.lib.hubs.find(x => x.id === S.view);
  const grid = h('div', { class: 'cats' }, tiles,
    h('button', { class: 'cat add', onclick: async () => { const nm = ask('اسم الفئة الجديدة جوه «' + hub.name + '»:'); if (nm) { const id = await structure({ op: 'addSection', hub: S.view, name: nm }, 'اتضافت الفئة ✓'); if (id) go(S.view, id); } } }, h('b', {}, '+ فئة جديدة'), h('span', { class: 'cat-f' }, 'زي «الدفع» أو «حساب العميل»')));
  if (S.arrange) sortable(grid, '.cat[data-id]', ids => structure({ op: 'orderSections', hub: S.view, ids }, 'اتحفظ الترتيب'));
  const tools = S.arrange ? h('div', { class: 'tools' }, h('button', { class: 'btn small', onclick: () => { const nm = ask('اسم القسم:', hub.name); if (nm) structure({ op: 'rename', kind: 'hub', id: hub.id, name: nm }, 'اتغير الاسم'); } }, 'غيّر اسم القسم'), h('span', { class: 'hint' }, 'اسحب الفئات عشان ترتبها.')) : null;
  box.replaceChildren(crumb(), tools || '', grid);
}
function renderList() {
  const box = $('#list');
  if (!S.q.trim() && isHub(S.view) && !S.sec) return renderCats(box);
  let list = casesForView();
  if (!S.q.trim() && S.sec) list = list.filter(c => c.section === S.sec);
  if (!list.length && S.sec && !S.q.trim() && isHub(S.view)) { box.replaceChildren(crumb(), h('div', { class: 'tools' }, h('button', { class: 'btn small primary', onclick: () => { S.adding = { sec: S.sec }; renderDetail(); } }, '+ تمبلت جديد')), h('div', { class: 'empty' }, 'الفئة دي فاضية. اضغط «+ تمبلت جديد» عشان تضيف أول تمبلت فيها.')); return; }
  if (!list.length) { box.replaceChildren(h('div', { class: 'empty' }, S.q ? 'مفيش نتايج. جرّب كلمة تانية أو بالإنجليزي.' : isHub(S.view) ? 'القسم ده فاضي. اضغط «✎ رتّب» وبعدين «+ فئة جديدة».' : 'مفيش حاجة هنا لسه.')); return; }
  if (S.q.trim() || !S.sec) { box.replaceChildren(...list.map(rowOf)); return; }
  const sorted = [...list].sort((a, b) => (a.family_rank ?? 0) - (b.family_rank ?? 0) || (a.order ?? 0) - (b.order ?? 0));
  const fams = new Map();
  for (const c of sorted) { const k = c.family_id || c.id; if (!fams.has(k)) fams.set(k, { title: c.family_title || c.title, cases: [] }); fams.get(k).cases.push(c); }
  const sc = S.lib.sections.find(x => x.id === S.sec);
  const tools = h('div', { class: 'tools' },
    h('button', { class: 'btn small primary', onclick: () => { S.adding = { sec: S.sec }; renderDetail(); } }, '+ تمبلت جديد'),
    S.arrange ? h('button', { class: 'btn small', onclick: () => { const nm = ask('اسم الفئة:', secName(sc)); if (nm) structure({ op: 'rename', kind: 'section', id: sc.id, name: nm }, 'اتغير الاسم'); } }, 'غيّر اسم الفئة') : null,
    S.arrange ? h('span', { class: 'hint' }, 'اسحب أي تمبلت أو مجموعة لفوق أو لتحت.') : null);
  const out = [crumb(), tools];
  for (const [k, f] of fams) {
    if (f.cases.length === 1) { const r0 = rowOf(f.cases[0]); r0.dataset.id = k; r0.classList.add('top'); out.push(r0); continue; }
    const open = S.openFam.has(k) || f.cases.some(c => c.id === S.caseId);
    const inner = h('div', { class: 'fam-in' }, f.cases.map(rowOf));
    const d = h('details', { class: 'fam top', 'data-id': k, open: open || S.arrange }, h('summary', {}, h('span', {}, f.title), h('span', { class: 'n' }, f.cases.length),
      S.arrange ? h('button', { class: 'mini', title: 'غيّر اسم المجموعة', onclick: e => { e.preventDefault(); const nm = ask('اسم المجموعة:', f.title); if (nm) structure({ op: 'rename', kind: 'family', id: k, name: nm }, 'اتغير الاسم'); } }, '✎') : null), inner);
    d.addEventListener('toggle', () => d.open ? S.openFam.add(k) : S.openFam.delete(k));
    if (S.arrange) sortable(inner, '.row', ids => structure({ op: 'orderCases', ids }, 'اتحفظ الترتيب'));
    out.push(d);
  }
  const listBox = h('div', { class: 'fams' }, out.slice(2));
  if (S.arrange) sortable(listBox, '.top', ids => structure({ op: 'orderFamilies', section: S.sec, ids }, 'اتحفظ الترتيب'));
  box.replaceChildren(out[0], out[1], listBox);
}
function markRow() { for (const r of document.querySelectorAll('#list .row')) r.classList.toggle('on', r.querySelector('.t').textContent === caseById(S.caseId)?.title); }
function openCase(id) { S.adding = null; S.caseId = id; S.rIdx = 0; S.editing = false; S.copyForce = false; history.replaceState(null, '', '#' + encodeURIComponent(id)); markRow(); renderDetail(); if (window.innerWidth <= 1100) $('#detail').scrollIntoView({ behavior: 'smooth' }); }

const NAME_KEY = 'اسم العميل';
function fillText(t, final = false) {
  if (!(S.fields[NAME_KEY] || '').trim()) {
    const c = caseById(S.caseId), r = c && visibleReplies(c)[S.rIdx];
    t = t.replace(/^Dear \{\{اسم العميل\}\},/m, r?.kind === 'captain' ? 'Dear Partner,' : 'Dear Customer,');
    if (final) t = t.replace(/ ?\{\{اسم العميل\}\}/g, '');
  }
  return t.replace(/\{\{([^}]*)\}\}/g, (m, k) => { const v = (S.fields[k.trim()] || '').trim(); return v || m; });
}
function previewNode(t) {
  const pre = h('pre', { class: 'preview', dir: S.lang === 'en' ? 'ltr' : 'rtl' });
  const parts = fillText(t).split(/(\{\{[^}]*\}\})/);
  for (const p of parts) pre.append(/^\{\{.*\}\}$/.test(p) ? h('mark', {}, p) : document.createTextNode(p));
  return pre;
}
const today = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };

function renderDetail() {
  const box = $('#detail');
  const c = caseById(S.caseId);
  if (S.adding) return newTemplateForm(S.adding.sec, S.adding.fam);
  if (!c) { box.replaceChildren(h('div', { class: 'empty' }, 'اختار حالة من القائمة، أو اكتب الموقف في البحث.')); return; }
  const reps = visibleReplies(c);
  if (S.rIdx >= reps.length) S.rIdx = 0;
  const r = reps[S.rIdx];
  if (S.editing) return renderEditor(c, r);
  const sec = S.lib.sections.find(s => s.id === c.section);
  const t = textOf(r);
  const ph = R.placeholders(t);
  const lint = R.lintReply(c, r);
  const fav = S.prefs.fav.includes(c.id);

  const head = h('div', { class: 'd-head' },
    h('div', {}, h('h2', { class: 'd-title' }, c.title), h('div', { class: 'd-sub' }, [sec?.name, c.source === 'word' ? 'من ملف ردود السلامة' : c.source === 'mirror' ? 'نسخة للطرف التاني من رد موجود' : null].filter(Boolean).join(' · '))),
    h('button', { class: 'star-btn' + (fav ? ' on' : ''), title: fav ? 'شيل من المفضلة' : 'أضف للمفضلة', onclick: () => toggleFav(c.id) }, '★'));

  const tabs = reps.length > 1 ? h('div', { class: 'tabs' }, reps.map((x, i) => h('button', { class: 'tab' + (i === S.rIdx ? ' on' : ''), onclick: () => { S.rIdx = i; S.copyForce = false; renderDetail(); } }, (KIND[x.kind] || x.kind) + (x.stage ? ' · ' + x.stage.slice(0, 40) : '') + (x.review ? ' •' : '')))) : h('div', { class: 'tabs' }, h('span', { class: 'tag ' + r.kind }, KIND[r.kind] || r.kind), r.stage ? h('span', { class: 'tag' }, r.stage) : null);

  const langSeg = h('div', { class: 'seg', id: 'langSeg', role: 'group', 'aria-label': 'لغة الرد' }, [['ar', 'عربي'], ['en', 'English']].map(([v, label]) =>
    h('button', { class: S.lang === v ? 'on' : '', onclick: () => { S.lang = v; S.copyForce = false; render(); } }, label)));
  const fields = ph.length ? h('div', { class: 'fields' }, ph.map(k => {
    const inp = h('input', { value: S.fields[k] || '', class: S.fields[k] || k === 'اسم العميل' ? '' : 'missing', placeholder: k === 'اسم العميل' ? 'الاسم الأول' : k, oninput: e => { S.fields[k] = e.target.value; e.target.classList.toggle('missing', !e.target.value && k !== 'اسم العميل'); updatePreview(); } });
    const extra = /تاريخ/.test(k) ? h('button', { class: 'btn small', onclick: () => { S.fields[k] = today(); renderDetail(); } }, 'اليوم') : null;
    return h('div', { class: 'field' }, h('label', {}, k === 'اسم العميل' ? 'الاسم (اختياري)' : k), h('div', { class: 'in' }, inp, extra));
  })) : null;

  const actions = h('div', { class: 'actions' },
    h('button', { class: 'btn primary', onclick: copyReply, title: 'Ctrl+Enter' }, 'نسخ الرد'),
    h('button', { class: 'btn', onclick: () => { S.editing = true; renderDetail(); } }, 'تعديل'),
    h('button', { class: 'btn ghost', onclick: () => { S.fields = {}; renderDetail(); } }, 'تذكرة جديدة (امسح الحقول)'),
    h('details', { class: 'menu' }, h('summary', { class: 'btn ghost' }, 'المزيد ▾'), h('div', { class: 'menu-in' },
      h('button', { class: 'btn small', onclick: () => { const nm = ask('عنوان التمبلت:', c.title); if (nm) structure({ op: 'rename', kind: 'case', id: c.id, name: nm }, 'اتغير العنوان'); } }, 'غيّر العنوان'),
      h('button', { class: 'btn small', onclick: () => { S.adding = { sec: c.section, fam: c.family_id }; renderDetail(); } }, 'أضف تمبلت جنبه'),
      h('label', { class: 'mv' }, 'انقل لـ ', h('select', { onchange: e => e.target.value && structure({ op: 'moveCase', id: c.id, section: e.target.value }, 'اتنقل ✓').then(() => { S.view = c.hub; S.sec = e.target.value; render(); }) },
        h('option', { value: '' }, 'اختار فئة…'), sortedHubs().flatMap(hb => S.lib.sections.filter(x => x.hub === hb.id).sort((a, b) => a.order - b.order).map(x => h('option', { value: x.id, disabled: x.id === c.section }, hb.name + ' › ' + secName(x)))))))),
    r.review ? h('button', { class: 'btn', onclick: () => saveReply(c, r, { review: false }, 'تمت المراجعة') }, 'تمت المراجعة ✓') : null);

  const lintBox = lint.length ? h('div', { class: 'notice warn' }, h('b', {}, 'ملاحظات على الرد:'), h('ul', { class: 'lint' }, lint.map(x => h('li', {}, h('span', { class: 'k' }, x.k), x.msg)))) : null;
  const proc = c.procedure ? h('details', { class: 'more' }, h('summary', {}, 'الإجراء'), h('pre', { class: 'preview' }, typeof c.procedure === 'string' ? c.procedure : JSON.stringify(c.procedure, null, 2))) : null;

  box.replaceChildren(head, h('div', { class: 'd-bar' }, tabs, langSeg), fields || '', h('div', { id: 'pv' }, previewNode(t)), h('div', { id: 'copyMsg' }), actions, lintBox || '', proc || '',
    h('details', { class: 'more' }, h('summary', {}, 'تفاصيل'), h('div', {}, `رقم الحالة: ${c.id} · رقم الرد: ${r.id}` + (r.edited?.at ? ` · آخر تعديل ${new Date(r.edited.at).toLocaleDateString('ar-EG')}` : ''))));
  function updatePreview() { $('#pv').replaceChildren(previewNode(t)); }
}

async function copyReply() {
  const c = caseById(S.caseId); if (!c || S.editing) return;
  const r = visibleReplies(c)[S.rIdx];
  // Beehive بيعمل كل سطر فقرة، فالسطر الفاضي بيبان فراغ كبير: بننسخ من غير سطور فاضية.
  const out = fillText(textOf(r), true).replace(/\n[ \t]*(?=\n)/g, '');
  const left = [...new Set((out.match(/\{\{[^}]*\}\}/g) || []))];
  const msg = $('#copyMsg');
  if (left.length && !S.copyForce) {
    msg.replaceChildren(h('div', { class: 'notice bad' }, 'لسه في حقول فاضية: ' + left.join('، ') + ' ', h('button', { class: 'btn small', onclick: () => { S.copyForce = true; copyReply(); } }, 'انسخ برضه')));
    return;
  }
  S.copyForce = false;
  try { await navigator.clipboard.writeText(out); } catch { const ta = h('textarea', {}, out); document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  msg.replaceChildren(); toast('اتنسخ ✓'); pushRecent(c.id);
}

// ---------- editor ----------
function renderEditor(c, r) {
  const rd = { m: '', f: '', en: '', en_f: '', ...r.ready };
  const o0 = R.frameOpts(c, r);
  const st = { dir: r.direction || (o0.inbound ? 'inbound' : 'outbound'), review: !!r.review, stage: r.stage || '', auto: true };
  const box = $('#detail');
  const ta = (k, dir) => h('textarea', { id: 'ed_' + k, dir, oninput: lintNow }, rd[k] || '');
  const lintOut = h('div', {});
  const status = h('div', {});
  const draft = () => ({ ...r, direction: st.dir, ready: { m: $('#ed_m').value, f: $('#ed_f').value, en: $('#ed_en').value, en_f: $('#ed_en_f').value } });
  function lintNow() {
    const l = R.lintReply(c, draft());
    lintOut.replaceChildren(l.length ? h('div', { class: 'notice warn' }, h('ul', { class: 'lint' }, l.map(x => h('li', {}, h('span', { class: 'k' }, x.k), x.msg)))) : h('div', { class: 'notice ok' }, 'الرد سليم: الإطار والإملاء والحقول تمام.'));
  }
  function applyFrame() {
    const d = draft(), o = { ...R.frameOpts(c, d), inbound: st.dir === 'inbound' };
    for (const [k, female] of [['m', false], ['f', true]]) { const v = $('#ed_' + k).value; if (v.trim()) $('#ed_' + k).value = R.arFix(R.arFrame(R.arBody(v), { ...o, female })); }
    for (const k of ['en', 'en_f']) { const v = $('#ed_' + k).value; if (v.trim()) $('#ed_' + k).value = R.teamEn(R.enFrame(R.enBody(v), o)); }
    lintNow();
  }
  async function generate() {
    const m = $('#ed_m').value; if (!m.trim()) return;
    status.replaceChildren(h('div', { class: 'notice' }, 'بيولّد المؤنث والإنجليزي من العربي…'));
    try {
      const { data } = await api('/api/translate', { method: 'POST', body: JSON.stringify({ ar: R.arBody(m), kind: r.kind }) });
      const o = { ...R.frameOpts(c, draft()), inbound: st.dir === 'inbound' };
      $('#ed_m').value = R.arFix(R.arFrame(R.arBody(m), { ...o, female: false }));
      $('#ed_f').value = R.arFix(R.arFrame(data.f, { ...o, female: true }));
      const en = R.teamEn(R.enFrame(data.en, o));
      $('#ed_en').value = en; $('#ed_en_f').value = en;
      const tmp = { m: $('#ed_m').value, en, en_f: en }; R.alignPlaceholders(tmp); $('#ed_en').value = tmp.en; $('#ed_en_f').value = tmp.en_f;
      status.replaceChildren(h('div', { class: 'notice ok' }, 'اتولّد. راجع المؤنث والإنجليزي قبل الحفظ.'));
      lintNow(); return true;
    } catch (e) { status.replaceChildren(h('div', { class: 'notice bad' }, 'التوليد ما اشتغلش: ' + (e.data?.detail || e.message))); return false; }
  }
  async function save() {
    const changedAr = $('#ed_m').value !== (r.ready?.m || '');
    if (st.auto && changedAr && $('#ed_en').value === (r.ready?.en || '')) { const ok = await generate(); if (!ok) return; }
    await saveReply(c, r, { ready: draft().ready, direction: st.dir, review: st.review, stage: st.stage }, 'اتحفظ ✓');
  }
  box.replaceChildren(
    h('div', { class: 'd-head' }, h('div', {}, h('h2', { class: 'd-title' }, 'تعديل: ' + c.title), h('div', { class: 'd-sub' }, (KIND[r.kind] || r.kind) + ' · ' + r.id))),
    h('div', { class: 'editor' },
      h('div', { class: 'opts' },
        h('label', {}, 'نوع الرسالة ', h('select', { onchange: e => { st.dir = e.target.value; lintNow(); } }, h('option', { value: 'inbound', selected: st.dir === 'inbound' }, 'رد على رسالة جاية'), h('option', { value: 'outbound', selected: st.dir === 'outbound' }, 'إحنا اللي بنبدأ التواصل'))),
        h('label', {}, 'المرحلة ', h('input', { type: 'text', value: st.stage, oninput: e => st.stage = e.target.value })),
        h('label', {}, h('input', { type: 'checkbox', checked: st.review, onchange: e => st.review = e.target.checked }), ' محتاج مراجعة'),
        h('label', {}, h('input', { type: 'checkbox', checked: st.auto, onchange: e => st.auto = e.target.checked }), ' حدّث المؤنث والإنجليزي تلقائيًا لما العربي يتغير')),
      h('div', { class: 'pair' }, h('div', {}, h('label', {}, 'عربي (مذكر) — ده الأصل'), ta('m', 'rtl')), h('div', {}, h('label', {}, 'عربي (مؤنث)'), ta('f', 'rtl'))),
      h('div', { class: 'pair' }, h('div', {}, h('label', {}, 'English'), ta('en', 'ltr')), h('div', {}, h('label', {}, 'English (female)'), ta('en_f', 'ltr'))),
      status, lintOut,
      h('div', { class: 'actions' },
        h('button', { class: 'btn primary', onclick: save }, 'حفظ ونشر'),
        h('button', { class: 'btn', onclick: generate }, 'ولّد المؤنث والإنجليزي من العربي'),
        h('button', { class: 'btn', onclick: applyFrame }, 'ظبّط التحية والختام والإملاء'),
        h('button', { class: 'btn ghost', onclick: () => { S.editing = false; renderDetail(); } }, 'إلغاء'))));
  lintNow();
}

async function saveReply(c, r, patch, okMsg) {
  const body = { rev: S.rev, caseId: c.id, reply: { id: r.id, ...patch } };
  try {
    const { data } = await api('/api/reply', { method: 'PUT', body: JSON.stringify(body) });
    Object.assign(r, data.reply); S.rev = data.rev; S.lib.generated_at = data.at; S.lib.counts = data.counts;
    S.idx.set(c.id, R.indexCase(c)); S.editing = false; toast(okMsg); render();
  } catch (e) {
    if (e.status === 409) { toast('المكتبة اتغيرت من مكان تاني. بحمّل آخر نسخة…'); await load(); }
    else toast('الحفظ ما اشتغلش: ' + e.message);
  }
}

// ---------- complaint counter ----------
function renderCounter() {
  $('#list').replaceChildren(h('div', { class: 'counter' },
    h('h3', { class: 'm0' }, 'عدّاد شكاوى الكابتن'),
    h('p', { class: 'src m0' }, 'الصق هنا النص اللي في شاشة تقييمات الكابتن (كل شكوى في سطر). العدّاد بيعدّ كل نوع، وتقدر تزوّد أو تنقّص بالزراير لو القراءة غلطت.'),
    h('textarea', { id: 'ctext', placeholder: 'مثال:\nDifferent car\nسيارة مختلفة عن التطبيق\nThe driver asked for extra cash', oninput: e => { S.counterText = e.target.value; renderCounterResult(); } }, S.counterText),
    h('button', { class: 'btn ghost small', onclick: () => { S.counterText = ''; S.counterAdj = {}; renderCounter(); } }, 'امسح')));
  renderCounterResult();
}
function renderCounterResult() {
  const auto = R.countComplaints(S.counterText);
  const cards = R.COMPLAINTS.map(cp => {
    const n = Math.max(0, (auto[cp.id] || 0) + (S.counterAdj[cp.id] || 0));
    const now = R.stepFor(cp, n);
    const adj = d => () => { S.counterAdj[cp.id] = (S.counterAdj[cp.id] || 0) + d; renderCounterResult(); };
    return h('div', { class: 'ccard' + (now?.ban ? ' hot' : '') },
      h('h4', {}, cp.name, h('span', { class: 'cnum' }, h('button', { class: 'btn small', onclick: adj(-1) }, '−'), h('b', {}, n), h('button', { class: 'btn small', onclick: adj(1) }, '+'))),
      h('div', { class: 'steps' }, cp.steps.map(s => h('span', { class: 'step' + (s === now ? ' now' : '') + (s.ban ? ' ban' : '') }, (s.max == null ? s.min + '+' : s.min === s.max ? s.min : s.min + '–' + s.max) + ': ' + s.act))),
      now ? h('button', { class: 'btn small primary', onclick: () => { S.view = caseById(now.case)?.hub || S.view; S.sec = caseById(now.case)?.section || null; S.caseId = now.case; S.rIdx = now.stage || 0; S.editing = false; S.aud = 'all'; render(); } }, 'افتح الرد المناسب') : h('span', { class: 'src' }, 'مفيش شكاوى من النوع ده'),
      h('div', { class: 'src' }, 'المصدر: ' + cp.src));
  });
  $('#detail').replaceChildren(h('div', { class: 'counter' }, h('h3', { class: 'm0' }, 'النتيجة'), ...cards,
    h('p', { class: 'src' }, 'الحدود دي متاخدة بالنص من عناوين ملف ردود السلامة والمكتبة. لو نوع مش موجود هنا، يبقى مالوش حد مكتوب في المصادر.')));
}

// ---------- backups ----------
async function renderBackups() {
  $('#list').replaceChildren(h('div', { class: 'empty' }, 'بيحمّل النسخ…'));
  $('#detail').replaceChildren(h('div', { class: 'counter' }, h('h3', { class: 'm0' }, 'النسخ الاحتياطية'), h('p', { class: 'src' }, 'كل حفظ بيعمل نسخة من المكتبة قبله (آخر ٣٠ نسخة). الرجوع لنسخة بيعمل نسخة من الحالي الأول، فمفيش حاجة بتضيع.')));
  let idx = [];
  try { idx = (await api('/api/backups')).data; } catch { }
  const fixed = [{ key: 'backup:library:2026-12-30-pre-patch2', at: '2026-12-30T23:20:00Z', note: 'قبل التصحيح التاني (يدوي)' }, { key: 'backup:library:2026-12-30-pre-redesign', at: '2026-12-30T21:30:00Z', note: 'قبل إعادة التصميم (يدوي)' }];
  const all = [...idx.slice().reverse(), ...fixed];
  $('#list').replaceChildren(...all.map(b => {
    let armed = false;
    const btn = h('button', { class: 'btn small danger', onclick: async () => {
      if (!armed) { armed = true; btn.textContent = 'متأكد؟ اضغط تاني'; setTimeout(() => { armed = false; btn.textContent = 'رجّع النسخة دي'; }, 4000); return; }
      try { await api('/api/restore', { method: 'POST', body: JSON.stringify({ key: b.key }) }); toast('رجعت النسخة ✓'); await load(); } catch (e) { toast('ما رجعتش: ' + e.message); }
    } }, 'رجّع النسخة دي');
    return h('div', { class: 'row' }, h('span', { class: 't' }, new Date(b.at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })), h('span', { class: 'm' }, h('span', { class: 'tag' }, b.note || ''), btn));
  }));
}
