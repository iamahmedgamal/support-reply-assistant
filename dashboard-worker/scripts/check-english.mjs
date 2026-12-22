#!/usr/bin/env node
// Guard for the English side of the library.
//
// The published library is built in the browser, so a defect in the English frame
// reaches every reply at once (764 replies once said "This is أحمد"). This script
// checks a published library for the four defects that must never come back:
//   1. an Arabic letter inside an English reply (outside the {{…}} placeholder)
//   2. a sentence that starts with a lowercase letter
//   3. a mixed voice: "This is [name]" together with we/our/us
//   4. a second "Dear …" greeting in the same reply
//
// Usage:
//   node scripts/check-english.mjs --url https://… --password-env BOLT_PASSWORD
//   node scripts/check-english.mjs --library library.json
// Exit code 1 when anything is found, so it can gate a publish.

import fs from "node:fs";

export function englishViolations(replies) {
  const out = [];
  for (const r of replies || []) {
    const t = String((r.ready && r.ready.en) || "");
    if (!t.trim()) continue;
    const bare = t.replace(/\{\{[^}]*\}\}/g, "");
    const add = (kind) => out.push({ id: r.id, kind });
    /* كلمات عربية مقصودة: أوامر SMS اللي العميل بيبعتها للمشغل زي ما هي. مش ترجمة ناقصة. */
    const ALLOWED_ARABIC = /^(استمرار|تفعيل|إلغاء)$/;
    const arabicLeft = (bare.match(/[\u0600-\u06FF]+/g) || []).filter((w) => !ALLOWED_ARABIC.test(w));
    if (arabicLeft.length) add("arabic");
    if (/(^|[.!?]\s+|\n\s*)[a-z]/.test(t.replace(/^[^a-zA-Z]*/, ""))) add("lowercase");
    if (/This is\s+\S+/.test(t) && /\b(we|our|us)\b|we.re/i.test(t)) add("mixed-voice");
    if ((t.match(/^\s*Dear\b/gim) || []).length > 1) add("double-greeting");
  }
  return out;
}

function arg(name, fallback = null) {
  const i = process.argv.indexOf("--" + name);
  return i === -1 ? fallback : process.argv[i + 1];
}

const isMain = process.argv[1] && process.argv[1].endsWith("check-english.mjs");
if (isMain) {
  const url = arg("url");
  const password = arg("password-env") ? process.env[arg("password-env")] : arg("password");
  let lib;
  if (arg("library")) lib = JSON.parse(fs.readFileSync(arg("library"), "utf8"));
  else if (url) {
    const res = await fetch(new URL("/api/library.json", url).href, { headers: password ? { "x-bolt-password": password } : {} });
    if (!res.ok) { console.error(`library.json -> HTTP ${res.status}`); process.exit(2); }
    lib = await res.json();
  } else { console.error("need --url <worker> or --library <file>"); process.exit(2); }
  const replies = (lib.cases || []).flatMap((c) => c.replies || []);
  const bad = englishViolations(replies);
  const byKind = bad.reduce((m, v) => ({ ...m, [v.kind]: (m[v.kind] || 0) + 1 }), {});
  if (!bad.length) { console.log(`ok · ${replies.length} replies · no English defects`); process.exit(0); }
  console.error(`english defects: ${JSON.stringify(byKind)}`);
  for (const v of bad.slice(0, 20)) console.error(`  ${v.kind}  ${v.id}`);
  process.exit(1);
}
