import { UI_BUNDLES } from "./ui-bundles.generated.js";
const ACTIVE_UI = UI_BUNDLES.candidate;
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/worker.js
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
var COOKIE = "tpl_sess";
var SESSION_DAYS = 7;
var MAX_STORE_BYTES = 8 * 1024 * 1024; // 750 KB in 19 Dec 2026 — 512 KB blocked every save
var enc = new TextEncoder();
var b64 = {
  enc(buf) {
    let s = "";
    const b = new Uint8Array(buf);
    for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s);
  },
  dec(str) {
    const s = atob(str);
    const b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
};
/* ٢١٠ ألف تكرار (توصية OWASP لـPBKDF2-SHA256). الهاش القديم بيتحقق بالعدد المتخزن جواه،
   وبيترقّى تلقائيًا لأول دخول ناجح — فمفيش حد بيتقفل برّه. */
const PBKDF2_ITERATIONS = 210000;
async function pbkdf2(password, saltB64, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: b64.dec(saltB64), iterations, hash: "SHA-256" },
    key,
    256
  );
  return b64.enc(bits);
}
__name(pbkdf2, "pbkdf2");
__name2(pbkdf2, "pbkdf2");
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64.enc(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
__name(hmac, "hmac");
__name2(hmac, "hmac");
function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}
__name(safeEqual, "safeEqual");
__name2(safeEqual, "safeEqual");
async function currentHash(env) {
  const stored = await env.STORE.get("auth:hash");
  return stored || env.AUTH_HASH || "";
}
__name(currentHash, "currentHash");
__name2(currentHash, "currentHash");
async function verifyPassword(env, password) {
  const spec = await currentHash(env);
  const parts = spec.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const [, iters, salt, hash] = parts;
  const got = await pbkdf2(password, salt, parseInt(iters, 10));
  return safeEqual(got, hash);
}
__name(verifyPassword, "verifyPassword");
__name2(verifyPassword, "verifyPassword");
/* ترقية الهاش القديم بعد دخول ناجح: نفس كلمة السر، تكرارات أعلى، ملح جديد. */
async function upgradeHash(env, password) {
  try {
    const spec = await currentHash(env);
    const parts = spec.split("$");
    if (parts.length !== 4 || parts[0] !== "pbkdf2") return;
    const iters = parseInt(parts[1], 10);
    if (!isFinite(iters) || iters >= PBKDF2_ITERATIONS) return;
    const salt = b64.enc(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
    await env.STORE.put("auth:hash", `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${hash}`);
  } catch (e) { /* الترقية مش شرط للدخول */ }
}
__name(upgradeHash, "upgradeHash");
__name2(upgradeHash, "upgradeHash");
async function makeSession(env, role = "owner") {
  const exp = Math.floor(Date.now() / 1e3) + SESSION_DAYS * 86400;
  const sig = await hmac(env.SESSION_SECRET, `${exp}.${role}`);
  return `${exp}.${role}.${sig}`;
}
__name(makeSession, "makeSession");
__name2(makeSession, "makeSession");
async function sessionRole(env, req) {
  const raw = cookieValue(req, COOKIE);
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length === 2) {
    const [exp2, sig2] = parts;
    if (!exp2 || !sig2 || Number(exp2) * 1e3 < Date.now()) return null;
    return safeEqual(sig2, await hmac(env.SESSION_SECRET, exp2)) ? "owner" : null;
  }
  if (parts.length !== 3) return null;
  const [exp, role, sig] = parts;
  if (!exp || !role || !sig) return null;
  if (role !== "owner" && role !== "editor") return null;
  if (Number(exp) * 1e3 < Date.now()) return null;
  return safeEqual(sig, await hmac(env.SESSION_SECRET, `${exp}.${role}`)) ? role : null;
}
__name(sessionRole, "sessionRole");
__name2(sessionRole, "sessionRole");
async function inviteToken(env, role, hours) {
  const exp = Math.floor(Date.now() / 1e3) + Math.round(hours * 3600);
  const sig = await hmac(env.SESSION_SECRET, `${exp}.${role}`);
  return `${exp}.${role}.${sig}`;
}
__name(inviteToken, "inviteToken");
__name2(inviteToken, "inviteToken");
async function readToken(env, token) {
  if (typeof token !== "string" || token.length > 300) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [exp, role, sig] = parts;
  if (role !== "owner" && role !== "editor") return null;
  if (Number(exp) * 1e3 < Date.now()) return null;
  return safeEqual(sig, await hmac(env.SESSION_SECRET, `${exp}.${role}`)) ? role : null;
}
__name(readToken, "readToken");
__name2(readToken, "readToken");
function cookieValue(req, name) {
  const h = req.headers.get("cookie") || "";
  for (const part of h.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}
__name(cookieValue, "cookieValue");
__name2(cookieValue, "cookieValue");
function sessionCookie(token) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`;
}
__name(sessionCookie, "sessionCookie");
__name2(sessionCookie, "sessionCookie");
var clearCookie = /* @__PURE__ */ __name2(() => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`, "clearCookie");
var attempts = /* @__PURE__ */ new Map();
/* حد المحاولات: ٥ محاولات فاشلة لكل IP في ١٠ دقايق (قرار ٢٢ ديسمبر).
   العدّاد في Durable Object عشان يبقى مشترك بين كل الـPoPs — ذاكرة الـIsolate لوحدها
   معناها إن كل PoP عنده عدّاده، فالمهاجم بياخد ٥ محاولات من كل مكان.
   لو الـbinding مش موجود (لسه ما اتعملش deploy)، بيرجع لذاكرة الـIsolate زي الأول. */
var RATE_LIMIT = 5;
var RATE_WINDOW_MS = 10 * 60 * 1e3;
async function rateCall(env, payload) {
  if (!env || !env.RATE_LIMITER) return null;
  try {
    const stub = env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName("login"));
    const res = await stub.fetch("https://rate/", { method: "POST", body: JSON.stringify(payload) });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) { return null; }
}
async function tooMany(ip, env) {
  const remote = await rateCall(env, { op: "check", key: ip, limit: RATE_LIMIT, windowMs: RATE_WINDOW_MS });
  if (remote) return !remote.allowed;
  const rec = attempts.get(ip);
  if (!rec) return false;
  if (Date.now() - rec.ts > RATE_WINDOW_MS) {
    attempts.delete(ip);
    return false;
  }
  return rec.n >= RATE_LIMIT;
}
__name(tooMany, "tooMany");
__name2(tooMany, "tooMany");
async function noteFailure(ip, env) {
  const remote = await rateCall(env, { op: "fail", key: ip, limit: RATE_LIMIT, windowMs: RATE_WINDOW_MS });
  if (remote) return;
  const rec = attempts.get(ip) || { n: 0, ts: Date.now() };
  rec.n += 1;
  rec.ts = Date.now();
  attempts.set(ip, rec);
}
__name(noteFailure, "noteFailure");
__name2(noteFailure, "noteFailure");
/* Durable Object: عدّاد واحد لكل IP، مشترك بين كل الـPoPs. */
var RateLimiter = class {
  constructor(state) { this.state = state; }
  async fetch(request) {
    let body = {};
    try { body = await request.json(); } catch (e) {}
    const key = String(body.key || "");
    const limit = Number(body.limit) || RATE_LIMIT;
    const windowMs = Number(body.windowMs) || RATE_WINDOW_MS;
    const now = Date.now();
    let rec = (await this.state.storage.get(key)) || { n: 0, ts: now };
    if (now - rec.ts > windowMs) rec = { n: 0, ts: now };
    if (body.op === "fail") {
      rec.n += 1;
      rec.ts = now;
      await this.state.storage.put(key, rec);
    } else if (rec.n > 0) {
      await this.state.storage.put(key, rec);
    }
    const retryAfter = Math.max(1, Math.ceil((rec.ts + windowMs - now) / 1e3));
    /* «fail» بيسجّل المحاولة وخلاص؛ القرار بيتاخد في «check» اللي بعدها. */
    const allowed = body.op === "fail" ? true : rec.n < limit;
    return new Response(JSON.stringify({ allowed, count: rec.n, retryAfter }), {
      headers: { "content-type": "application/json" }
    });
  }
};
__name(RateLimiter, "RateLimiter");
__name2(RateLimiter, "RateLimiter");
var EMPTY_STORE = { v: 1, overrides: {}, updated: null };
async function readStore(env) {
  const raw = await env.STORE.get("store:v1");
  if (!raw) return { ...EMPTY_STORE, settings: {}, custom: [], discounts: [], discs: {}, layout: { sections: [], hidden: [], names: {}, moves: {} } };
  try {
    const s = JSON.parse(raw);
    return {
      v: 1,
      overrides: s.overrides || {},
      settings: s.settings || {},
      custom: s.custom || [],
      discounts: Array.isArray(s.discounts) ? s.discounts : [],
      discs: s.discs && typeof s.discs === "object" ? s.discs : {},
      layout: s.layout || { sections: [], hidden: [], names: {}, moves: {} },
      // السجل محفوظ في المخزن: من غير السطر ده GET بيرجّعه مطفي، والحفظ اللي بعده بيمسحه
      audit: Array.isArray(s.audit) ? s.audit : [],
      updated: s.updated || null
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}
__name(readStore, "readStore");
__name2(readStore, "readStore");
function cleanStore(input) {
  const out = {
    v: 1,
    overrides: {},
    settings: {},
    custom: [],
    discounts: [],
    discs: {},
    updated: (/* @__PURE__ */ new Date()).toISOString(),
    layout: { sections: [], hidden: [], names: {}, moves: {} },
    audit: []
  };
  // سجل الحذف: مين حذف إيه وامتى — بيتحفظ مع المخزن عشان مايتضيّعش
  const aud = input && input.audit || [];
  if (Array.isArray(aud)) {
    out.audit = aud.slice(0, 200).map((a) => ({
      at: String(a && a.at || "").slice(0, 40),
      by: String(a && a.by || "").slice(0, 20),
      action: String(a && a.action || "").slice(0, 30),
      id: String(a && a.id || "").slice(0, 60),
      title: String(a && a.title || "").slice(0, 120),
      section: String(a && a.section || "").slice(0, 40)
    })).filter((a) => a.id && a.action);
  }
  const lay = input && input.layout || {};
  if (Array.isArray(lay.sections)) {
    out.layout.sections = lay.sections.slice(0, 200).map((x) => ({
      id: String(x && x.id || "").slice(0, 40),
      name: String(x && x.name || "").slice(0, 60),
      hub: String(x && x.hub || "").slice(0, 40)
    })).filter((x) => x.id && x.name && x.hub);
  }
  if (Array.isArray(lay.hidden)) {
    out.layout.hidden = lay.hidden.slice(0, 300).map((x) => String(x).slice(0, 40)).filter(Boolean);
  }
  if (lay.names && typeof lay.names === "object") {
    for (const [k, v] of Object.entries(lay.names).slice(0, 300)) {
      if (typeof v === "string" && v.trim()) out.layout.names[String(k).slice(0, 40)] = v.slice(0, 60);
    }
  }
  out.layout.descriptions={};
  if(lay.descriptions && typeof lay.descriptions==="object"){
    for(const [k,v] of Object.entries(lay.descriptions).slice(0,300)){
      if(/^[a-zA-Z0-9_-]{1,40}$/.test(k)&&typeof v==="string")out.layout.descriptions[k]=v.slice(0,300);
    }
  }
  if (lay.moves && typeof lay.moves === "object") {
    for (const [k, v] of Object.entries(lay.moves).slice(0, 4e3)) {
      if (typeof v === "string" && v) out.layout.moves[String(k).slice(0, 80)] = v.slice(0, 40);
    }
  }
  // IDs only: ordering never mutates source text or procedures.
  for (const key of ["caseOrder", "replyOrder", "sectionOrder"]) {
    out.layout[key] = {};
    if (lay[key] && typeof lay[key] === "object") {
      for(const [id, values] of Object.entries(lay[key]).slice(0, 1000)) {
        if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id)||!Array.isArray(values))continue;
        out.layout[key][id]=[...new Set(values.filter(x=>typeof x==="string"&&/^[a-zA-Z0-9_:-]{1,100}$/.test(x)))].slice(0,2000);
      }
    }
  }
  const st = input && input.settings || {};
  if (typeof st === "object") {
    if (typeof st.agentName === "string") out.settings.agentName = st.agentName.slice(0, 40);
    if (st.comp && typeof st.comp === "object") {
      out.settings.comp = {};
      for (const k of ["wallet", "choose", "original"]) {
        if (typeof st.comp[k] === "string") out.settings.comp[k] = st.comp[k].slice(0, 400);
      }
    }
  }
  const dmap = input && input.discs || {};
  if (dmap && typeof dmap === "object") {
    out.discs = {};
    for (const [k, v] of Object.entries(dmap).slice(0, 5e3)) {
      if (typeof v === "string" && v) out.discs[String(k).slice(0, 80)] = String(v).slice(0, 40);
    }
  }
  const dsc = input && input.discounts || [];
  if (Array.isArray(dsc)) {
    out.discounts = dsc.slice(0, 100).map((d) => ({
      id: String(d && d.id || "").slice(0, 40),
      name: String(d && d.name || "").slice(0, 60),
      amount: String(d && d.amount != null ? d.amount : "").slice(0, 12),
      eta: String(d && d.eta != null ? d.eta : "").slice(0, 12),
      method: ["wallet", "choose", "original"].includes(d && d.method) ? d.method : "wallet"
    })).filter((d) => d.id && d.name);
  }
  const cu = input && input.custom || [];
  if (Array.isArray(cu)) {
    out.custom = cu.slice(0, 300).map((c) => Array.isArray(c.replies) ? {
      id: String(c.id || "").slice(0, 40),
      parentId: String(c.parentId || "").slice(0,40),
      title: String(c.title || "").slice(0, 120),
      caseLabel: String(c.caseLabel || "").slice(0, 120),
      section: String(c.section || "general").slice(0, 40),
      sectionName: String(c.sectionName || "").slice(0, 60),
      order: Number(c.order) || 40,
      // مؤرشف = خارج المكتبة المنشورة، لكن محفوظ في المخزن بتاريخ الأرشفة
      archived: c.archived === true,
      archivedAt: c.archived === true ? String(c.archivedAt || "").slice(0, 40) : "",
      replies: c.replies.slice(0, 6).map((r) => ({
        id: String(r.id || "").slice(0, 60),
        kind: ["rider", "captain", "notice", "staff"].includes(r.kind) ? r.kind : "rider",
        stage: String(r.stage || "").slice(0, 40),
        title: String(r.title || "").slice(0, 120),
        body: String(r.body || "").slice(0, 8e3),
        f: String(r.f || r.body || "").slice(0, 8e3),
        en: String(r.en || "").slice(0, 8e3),
        enf: String(r.enf || "").slice(0, 8e3),
        orig: c.parentId && !r.sourceVerified ? "" : String(r.orig || r.body || "").slice(0, 8e3),
        prov: c.parentId ? (r.sourceVerified ? "src" : "draft") : "",
        sourceVerified: !!c.parentId && r.sourceVerified === true,
        sourceRef: String(r.sourceRef || "").slice(0, 500),
        draft: !!c.parentId && !r.sourceVerified,
        fields: [],
        comp: null,
        full: true,
        review: !!r.review, variantsReviewed:r.variantsReviewed===true,...(["inbound","outbound"].includes(r.direction)?{direction:r.direction}:{})
      }))
    } : {
      id: String(c.id || "").slice(0, 40),
      title: String(c.title || "").slice(0, 120),
      case: String(c.case || "").slice(0, 120),
      section: String(c.section || "\u062A\u0645\u0628\u0644\u062A\u0627\u062A\u064A").slice(0, 60),
      audience: String(c.audience || "captain").slice(0, 30),
      cat: String(c.cat || "captain").slice(0, 20),
      safety: false,
      ati: "",
      variants: Object.fromEntries(Object.entries(c.variants || {}).slice(0, 2).map(([k, v]) => [k, {
        body: String(v && v.body || "").slice(0, 8e3),
        orig: String(v && (v.orig || v.body) || "").slice(0, 8e3)
      }]))
    }).filter((c) => c.id && (c.replies ? c.replies.length : Object.keys(c.variants || {}).length));
  }
  const ov = input && input.overrides || {};
  if (typeof ov !== "object") throw new Error("bad store");
  for (const [k, v] of Object.entries(ov)) {
    if (typeof k !== "string" || k.length > 80) continue;
    if (!v) continue;
    if (v.body === undefined && typeof v.en === "string" && v.en.trim()) {
      if (v.en.length > 8000) throw new Error("translation too long");
      out.overrides[k] = { en:v.en.trim(), at:typeof v.at === "string" ? v.at : out.updated, by:v.by === "editor" ? "editor" : "owner" };
      if(typeof v.enf==="string"){if(v.enf.length>8000)throw new Error("translation too long");out.overrides[k].enf=v.enf;}
      if(v.variantsReviewed===true)out.overrides[k].variantsReviewed=true;
      continue;
    }
    if (typeof v.body !== "string") continue;
    if (v.body.length > 8e3) throw new Error("body too long");
    const by = v.by === "editor" || v.by === "owner" ? v.by : "owner";
    out.overrides[k] = { body: v.body, at: typeof v.at === "string" ? v.at : out.updated, by };
    if(typeof v.f==="string"){if(v.f.length>8000)throw new Error("body too long");out.overrides[k].f=v.f;}
    if(typeof v.enf==="string"){if(v.enf.length>8000)throw new Error("translation too long");out.overrides[k].enf=v.enf;}
    if(v.variantsReviewed===true){out.overrides[k].variantsReviewed=true;if(["inbound","outbound"].includes(v.direction)&&["body","f","en","enf"].every(k=>typeof v[k]==="string"&&v[k].trim()))out.overrides[k].direction=v.direction;}
    if (typeof v.note === "string" && v.note.trim()) out.overrides[k].note = v.note.trim().slice(0, 200);
    if (typeof v.en === "string") out.overrides[k].en = v.en.slice(0, 8e3);
    if (v.draftApproved === true && by==="owner")out.overrides[k].draftApproved=true;
  }
  return out;
}
__name(cleanStore, "cleanStore");
__name2(cleanStore, "cleanStore");
var LIB_KEY = "library:v1";
var LIB_RE = /^\s*\{\s*"format"\s*:\s*"bolt-support-library"/;
function libReplyCount(text) {
  const m = /"counts"\s*:\s*\{[^}]*"replies"\s*:\s*(\d+)/.exec(typeof text === "string" ? text : "");
  return m ? Number(m[1]) : 0;
}
__name(libReplyCount, "libReplyCount");
__name2(libReplyCount, "libReplyCount");
// Conservative sync: never replace the whole live dictionary from derived dashboard data.
// Only owner-reviewed, existing reply variants may change; every other live field remains intact.
function parseLibrarySnapshot(text){
  if(typeof text!=="string"||!text.trim())throw Error("library missing");
  const doc=JSON.parse(text);
  if(doc?.format!=="bolt-support-library"||String(doc.schema)!=="1"||!Array.isArray(doc.cases)||!doc.cases.length)throw Error("library unreadable");
  const cases=new Map(),replies=new Map();
  for(const c of doc.cases){
    if(typeof c.id!=="string"||!c.id||cases.has(c.id)||!Array.isArray(c.replies))throw Error("unknown or duplicate case");
    cases.set(c.id,c);
    for(const r of c.replies){
      if(typeof r.id!=="string"||!r.id||replies.has(r.id)||!r.ready||typeof r.ready!=="object")throw Error("unknown or duplicate reply");
      replies.set(r.id,{caseId:c.id,reply:r});
    }
  }
  if(!replies.size)throw Error("library has no replies");
  return {doc,cases,replies};
}
function canonical(value){
  if(Array.isArray(value))return value.map(canonical);
  if(value&&typeof value==="object")return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
  return value;
}
function sameFields(a,b,keys){return keys.every(k=>JSON.stringify(canonical(a[k]??null))===JSON.stringify(canonical(b[k]??null)));}
function readyValues(r){return ["m","f","en","en_f"].map(k=>String(r.ready?.[k]??""));}
function reviewedDirection(v){return v==="inbound"||v==="outbound"?v:"";}
function planReviewedLibrarySync(previousText,proposalText,store){
  const previous=parseLibrarySnapshot(previousText),proposal=parseLibrarySnapshot(proposalText);
  if(previous.cases.size!==proposal.cases.size||previous.replies.size!==proposal.replies.size)throw Error("unknown or missing cases/replies");
  if(!sameFields(previous.doc,proposal.doc,["hubs","sections","name_token","agent_name"]))throw Error("library layout or settings changed");
  let changed=0;
  for(const [id,c] of previous.cases){
    const next=proposal.cases.get(id);
    if(!next||!sameFields(c,next,["title","section","hub","source","procedure","review","order","family_id","family_title","family_rank","auto_sorted"]))throw Error("unknown or changed case");
  }
  for(const [id,row] of previous.replies){
    const next=proposal.replies.get(id);
    if(!next||row.caseId!==next.caseId||!sameFields(row.reply,next.reply,["kind","stage","title","review","prov","fields","original","compensation","workflow_rank","missing"])||Boolean(row.reply.ready.en_review)!==Boolean(next.reply.ready.en_review))throw Error("unknown or changed reply metadata");
    const oldDirection=reviewedDirection(row.reply.direction),newDirection=reviewedDirection(next.reply.direction);
    if(next.reply.direction!=null&&next.reply.direction!==""&&!newDirection)throw Error("invalid reply direction");
    if(JSON.stringify(readyValues(row.reply))===JSON.stringify(readyValues(next.reply))&&oldDirection===newDirection)continue;
    const o=store.overrides?.[row.caseId+"|"+id];
    // Do not let old, unreviewed, incomplete or pending source drafts silently change the library.
    if(o?.variantsReviewed!==true||!["body","f","en","enf"].every(k=>typeof o[k]==="string"&&o[k].trim())||row.reply.review||next.reply.review||next.reply.ready.en_review||["ours","draft"].includes(next.reply.prov))throw Error("unreviewed or unexplained variant change");
    const approvedAt=Date.parse(o.at||""),publishedAt=Date.parse(row.reply.edited?.at||"");
    if(!Number.isFinite(approvedAt)||next.reply.edited?.at!==o.at||(Number.isFinite(publishedAt)&&approvedAt<=publishedAt))throw Error("stale review");
    if(!readyValues(next.reply).every(v=>v.trim()))throw Error("missing approved variant");
    // Direction is review metadata, not a client guess. Directed text is exported
    // verbatim from the reviewed store, so enforce that exact equality server-side.
    if(oldDirection||newDirection||reviewedDirection(o.direction)){
      if(newDirection!==reviewedDirection(o.direction))throw Error("unreviewed reply direction");
      if(newDirection&&JSON.stringify(readyValues(next.reply))!==JSON.stringify([o.body,o.f,o.en,o.enf]))throw Error("directed variants differ from reviewed store");
    }
    // Keep every unrelated field exactly as it was in the currently published snapshot.
    for(const k of ["m","f","en","en_f"])row.reply.ready[k]=next.reply.ready[k];
    if(newDirection)row.reply.direction=newDirection;else if(oldDirection)delete row.reply.direction;
    row.reply.edited=next.reply.edited??row.reply.edited??null;
    changed++;
  }
  if(changed)previous.doc.generated_at=new Date().toISOString();
  return {text:changed?JSON.stringify(previous.doc):previousText,changed};
}
async function libraryRevision(text){
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(text)));
  return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
}
async function guardedLibrarySync(env,req,proposal,isOwner){
  if(!isOwner)return {ok:false,status:403,error:"owner only"};
  if(typeof proposal!=="string"||proposal.length>12*1024*1024)return {ok:false,status:413,error:"library too large"};
  try{
    const previous=await env.STORE.get(LIB_KEY);
    parseLibrarySnapshot(previous);
    const revision=await libraryRevision(previous);
    if(req.headers.get("x-bolt-library-base")!==revision)return {ok:false,status:409,error:"stale library"};
    const rawStore=await env.STORE.get("store:v1");
    if(!rawStore)return {ok:false,status:409,error:"store missing"};
    const store=JSON.parse(rawStore);
    if(!store.updated||req.headers.get("x-bolt-store-base")!==store.updated)return {ok:false,status:409,error:"stale store"};
    const plan=planReviewedLibrarySync(previous,proposal,store);
    if(!plan.changed)return {ok:true,changed:0,revision};
    // Backup must succeed first. KV is eventually consistent: these preconditions
    // reduce stale/concurrent risk, but are not an atomic compare-and-swap.
    const backup="library:prev:"+revision;
    try{await env.STORE.put(backup,previous,{expirationTtl:60*60*24*30});}catch{return {ok:false,status:503,error:"library backup failed"};}
    const last=await env.STORE.get(LIB_KEY),lastStore=await env.STORE.get("store:v1");
    if(last!==previous||lastStore!==rawStore)return {ok:false,status:409,error:"stale library or store"};
    const published=await publishLibrary(env,plan.text);
    return published.ok?{ok:true,changed:plan.changed,revision:await libraryRevision(plan.text),backup}:{...published};
  }catch{return {ok:false,status:409,error:"library unreadable or unreviewed/unknown changes"};}
}
async function saveLibrary(env, text) {
  if (typeof text !== "string") return false;
  if (text.length < 200 || text.length > 12 * 1024 * 1024) return false;
  if (!LIB_RE.test(text)) return false;
  await env.STORE.put(LIB_KEY, text);
  return true;
}
// Publishing must fail loudly: a rejected or thrown KV write has to reach the
// dashboard as an error, never as a silent success.
async function publishLibrary(env, text) {
  try {
    const ok = await saveLibrary(env, text);
    return ok ? { ok: true } : { ok: false, status: 400, error: "bad library" };
  } catch (e) {
    return { ok: false, status: 500, error: "library write failed", detail: String((e && e.message) || e).slice(0, 200) };
  }
}
__name(saveLibrary, "saveLibrary");
__name2(saveLibrary, "saveLibrary");
// بصمة الكود المنشور: الصفحة بتحمّل السكربتات بالبصمة (?v=<hash>)، والنشر مرفوض لو الكود
// اللي في الصفحة أقدم من المنشور — عشان تاب قديم ما ينشرش بقواعد قديمة.
var BUILD_CACHE = null;
var BUILD_ORDER = ["app.js", "procedures.js", "cases.js", "templates.js"];
async function sha16(text) {
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(String(text || "")));
  const b = new Uint8Array(buf);
  let out = "";
  for (let i = 0; i < 8; i++) out += b[i].toString(16).padStart(2, "0");
  return out;
}
__name(sha16, "sha16");
__name2(sha16, "sha16");
async function buildInfo(env) {
  if (BUILD_CACHE && Date.now() - BUILD_CACHE.at < 6e4) return BUILD_CACHE.v;
  const v = {};
  for (const name of BUILD_ORDER) {
    let text = "";
    try {
      if (name === "app.js") {
        text = ACTIVE_UI.js;
      } else {
        text = await env.STORE.get("data:" + name) || "";
      }
    } catch (e) {
      text = "";
    }
    v[name] = await sha16(text);
  }
  BUILD_CACHE = { at: Date.now(), v };
  return v;
}
__name(buildInfo, "buildInfo");
__name2(buildInfo, "buildInfo");
function buildKey(info) {
  return BUILD_ORDER.map((n) => info && info[n] || "").join("-");
}
__name(buildKey, "buildKey");
__name2(buildKey, "buildKey");
var json = /* @__PURE__ */ __name2((data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
}), "json");
var SEC_HEADERS = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "permissions-policy": "geolocation=(), microphone=(), camera=()"
};
async function handleApi(req, env, url) {
  const path = url.pathname;
  const ip = req.headers.get("cf-connecting-ip") || "unknown";
  if (path === "/api/login" && req.method === "POST") {
    if (await tooMany(ip, env)) return json({ error: "too many attempts" }, 429, { "retry-after": "600" });
    let body;
    try {
      body = await req.json();
    } catch {
      return json({ error: "bad request" }, 400);
    }
    const pw = typeof body.password === "string" ? body.password : "";
    const ok = pw.length > 0 && pw.length < 200 && await verifyPassword(env, pw);
    if (!ok) {
      await noteFailure(ip, env);
      await new Promise((r) => setTimeout(r, 350));
      return json({ error: "invalid" }, 401);
    }
    attempts.delete(ip);
    await upgradeHash(env, pw);
    const token = await makeSession(env, "owner");
    return json({ ok: true, role: "owner" }, 200, { "set-cookie": sessionCookie(token) });
  }
  if (path === "/api/logout" && req.method === "POST") {
    return json({ ok: true }, 200, { "set-cookie": clearCookie() });
  }
  if (path === "/api/health") return json({ ok: true });
  if (path === "/api/enter" && req.method === "GET") {
    const role2 = await readToken(env, url.searchParams.get("t"));
    if (!role2) return json({ error: "expired" }, 401);
    const token = await makeSession(env, role2);
    return new Response(null, {
      status: 302,
      headers: { location: "/", "set-cookie": sessionCookie(token), "cache-control": "no-store" }
    });
  }
  let role = await sessionRole(env, req);
  if (!role) {
    const hdr = req.headers.get("x-bolt-password") || "";
    if (hdr) {
      if (await tooMany(ip, env)) return json({ error: "too many attempts" }, 429, { "retry-after": "600" });
      const ok = hdr.length < 200 && await verifyPassword(env, hdr);
      if (!ok) {
        await noteFailure(ip, env);
        await new Promise((r) => setTimeout(r, 350));
      } else role = "owner";
    }
  }
  if (!role) return json({ error: "unauthorized" }, 401);
  const isOwner = role === "owner";
  if (path === "/api/library.json" && req.method === "GET") {
    const text = await env.STORE.get(LIB_KEY);
    if (!text) return json({ error: "library not published yet" }, 503);
    return new Response(text, {
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-bolt-library-revision":await libraryRevision(text) }
    });
  }
  if (path === "/api/library" && req.method === "POST") {
    const info = await buildInfo(env);
    const sent = String(req.headers.get("x-bolt-build") || "");
    if (sent !== buildKey(info)) return json({ error: "stale-code", current: buildKey(info), sent }, 409);
    const text = await req.text();
    const result=await guardedLibrarySync(env,req,text,isOwner);
    return result.ok?json(result):json(result,result.status);
  }
  if (path === "/api/session" && req.method === "GET") return json({ ok: true, role });
  if (path === "/api/invite" && req.method === "POST") {
    if (!isOwner) return json({ error: "owner only" }, 403);
    let body = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }
    const hours = Math.min(Math.max(Number(body.hours) || 24, 1), 168);
    const t = await inviteToken(env, "editor", hours);
    return json({ url: `${url.origin}/api/enter?t=${encodeURIComponent(t)}`, hours, role: "editor" });
  }
  if (path === "/api/store" && req.method === "GET") return json(await readStore(env));
  if (path === "/api/store" && req.method === "PUT") {
    const text = await req.text();
    // The size is in the response so the dashboard can name the real cause
    // ("753 KB of 512 KB") instead of guessing "check your connection".
    if (text.length > MAX_STORE_BYTES) return json({ error: "too large", size: text.length, limit: MAX_STORE_BYTES }, 413);
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return json({ error: "bad json" }, 400);
    }
    let clean;
    try {
      clean = cleanStore(parsed);
    } catch (e) {
      return json({ error: String(e.message || e) }, 400);
    }
    const prev = await env.STORE.get("store:v1");
    // A stale editor must never overwrite a more recent library snapshot.
    if (!Object.prototype.hasOwnProperty.call(parsed, "baseUpdated"))
      return json({ error: "reload dashboard before saving" }, 409);
    {
      let currentUpdated = null;
      try { currentUpdated = prev ? JSON.parse(prev).updated || null : null; }
      catch { return json({ error: "store unreadable" }, 409); }
      if ((parsed.baseUpdated || null) !== currentUpdated)
        return json({ error: "stale store; reload before saving" }, 409);
    }
    // A failed KV write must never look like a successful save.
    try {
      if (prev) {
        const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
        await env.STORE.put(`store:prev:${stamp}`, prev, { expirationTtl: 60 * 60 * 24 * 30 });
        const idx = JSON.parse(await env.STORE.get("store:prev:index") || "[]");
        idx.push(stamp);
        while (idx.length > 20) {
          const drop = idx.shift();
          await env.STORE.delete(`store:prev:${drop}`);
        }
        await env.STORE.put("store:prev:index", JSON.stringify(idx));
      }
      await env.STORE.put("store:v1", JSON.stringify(clean));
    } catch (e) {
      return json({ error: "store write failed", detail: String((e && e.message) || e).slice(0, 200) }, 500);
    }
    return json(clean);
  }
  if (path === "/api/password" && req.method === "POST") {
    if (!isOwner) return json({ error: "owner only" }, 403);
    let body;
    try {
      body = await req.json();
    } catch {
      return json({ error: "bad request" }, 400);
    }
    const cur = typeof body.current === "string" ? body.current : "";
    const next = typeof body.next === "string" ? body.next : "";
    if (next.length < 8) return json({ error: "weak" }, 400);
    if (!await verifyPassword(env, cur)) {
      await noteFailure(ip, env);
      await new Promise((r) => setTimeout(r, 350));
      return json({ error: "invalid" }, 401);
    }
    const salt = b64.enc(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await pbkdf2(next, salt, PBKDF2_ITERATIONS);
    await env.STORE.put("auth:hash", `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${hash}`);
    const token = await makeSession(env, "owner");
    return json({ ok: true }, 200, { "set-cookie": sessionCookie(token) });
  }
  // Internal support templates must not be sent to an external model.
  if(path==="/api/translate" && req.method==="POST")return json({error:"remote translation disabled; use local reviewed source"},410);
  return json({ error: "not found" }, 404);
}
__name(handleApi, "handleApi");
__name2(handleApi, "handleApi");
var worker_default = {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) {
      if (url.pathname === "/api/build") {
        const res3 = json(await buildInfo(env));
        for (const [k, v] of Object.entries(SEC_HEADERS)) res3.headers.set(k, v);
        return res3;
      }
      const res2 = await handleApi(req, env, url);
      for (const [k, v] of Object.entries(SEC_HEADERS)) res2.headers.set(k, v);
      return res2;
    }
    if (url.pathname.startsWith("/data/")) {
      let role = await sessionRole(env, req);
      if (!role) {
        const hdr = req.headers.get("x-bolt-password") || "";
        if (hdr && hdr.length < 200 && await verifyPassword(env, hdr)) role = "owner";
      }
      const deny = new Response("unauthorized", { status: 401, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
      if (!role) {
        for (const [k, v] of Object.entries(SEC_HEADERS)) deny.headers.set(k, v);
        return deny;
      }
      const name = url.pathname.slice("/data/".length);
      if (!/^[a-z]+\.js$/.test(name)) return new Response("not found", { status: 404 });
      const body = await env.STORE.get(`data:${name}`);
      if (!body) return new Response("not found", { status: 404 });
      const ok = new Response(body, { headers: { "content-type": "application/javascript; charset=utf-8", "cache-control": "no-store" } });
      for (const [k, v] of Object.entries(SEC_HEADERS)) ok.headers.set(k, v);
      return ok;
    }
    if (url.pathname === "/desk") {
      const role2 = await sessionRole(env, req);
      let page = null;
      if (role2) {
        const tpl = await env.STORE.get("page:desk.tpl.html");
        if (tpl) {
          const lib = await env.STORE.get(LIB_KEY) || '{"cases":[]}';
          page = tpl.replace("const DATA = __LIB__;", "const DATA = " + lib.replace(/<\//g, "<\\/") + ";");
        }
      }
      const res2 = page ? new Response(page, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }) : new Response(role2 ? "not found" : "unauthorized", { status: role2 ? 404 : 401, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
      for (const [k, v] of Object.entries(SEC_HEADERS)) res2.headers.set(k, v);
      return res2;
    }
    if (url.pathname === "/" || url.pathname === "/index.html") {
      const info = await buildInfo(env);
      let html = ACTIVE_UI.html.replace(/href="app\.css(?:\?v=[^"]*)?"/, 'href="app.css?v=' + ACTIVE_UI.cssHash + '"');
      for (const name of BUILD_ORDER) {
        const esc = name.replace(/\./g, "\\.");
        html = html.replace(new RegExp('(src="[^"]*' + esc + ')(\\?v=[^"]*)?"', "g"), "$1?v=" + info[name] + '"');
      }
      const out2 = new Response(html, { status: 200 });
      out2.headers.set("content-type", "text/html; charset=utf-8");
      out2.headers.set("cache-control", "no-store");
      for (const [k, v] of Object.entries(SEC_HEADERS)) out2.headers.set(k, v);
      return out2;
    }
    // Do not let a cached old shell execute a newer unversioned script.
    // The bridge carries both exact public bundles before the new shell goes live.
    if (url.pathname === "/app.js" || url.pathname === "/app.css") {
      const js = url.pathname === "/app.js", version = url.searchParams.get("v");
      const field = js ? "jsHash" : "cssHash";
      const bundle = !version ? ACTIVE_UI : (!js && version === "3.0.51") ? UI_BUNDLES.bridge : Object.values(UI_BUNDLES).find((it) => it[field] === version);
      const out = new Response(bundle ? (js ? bundle.js : bundle.css) : "Asset version unavailable; reload the dashboard.", {
        status: bundle ? 200 : 409,
        headers: {"content-type": bundle ? (js ? "application/javascript; charset=utf-8" : "text/css; charset=utf-8") : "text/plain; charset=utf-8", "cache-control": bundle && version ? "public, max-age=31536000, immutable" : "no-store"}
      });
      for (const [k, v] of Object.entries(SEC_HEADERS)) out.headers.set(k, v);
      return out;
    }
    const res = await env.ASSETS.fetch(req);
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(SEC_HEADERS)) out.headers.set(k, v);
    out.headers.set("cache-control", "no-cache, must-revalidate");
    return out;
  }
};
export { worker_default as default, RateLimiter };
//# sourceMappingURL=worker.js.map



