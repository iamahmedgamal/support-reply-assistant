// Builds the app's safety module (window.SAFETY_DATA) from library:v1.
//
// The desktop app does not read library:v1 directly: it ships one file,
// `data_safety.js`, holding the whole safety section. That file used to be
// hand-written, so it drifted from the dashboard (32 replies differed, 11 were
// missing on 19 Dec 2026). This script makes it a derived artefact.
//
// Usage:
//   node scripts/build-safety-module.mjs --library library.json --out data_safety.js
//   node scripts/build-safety-module.mjs --url https://bolt-support-templates.ahmedgamalhq.workers.dev --password-env BOLT_PASSWORD --out data_safety.js
//   node scripts/build-safety-module.mjs ... --check existing-data_safety.js   (exit 1 when they differ)

import fs from "node:fs";

function arg(name, fallback = null) {
  const i = process.argv.indexOf("--" + name);
  return i === -1 ? fallback : process.argv[i + 1];
}

async function get(url, password) {
  const res = await fetch(url, { headers: password ? { "x-bolt-password": password } : {} });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return await res.json();
}

const library = arg("library")
  ? JSON.parse(fs.readFileSync(arg("library"), "utf8"))
  : await get(new URL("/api/library.json", arg("url")).href, arg("password-env") ? process.env[arg("password-env")] : arg("password"));

const sectionName = new Map((library.sections || []).map((s) => [s.id, s.name]));
const hubOf = new Map((library.sections || []).map((s) => [s.id, s.hub]));

const templates = [];
for (const c of library.cases || []) {
  if ((sectionName.get(c.section), hubOf.get(c.section)) !== "hub-safety") continue;
  for (const r of c.replies || []) {
    const ready = r.ready || {};
    const original = r.original || {};
    const body = ready.m || "";
    if (!body) continue;
    templates.push({
      id: r.id,
      title: r.title || c.title || "",
      section: sectionName.get(c.section) || "",
      audience: r.kind || "",
      stage: r.stage || "",
      full: true,
      fields: r.fields || [],
      variants: { [r.kind || "rider"]: { body, f: ready.f || body, orig: original.m || "" } },
    });
  }
}

const out = {
  meta: {
    module: "safety",
    version: 3,
    generated: new Date().toISOString().slice(0, 10),
    source: "library:v1",
    title: "مكتبة ردود فريق السلامة - بولت السعودية",
    counts: { cases: (library.cases || []).length, templates: templates.length },
  },
  templates,
};

const text = `/* SAFETY MODULE — generated from library:v1 by scripts/build-safety-module.mjs. Do not hand-edit.
   The whole safety section lives in this one file. Replacing this file replaces the section.
   Shape: {meta, templates:[{id,title,section,audience,full,fields,variants:{rider|captain:{body,f,orig}},comp?}]} */
window.SAFETY_DATA =${JSON.stringify(out)};
`;

const outPath = arg("out");
if (outPath) fs.writeFileSync(outPath, text);
console.log(`templates: ${templates.length} | bytes: ${text.length}`);

const checkPath = arg("check");
if (checkPath) {
  const cur = fs.readFileSync(checkPath, "utf8");
  const body = (s) => s.slice(s.indexOf("=") + 1).trim().replace(/;\s*$/, "");
  let same = false;
  try {
    same = JSON.stringify(JSON.parse(body(cur)).templates) === JSON.stringify(out.templates);
  } catch {
    same = false;
  }
  if (!same) {
    console.error(`CHECK FAILED: ${checkPath} does not match library:v1`);
    process.exit(1);
  }
  console.log(`CHECK OK: ${checkPath} matches library:v1`);
}
