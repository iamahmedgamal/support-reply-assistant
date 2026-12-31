// Bolt support templates dashboard, v2 (2026-12-30).
// The UI files live in git (dashboard-worker/v2/ui) and are served from a pinned commit (env.UI_REF),
// so a deploy only uploads this file. The library stays in KV `library:v1`; /api/library.json is unchanged
// for the desktop app. Every write keeps a backup in `library:prev:<time>` (last 30).
const COOKIE = "tpl_sess", SESSION_DAYS = 7, LIB_KEY = "library:v1", PREFS_KEY = "prefs:v1";
const PBKDF2_ITERATIONS = 100000; // Cloudflare Workers caps PBKDF2 at 100000.
const KEEP_BACKUPS = 30;
const UI_REPO = "https://raw.githubusercontent.com/iamahmedgamal/support-reply-assistant";
const UI_FILES = { "/": ["index.html", "text/html; charset=utf-8"], "/ui/app.js": ["app.js", "application/javascript; charset=utf-8"],
  "/ui/rules.js": ["rules.js", "application/javascript; charset=utf-8"], "/ui/app.css": ["app.css", "text/css; charset=utf-8"] };
const AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const enc = new TextEncoder();
const b64 = {
  enc(buf) { let s = ""; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); },
  dec(str) { const s = atob(str); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
};
async function pbkdf2(password, saltB64, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return b64.enc(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: b64.dec(saltB64), iterations, hash: "SHA-256" }, key, 256));
}
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64.enc(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let out = 0; for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i); return out === 0;
}
async function sha256hex(text) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text))), b => b.toString(16).padStart(2, "0")).join("");
}
async function verifyPassword(env, password) {
  const spec = (await env.STORE.get("auth:hash")) || env.AUTH_HASH || "";
  const p = spec.split("$");
  if (p.length !== 4 || p[0] !== "pbkdf2") return false;
  const iters = parseInt(p[1], 10);
  if (!(iters > 0 && iters <= PBKDF2_ITERATIONS)) return false;
  return safeEqual(await pbkdf2(password, p[2], iters), p[3]);
}
async function makeSession(env, role = "owner") {
  const exp = Math.floor(Date.now() / 1e3) + SESSION_DAYS * 86400;
  return `${exp}.${role}.${await hmac(env.SESSION_SECRET, `${exp}.${role}`)}`;
}
async function readToken(env, token) {
  if (typeof token !== "string" || token.length > 300) return null;
  const p = token.split(".");
  if (p.length === 2) { // oldest cookie format
    if (Number(p[0]) * 1e3 < Date.now()) return null;
    return safeEqual(p[1], await hmac(env.SESSION_SECRET, p[0])) ? "owner" : null;
  }
  if (p.length !== 3) return null;
  const [exp, role, sig] = p;
  if (role !== "owner" && role !== "editor") return null;
  if (Number(exp) * 1e3 < Date.now()) return null;
  return safeEqual(sig, await hmac(env.SESSION_SECRET, `${exp}.${role}`)) ? role : null;
}
function cookieValue(req, name) {
  for (const part of (req.headers.get("cookie") || "").split(";")) { const [k, ...v] = part.trim().split("="); if (k === name) return v.join("="); }
  return null;
}
const sessionCookie = t => `${COOKIE}=${t}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`;
const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

// Login rate limit: 5 failures per IP per 10 minutes, shared across PoPs through a Durable Object.
const RATE_LIMIT = 5, RATE_WINDOW_MS = 10 * 60 * 1e3, attempts = new Map();
async function rateCall(env, payload) {
  if (!env.RATE_LIMITER) return null;
  try {
    const stub = env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName("login"));
    const res = await stub.fetch("https://rate/", { method: "POST", body: JSON.stringify(payload) });
    return res.ok ? await res.json() : null;
  } catch { return null; }
}
async function tooMany(ip, env) {
  const r = await rateCall(env, { op: "check", key: ip, limit: RATE_LIMIT, windowMs: RATE_WINDOW_MS });
  if (r) return !r.allowed;
  const rec = attempts.get(ip);
  if (!rec) return false;
  if (Date.now() - rec.ts > RATE_WINDOW_MS) { attempts.delete(ip); return false; }
  return rec.n >= RATE_LIMIT;
}
async function noteFailure(ip, env) {
  if (await rateCall(env, { op: "fail", key: ip, limit: RATE_LIMIT, windowMs: RATE_WINDOW_MS })) return;
  const rec = attempts.get(ip) || { n: 0, ts: Date.now() }; rec.n++; rec.ts = Date.now(); attempts.set(ip, rec);
}
export class RateLimiter {
  constructor(state) { this.state = state; }
  async fetch(request) {
    let body = {}; try { body = await request.json(); } catch {}
    const key = String(body.key || ""), limit = Number(body.limit) || RATE_LIMIT, windowMs = Number(body.windowMs) || RATE_WINDOW_MS, now = Date.now();
    let rec = (await this.state.storage.get(key)) || { n: 0, ts: now };
    if (now - rec.ts > windowMs) rec = { n: 0, ts: now };
    if (body.op === "fail") { rec.n += 1; rec.ts = now; await this.state.storage.put(key, rec); }
    else if (rec.n > 0) await this.state.storage.put(key, rec);
    const allowed = body.op === "fail" ? true : rec.n < limit;
    return new Response(JSON.stringify({ allowed, count: rec.n, retryAfter: Math.max(1, Math.ceil((rec.ts + windowMs - now) / 1e3)) }), { headers: { "content-type": "application/json" } });
  }
}

const SEC_HEADERS = {
  "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "no-referrer",
  "permissions-policy": "geolocation=(), microphone=(), camera=()",
  "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
};
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });

// ---------- structure edits (sections, hubs, case order, new cases) ----------
const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const idList = a => Array.isArray(a) ? a.filter(x => typeof x === "string" && ID_RE.test(x)).slice(0, 2000) : [];
export function applyStructure(doc, b) {
  const sec = id => doc.sections.find(s => s.id === id);
  const hub = id => doc.hubs.find(h => h.id === id);
  const name = v => str(v, 120).trim();
  switch (b.op) {
    case "addHub": {
      if (!name(b.name)) return { error: "name" };
      const id = newId("hub-u"); doc.hubs.push({ id, name: name(b.name), desc: "", order: Math.max(-1, ...doc.hubs.map(h => h.order ?? 0)) + 1, cases: 0 });
      return { id };
    }
    case "addSection": {
      if (!hub(b.hub) || !name(b.name)) return { error: "hub/name" };
      const id = newId("sec-u"); doc.sections.push({ id, name: name(b.name), hub: b.hub, order: Math.max(-1, ...doc.sections.map(s => s.order ?? 0)) + 1, cases: 0 });
      return { id };
    }
    case "rename": {
      const t = b.kind === "hub" ? hub(b.id) : b.kind === "section" ? sec(b.id) : null;
      if (t && name(b.name)) { t.name = name(b.name); return { id: b.id }; }
      if (b.kind === "case") { const c = doc.cases.find(x => x.id === b.id); if (c && name(b.name)) { if (c.family_id === c.id && c.family_title === c.title) c.family_title = name(b.name); c.title = name(b.name); return { id: b.id }; } }
      if (b.kind === "family") { const cs = doc.cases.filter(x => x.family_id === b.id); if (cs.length && name(b.name)) { for (const c of cs) c.family_title = name(b.name); return { id: b.id }; } }
      return { error: "not found" };
    }
    case "orderHubs": { idList(b.ids).forEach((id, i) => { const h = hub(id); if (h) h.order = i; }); return {}; }
    case "orderSections": {
      const ids = idList(b.ids).filter(id => sec(id)?.hub === b.hub);
      const slots = ids.map(id => sec(id).order ?? 0).sort((x, y) => x - y);
      ids.forEach((id, i) => { sec(id).order = slots[i]; });
      return {};
    }
    case "orderFamilies": {
      idList(b.ids).forEach((fid, i) => { for (const c of doc.cases) if (c.section === b.section && (c.family_id || c.id) === fid) c.family_rank = i; });
      return {};
    }
    case "orderCases": {
      idList(b.ids).forEach((id, i) => { const c = doc.cases.find(x => x.id === id); if (c) c.order = i; });
      return {};
    }
    case "moveCase": {
      const c = doc.cases.find(x => x.id === b.id), s = sec(b.section);
      if (!c || !s) return { error: "not found" };
      c.section = s.id; c.source_section ??= s.id; c.hub = s.hub; c.family_id = c.id; c.family_title = c.title;
      c.family_rank = Math.max(-1, ...doc.cases.filter(x => x.section === s.id && x !== c).map(x => x.family_rank ?? 0)) + 1;
      return { id: c.id };
    }
    case "addCase": {
      const s = sec(b.section); const title = name(b.title);
      if (!s || !title) return { error: "section/title" };
      const id = newId("u"); const kind = b.kind === "captain" ? "captain" : "rider";
      const ready = cleanReady(b.ready || {});
      const rank = Math.max(-1, ...doc.cases.filter(x => x.section === s.id).map(x => x.family_rank ?? 0)) + 1;
      const fam = typeof b.family === "string" && doc.cases.find(x => x.section === s.id && x.family_id === b.family);
      const r = { id: id + "-" + kind, kind, stage: "", title, review: false, prov: "user", workflow_rank: 0, ready,
        fields: [...new Set([...(ready.m || "").matchAll(/\{\{([^}]*)\}\}/g)].map(x => x[1].trim()).filter(x => x !== "اسم العميل"))],
        original: null, compensation: null, edited: { at: new Date().toISOString(), by: "owner", note: "تمبلت جديد" } };
      if (b.direction === "outbound") r.direction = "outbound";
      doc.cases.push({ id, title, section: s.id, source_section: s.id, family_id: fam ? fam.family_id : id, family_title: fam ? fam.family_title : title,
        hub: s.hub, order: 0, family_rank: fam ? fam.family_rank : rank, source: "user", review: false, auto_sorted: false, procedure: null, replies: [r] });
      return { id };
    }
    default: return { error: "bad op" };
  }
}

// ---------- library writes ----------
async function readLibrary(env) {
  const text = await env.STORE.get(LIB_KEY);
  if (!text) throw new Error("library missing");
  return { text, doc: JSON.parse(text), rev: await sha256hex(text) };
}
async function backupAndWrite(env, prevText, doc, note) {
  const at = new Date().toISOString();
  doc.generated_at = at;
  doc.counts = { hubs: doc.hubs.length, sections: doc.sections.length, cases: doc.cases.length, replies: doc.cases.reduce((n, c) => n + c.replies.length, 0) };
  for (const s of doc.sections) if ("cases" in s) s.cases = doc.cases.filter(c => c.section === s.id).length;
  for (const h of doc.hubs) if ("cases" in h) h.cases = doc.cases.filter(c => c.hub === h.id).length;
  const key = `library:prev:${at}`;
  await env.STORE.put(key, prevText, { metadata: { note: String(note || "").slice(0, 200) } });
  let idx = []; try { idx = JSON.parse((await env.STORE.get("library:prev:index")) || "[]"); } catch {}
  idx.push({ key, at, note: String(note || "").slice(0, 200) });
  while (idx.length > KEEP_BACKUPS) { const drop = idx.shift(); await env.STORE.delete(drop.key); }
  await env.STORE.put("library:prev:index", JSON.stringify(idx));
  const text = JSON.stringify(doc);
  await env.STORE.put(LIB_KEY, text);
  return { rev: await sha256hex(text), at, counts: doc.counts };
}
const str = (v, max = 20000) => typeof v === "string" ? v.slice(0, max) : "";
function cleanReady(r) {
  const out = {};
  for (const k of ["m", "f", "en", "en_f"]) out[k] = str(r && r[k]).replace(/\r\n/g, "\n");
  return out;
}
const ID_RE = /^[\w\u0600-\u06FF-]{1,80}$/;

async function translate(env, body) {
  const ar = str(body.ar, 6000).trim();
  if (!ar) return json({ error: "empty" }, 400);
  const who = body.kind === "captain" ? "a Bolt driver (captain)" : "a Bolt rider (customer)";
  const sys = `You help the Bolt Saudi Arabia support team. You get the BODY of a support reply written in Arabic to ${who}, addressed to a man.
Return JSON only: {"f": "...", "en": "..."}.
- "f": the same Arabic body addressed to a woman (feminine forms: لكِ، تواصلكِ، يمكنكِ، ترغبين). Change only the grammatical gender. Keep every word, sentence and fact otherwise identical.
- "en": a faithful English translation of the Arabic body. Use the team voice: we / us / our, never I / me / my. Do not add or drop facts, steps, amounts or promises.
- Keep every {{placeholder}} exactly as written, including the Arabic text inside the braces, in both outputs.
- No greeting and no sign-off; the body only. Keep line breaks.`;
  try {
    const out = await env.AI.run(AI_MODEL, { messages: [{ role: "system", content: sys }, { role: "user", content: ar }], max_tokens: 2500, temperature: 0.1 });
    const raw = typeof out?.response === "string" ? out.response : JSON.stringify(out?.response || "");
    const m = raw.match(/\{[\s\S]*\}/);
    const data = JSON.parse(m ? m[0] : raw);
    if (typeof data.f !== "string" || typeof data.en !== "string") throw new Error("bad shape");
    return json({ f: data.f.trim(), en: data.en.trim() });
  } catch (e) {
    return json({ error: "translate failed", detail: String(e && e.message || e).slice(0, 200) }, 502);
  }
}

async function handleApi(req, env, url) {
  const path = url.pathname, ip = req.headers.get("cf-connecting-ip") || "unknown";
  if (path === "/api/health") return json({ ok: true, v: 2 });
  if (path === "/api/login" && req.method === "POST") {
    if (await tooMany(ip, env)) return json({ error: "too many attempts" }, 429, { "retry-after": "600" });
    let body; try { body = await req.json(); } catch { return json({ error: "bad request" }, 400); }
    const pw = typeof body.password === "string" ? body.password : "";
    if (!(pw.length > 0 && pw.length < 200 && await verifyPassword(env, pw))) {
      await noteFailure(ip, env); await new Promise(r => setTimeout(r, 350)); return json({ error: "invalid" }, 401);
    }
    attempts.delete(ip);
    return json({ ok: true, role: "owner" }, 200, { "set-cookie": sessionCookie(await makeSession(env, "owner")) });
  }
  if (path === "/api/logout" && req.method === "POST") return json({ ok: true }, 200, { "set-cookie": clearCookie() });
  if (path === "/api/enter" && req.method === "GET") {
    const role = await readToken(env, url.searchParams.get("t"));
    if (!role) return json({ error: "expired" }, 401);
    return new Response(null, { status: 302, headers: { location: "/", "set-cookie": sessionCookie(await makeSession(env, role)), "cache-control": "no-store" } });
  }
  let role = await readToken(env, cookieValue(req, COOKIE));
  if (!role) {
    const hdr = req.headers.get("x-bolt-password") || "";
    if (hdr) {
      if (await tooMany(ip, env)) return json({ error: "too many attempts" }, 429, { "retry-after": "600" });
      if (hdr.length < 200 && await verifyPassword(env, hdr)) role = "owner";
      else { await noteFailure(ip, env); await new Promise(r => setTimeout(r, 350)); }
    }
  }
  if (!role) return json({ error: "unauthorized" }, 401);
  const isOwner = role === "owner";

  if (path === "/api/session" && req.method === "GET") return json({ ok: true, role });
  if (path === "/api/library.json" && req.method === "GET") {
    const text = await env.STORE.get(LIB_KEY);
    if (!text) return json({ error: "library not published yet" }, 503);
    return new Response(text, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-bolt-library-revision": await sha256hex(text) } });
  }
  if (path === "/api/prefs") {
    if (req.method === "GET") return new Response((await env.STORE.get(PREFS_KEY)) || '{"fav":[],"recent":[]}', { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
    if (req.method === "PUT") {
      let b; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const ids = a => Array.isArray(a) ? [...new Set(a.filter(x => typeof x === "string" && ID_RE.test(x)))].slice(0, 300) : [];
      const prefs = { fav: ids(b.fav), recent: ids(b.recent).slice(0, 40), fields: typeof b.fields === "object" && b.fields ? Object.fromEntries(Object.entries(b.fields).slice(0, 40).map(([k, v]) => [str(k, 60), str(v, 200)])) : {}, at: new Date().toISOString() };
      await env.STORE.put(PREFS_KEY, JSON.stringify(prefs));
      return json(prefs);
    }
  }
  if (path === "/api/translate" && req.method === "POST") {
    let b; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
    return translate(env, b);
  }
  if (path === "/api/reply" && req.method === "PUT") {
    if (!isOwner) return json({ error: "owner only" }, 403);
    let b; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
    const lib = await readLibrary(env);
    if (b.rev !== lib.rev) return json({ error: "stale", rev: lib.rev }, 409);
    const c = lib.doc.cases.find(x => x.id === b.caseId);
    if (!c) return json({ error: "case not found" }, 404);
    const inR = b.reply || {};
    let r = c.replies.find(x => x.id === inR.id);
    const isNew = !r;
    if (isNew) {
      if (!ID_RE.test(String(inR.id || "")) || lib.doc.cases.some(x => x.replies.some(y => y.id === inR.id))) return json({ error: "bad id" }, 400);
      r = { id: inR.id, kind: inR.kind === "captain" ? "captain" : "rider", stage: "", title: c.title, review: true, prov: "edit", workflow_rank: c.replies.length, fields: [], ready: {}, original: null, compensation: null };
      c.replies.push(r);
    }
    const before = JSON.stringify(r.ready || {});
    r.ready = { ...(r.ready || {}), ...cleanReady(inR.ready) };
    if (typeof inR.stage === "string") r.stage = str(inR.stage, 200);
    if (typeof inR.review === "boolean") r.review = inR.review;
    if (inR.direction === "inbound" || inR.direction === "outbound") r.direction = inR.direction;
    r.fields = [...new Set([...(r.ready.m || "").matchAll(/\{\{([^}]*)\}\}/g)].map(x => x[1].trim()).filter(x => x !== "اسم العميل"))];
    r.edited = { at: new Date().toISOString(), by: role, note: str(inR.note, 200) || (before === JSON.stringify(r.ready) ? "مراجعة" : "تعديل من الداشبورد") };
    if (typeof b.caseReview === "boolean") c.review = b.caseReview;
    const out = await backupAndWrite(env, lib.text, lib.doc, `${isNew ? "add" : "edit"} ${r.id}`);
    return json({ ok: true, ...out, reply: r });
  }
  if (path === "/api/structure" && req.method === "POST") {
    if (!isOwner) return json({ error: "owner only" }, 403);
    let b; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
    const lib = await readLibrary(env);
    if (b.rev !== lib.rev) return json({ error: "stale", rev: lib.rev }, 409);
    const res = applyStructure(lib.doc, b);
    if (res.error) return json(res, 400);
    const out = await backupAndWrite(env, lib.text, lib.doc, `structure ${b.op} ${res.id || ""}`);
    return json({ ok: true, ...out, id: res.id });
  }
  if (path === "/api/backups" && req.method === "GET") {
    return new Response((await env.STORE.get("library:prev:index")) || "[]", { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  }
  if (path === "/api/restore" && req.method === "POST") {
    if (!isOwner) return json({ error: "owner only" }, 403);
    let b; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
    if (typeof b.key !== "string" || !/^(library:prev:|backup:library:)/.test(b.key)) return json({ error: "bad key" }, 400);
    const old = await env.STORE.get(b.key);
    if (!old) return json({ error: "not found" }, 404);
    const lib = await readLibrary(env);
    const out = await backupAndWrite(env, lib.text, JSON.parse(old), `restore ${b.key}`);
    return json({ ok: true, ...out });
  }
  if (path === "/api/password" && req.method === "POST") {
    if (!isOwner) return json({ error: "owner only" }, 403);
    let b; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
    const cur = typeof b.current === "string" ? b.current : "", next = typeof b.next === "string" ? b.next : "";
    if (next.length < 8) return json({ error: "weak" }, 400);
    if (!await verifyPassword(env, cur)) { await noteFailure(ip, env); await new Promise(r => setTimeout(r, 350)); return json({ error: "invalid" }, 401); }
    const salt = b64.enc(crypto.getRandomValues(new Uint8Array(16)));
    await env.STORE.put("auth:hash", `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${await pbkdf2(next, salt, PBKDF2_ITERATIONS)}`);
    return json({ ok: true }, 200, { "set-cookie": sessionCookie(await makeSession(env, "owner")) });
  }
  return json({ error: "not found" }, 404);
}

const uiCache = new Map();
async function serveUi(env, pathname) {
  const [file, type] = UI_FILES[pathname];
  const ref = env.UI_REF || "main";
  const key = `${ref}/${file}`;
  let body = uiCache.get(key);
  if (body == null) {
    const res = await fetch(`${UI_REPO}/${ref}/dashboard-worker/v2/ui/${file}`, { cf: { cacheTtl: 300, cacheEverything: true } });
    if (!res.ok) return new Response("UI unavailable (" + res.status + ")", { status: 502, headers: { "content-type": "text/plain; charset=utf-8" } });
    body = await res.text();
    if (file === "index.html") body = body.replace(/(\/ui\/[\w.]+)(")/g, `$1?v=${ref.slice(0, 12)}$2`);
    uiCache.set(key, body);
  }
  return new Response(body, { headers: { "content-type": type, "cache-control": file === "index.html" ? "no-store" : "public, max-age=300" } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    let res;
    try {
      if (url.pathname.startsWith("/api/")) res = await handleApi(req, env, url);
      else if (UI_FILES[url.pathname] || url.pathname === "/index.html") res = await serveUi(env, url.pathname === "/index.html" ? "/" : url.pathname);
      else res = new Response("not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
    } catch (e) {
      res = json({ error: "server error", detail: String(e && e.message || e).slice(0, 200) }, 500);
    }
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(SEC_HEADERS)) out.headers.set(k, v);
    return out;
  }
};
