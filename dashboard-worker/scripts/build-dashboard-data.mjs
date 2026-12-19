#!/usr/bin/env node
// Builds the dashboard snapshots from the library of record.
//
// The dashboard does not render `library:v1` directly. It renders two DERIVED files that the Worker
// serves from KV:
//   data:cases.js      window.CASES_DATA      — the Word safety cases (source: word / new / custom)
//   data:templates.js  window.TEMPLATE_DATA   — the wiki cases, one entry per situation with a variant
//                                               per audience (captain / rider)
// Rendering library:v1 in their place breaks the cards, because the app places every case through
// `section.hub` and groups families from these derived entries.
//
// So this script rebuilds both files from `library:v1` in exactly the shape the app already reads.
// Anything the library does not carry (ati, url, auto, comp, full, fragment, enNew, …) is preserved
// from the previous snapshot by id, so a rebuild never drops a field the app relies on.
//
// Usage:
//   node scripts/build-dashboard-data.mjs --url https://bolt-support-templates.ahmedgamalhq.workers.dev \
//        --password-env BOLT_PASSWORD --out-dir /tmp/out
//   node scripts/build-dashboard-data.mjs --library library.json --prev-cases cases.js \
//        --prev-templates templates.js --out-dir /tmp/out
//
// Publish (the keys the Worker serves):
//   wrangler kv key put --namespace-id <id> "data:cases.js"     --path /tmp/out/cases.js
//   wrangler kv key put --namespace-id <id> "data:templates.js" --path /tmp/out/templates.js

import fs from "node:fs";
import path from "node:path";

function arg(name, fallback = null) {
  const i = process.argv.indexOf("--" + name);
  return i === -1 ? fallback : process.argv[i + 1];
}

function readWindowVar(text, name) {
  const start = text.indexOf("{", text.indexOf(name));
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error(`${name}: no JSON body`);
  return JSON.parse(text.slice(start, end + 1));
}

async function get(url, password, asJson = true) {
  const res = await fetch(url, { headers: password ? { "x-bolt-password": password } : {} });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return asJson ? await res.json() : await res.text();
}

const outDir = arg("out-dir");
if (!outDir) {
  console.error("missing --out-dir");
  process.exit(2);
}
fs.mkdirSync(outDir, { recursive: true });

const baseUrl = arg("url");
const password = arg("password-env") ? process.env[arg("password-env")] : arg("password");

async function loadLibrary() {
  if (arg("library")) return JSON.parse(fs.readFileSync(arg("library"), "utf8"));
  if (baseUrl) return await get(new URL("/api/library.json", baseUrl).href, password);
  throw new Error("need --library <file> or --url <worker url>");
}

async function loadPrev(kind, fileArg, key, varName) {
  if (arg(fileArg)) return readWindowVar(fs.readFileSync(arg(fileArg), "utf8"), varName);
  if (baseUrl) {
    try {
      return readWindowVar(await get(new URL(`/data/${key}`, baseUrl).href, password, false), varName);
    } catch (e) {
      console.error(`no previous ${key} (starting empty):`, e.message);
    }
  }
  return {};
}

const library = await loadLibrary();
if (!Array.isArray(library.cases) || !library.cases.length) throw new Error("library has no cases");

const prevCases = await loadPrev("cases", "prev-cases", "cases.js", "CASES_DATA");
const prevTpl = await loadPrev("templates", "prev-templates", "templates.js", "TEMPLATE_DATA");

const sectionName = new Map((library.sections || []).map((s) => [s.id, s.name]));
const sectionHub = new Map((library.sections || []).map((s) => [s.id, s.hub]));
const prevCaseById = new Map((prevCases.cases || []).map((c) => [c.id, c]));
const prevTplById = new Map((prevTpl.templates || []).map((t) => [t.id, t]));

const prevReply = new Map();
for (const c of prevCases.cases || []) for (const r of c.replies || []) prevReply.set(`${c.id}|${r.id}`, r);
for (const t of prevTpl.templates || []) {
  for (const [kind, v] of Object.entries(t.variants || {})) prevReply.set(`${t.id}|${t.id}-${kind}`, v);
}

const text = (v) => (typeof v === "string" ? v : v == null ? "" : String(v));

// Text of one reply, from the library with the previous snapshot as the fallback for missing pieces.
function replyText(r, old = {}) {
  const ready = r.ready || {};
  const original = r.original || {};
  let body = text(ready.m ?? old.body ?? "");
  let fem = text(ready.f ?? old.f ?? body);
  let en = text(ready.en ?? old.en ?? "");
  let enf = text(ready.enf ?? old.enf ?? en);
  const orig = text(original.m ?? old.orig ?? "");
  if (r.edited) {
    const em = text(r.edited.m ?? "");
    const ef = text(r.edited.f ?? "");
    const ee = text(r.edited.en ?? "");
    if (em) { body = em; fem = ef || em; }
    if (ee) { en = ee; enf = text(r.edited.enf ?? ee); }
  }
  return { body, f: fem, en, enf, orig };
}

function carryExtra(target, old) {
  for (const [k, v] of Object.entries(old || {})) if (!(k in target)) target[k] = v;
  return target;
}

// A case with more than one reply for the same audience is a staged flow (first contact,
// follow-up, outcome). The wiki snapshot shape (variants: one per audience) cannot carry the
// stages, so those cases are emitted as full cases instead, where the app renders every reply
// and its stage. Dropping them here is what made the library report replies it never showed.
function hasStages(c) {
  const byKind = {};
  for (const r of c.replies || []) byKind[r.kind] = (byKind[r.kind] || 0) + 1;
  return Object.values(byKind).some((n) => n > 1);
}

// ---------- data:cases.js (Word safety cases + staged wiki cases + anything the app treats as a full case) ----------
const caseSources = new Set(["word", "new", "custom"]);
const casesOut = [];
for (const c of library.cases) {
  if (!caseSources.has(c.source) && !hasStages(c)) continue;
  const old = prevCaseById.get(c.id) || {};
  const out = {
    id: c.id,
    section: c.section,
    sectionName: sectionName.get(c.section) || c.family_title || c.title || "",
    order: c.order ?? old.order ?? 0,
    title: c.title ?? old.title ?? "",
    caseLabel: old.caseLabel ?? (prevTplById.get(c.id) || {}).case ?? "",
    replies: (c.replies || []).map((r) => {
      const prev = prevReply.get(`${c.id}|${r.id}`) || {};
      const t = replyText(r, prev);
      return carryExtra({
        id: r.id,
        kind: r.kind ?? prev.kind ?? "",
        stage: r.stage ?? prev.stage ?? "",
        title: r.title ?? prev.title ?? "",
        body: t.body,
        f: t.f,
        orig: t.orig,
        fields: r.fields ?? prev.fields ?? [],
        comp: r.compensation ?? prev.comp ?? null,
        review: !!(r.review ?? prev.review),
        full: prev.full !== undefined ? prev.full : true,
        en: t.en,
        enf: t.enf,
        prov: r.prov ?? prev.prov ?? "src",
      }, prev);
    }),
  };
  carryExtra(out, old);
  casesOut.push(out);
}

const hubCases = {};
const sectionCases = {};
for (const c of library.cases) {
  const hub = sectionHub.get(c.section) || c.hub;
  if (hub) hubCases[hub] = (hubCases[hub] || 0) + 1;
  sectionCases[c.section] = (sectionCases[c.section] || 0) + 1;
}

const casesData = {
  counts: library.counts || { cases: library.cases.length, replies: library.cases.reduce((n, c) => n + c.replies.length, 0) },
  hub_cases: hubCases,
  section_cases: sectionCases,
  meta: {
    ...(prevCases.meta || {}),
    generated: new Date().toISOString().slice(0, 10),
    source: "library:v1",
    library_counts: library.counts || null,
  },
  sections: (library.sections || []).map((s) => ({ id: s.id, name: s.name, hub: s.hub, order: s.order ?? 0 })),
  cases: casesOut,
  hubs: (library.hubs || []).map((h) => ({ id: h.id, name: h.name, desc: h.desc || "", order: h.order ?? 0 })),
};

// ---------- data:templates.js (wiki cases, one entry with a variant per audience) ----------
const templatesOut = [];
for (const c of library.cases) {
  if (c.source !== "wiki") continue;
  if (hasStages(c)) continue; // emitted as a full case above, so its stages survive
  const old = prevTplById.get(c.id) || {};
  const variants = {};
  const kinds = [];
  // One variant per audience. A published reply (src/edit) always beats a pending draft for the
  // same audience; a draft is used only when it is the only text that audience has.
  const byKind = new Map();
  for (const r of c.replies || []) {
    const kind = r.kind;
    if (kind !== "captain" && kind !== "rider") continue;
    const rank = (x) => (x.prov === "src" || x.prov === "edit" ? 0 : x.prov === "ours" ? 1 : 2);
    const cur = byKind.get(kind);
    if (!cur || rank(r) < rank(cur) || (rank(r) === rank(cur) && (r.workflow_rank ?? 0) < (cur.workflow_rank ?? 0))) byKind.set(kind, r);
  }
  for (const [kind, r] of byKind) {
    kinds.push(kind);
    const prev = prevReply.get(`${c.id}|${r.id}`) || old.variants?.[kind] || {};
    const t = replyText(r, prev);
    variants[kind] = carryExtra({
      orig: t.orig,
      body: t.body,
      prov: r.prov ?? prev.prov ?? "src",
      f: t.f,
      full: prev.full !== undefined ? prev.full : true,
      en: t.en,
      enf: t.enf,
    }, prev);
  }
  if (!Object.keys(variants).length) continue;
  const audience = kinds.includes("captain") && kinds.includes("rider")
    ? "both (captain + rider)"
    : kinds.includes("captain") ? "captain" : "rider";
  const steps = c.procedure && Array.isArray(c.procedure.steps) ? c.procedure.steps : [];
  const out = carryExtra({
    id: c.id,
    title: c.title ?? old.title ?? "",
    case: old.case ?? (steps[1] || steps.join(" ") || ""),
    section: old.section ?? sectionName.get(c.section) ?? "",
    audience,
    safety: (sectionHub.get(c.section) || c.hub) === "hub-safety",
    sec: c.section,
    variants,
  }, old);
  templatesOut.push(out);
}

const templatesData = {
  meta: {
    ...(prevTpl.meta || {}),
    generated: new Date().toISOString().slice(0, 10),
    source: "library:v1",
    library_counts: library.counts || null,
  },
  templates: templatesOut,
};

function write(file, varName, data) {
  const json = JSON.stringify(data, null, 0).replace(/<\//g, "<\\/");
  const body = `/* ${varName} — generated from library:v1 by scripts/build-dashboard-data.mjs. Do not hand-edit. */\nwindow.${varName} =${json};\n`;
  fs.writeFileSync(path.join(outDir, file), body);
  return body.length;
}

const casesBytes = write("cases.js", "CASES_DATA", casesData);
const tplBytes = write("templates.js", "TEMPLATE_DATA", templatesData);

const perHub = hubCases;
console.log(JSON.stringify({
  library_counts: library.counts || null,
  cases_file: { cases: casesData.cases.length, replies: casesData.cases.reduce((n, c) => n + c.replies.length, 0), bytes: casesBytes },
  templates_file: { templates: templatesData.templates.length, bytes: tplBytes },
  rendered_cases: casesData.cases.length + templatesData.templates.length,
  per_hub: perHub,
}, null, 2));
