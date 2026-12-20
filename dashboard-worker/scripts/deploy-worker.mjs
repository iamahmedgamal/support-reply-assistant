// The only way to deploy the Worker.
//
// Two agents deploying this Worker directly with `wrangler deploy` shipped an
// old 512 KB save limit on 19 Dec 2026 and broke every dashboard save for a
// while. This script makes that mistake impossible: it refuses to deploy a
// build whose limit is not 8 MB, and it verifies the deployed script and a real
// save afterwards. Any failure exits non-zero and prints FAILED.
//
// Usage: npm run deploy:worker        (from dashboard-worker/)
//        VERIFY_ONLY=1 npm run deploy:worker   (فحص الحي بدون نشر)
// Env:   CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, BOLT_PASSWORD

import { execFileSync } from "node:child_process";
import fs from "node:fs";

const MIN_LIMIT = 8 * 1024 * 1024;
const SCRIPT = "bolt-support-templates";
const ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID;
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const BASE = "https://bolt-support-templates.ahmedgamalhq.workers.dev";

const fail = (msg) => {
  console.error("FAILED: " + msg);
  process.exit(1);
};

if (!TOKEN) fail("CLOUDFLARE_API_TOKEN مش موجود في البيئة");
if (!ACCOUNT) fail("CLOUDFLARE_ACCOUNT_ID مش موجود في البيئة");

// 1) clean checkout of the release branch
let branch = "";
try {
  branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], { encoding: "utf8" }).trim();
  const dirty = execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim();
  if (dirty) fail("فيه تغييرات محلية مش متكومتة — كومتها أو ارجعها الأول");
  const token = process.env.GIT_TOKEN;
  const remote = token
    ? execFileSync("git", ["remote", "get-url", "origin"], { encoding: "utf8" }).trim().replace("https://", `https://x-access-token:${token}@`)
    : "origin";
  execFileSync("git", ["fetch", remote, branch], { encoding: "utf8", stdio: "pipe" });
  const behind = execFileSync("git", ["rev-list", "--count", "HEAD..FETCH_HEAD"], { encoding: "utf8" }).trim();
  if (behind !== "0") fail(`الفرع ${branch} متأخر بـ${behind} كوميت عن الريموت — اعمل git pull الأول`);
} catch (e) {
  fail("مش قادر أتحقق من حالة git (محتاج GIT_TOKEN أو credentials متظبطة): " + String(e.message || e).split("\n")[0]);
}

// 2) the limit in the code we are about to ship
const src = fs.readFileSync("src/worker.js", "utf8");
const m = src.match(/MAX_STORE_BYTES\s*=\s*([^;]+);/);
if (!m) fail("مش لاقي MAX_STORE_BYTES في src/worker.js");
const expr = m[1].trim();
const value = /^\d+\s*\*\s*\d+\s*\*\s*\d+$/.test(expr) ? expr.split("*").map((x) => Number(x.trim())).reduce((a, b) => a * b, 1) : Number(expr);
if (!(value >= MIN_LIMIT)) fail(`حد الحفظ في الكود ${value} بايت، لازم ${MIN_LIMIT} على الأقل (${expr})`);

// 3) deploy
const verifyOnly = String(process.env.VERIFY_ONLY || "") === "1";
if (verifyOnly) {
  console.log(`VERIFY_ONLY: مش بنشر · بنفحص الحي بس · ${branch} · MAX_STORE_BYTES=${expr}`);
} else {
  console.log(`deploying ${branch} · MAX_STORE_BYTES=${expr}`);
  try {
    execFileSync("npx", ["--yes", "wrangler@4", "deploy"], { stdio: "inherit", env: process.env });
  } catch {
    fail("wrangler deploy فشل");
  }
}

const cf = (path) =>
  fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}${path}`, { headers: { authorization: "Bearer " + TOKEN } }).then((r) => r.text());

// 4) read back the deployed script
await new Promise((r) => setTimeout(r, 4000));
const deployed = await cf(`/workers/scripts/${SCRIPT}`);
const dm = deployed.match(/MAX_STORE_BYTES\s*=\s*([^;]+);/);
if (!dm) fail("مش لاقي MAX_STORE_BYTES في السكربت المنشور");
const dval = /^\d+\s*\*\s*\d+\s*\*\s*\d+$/.test(dm[1].trim()) ? dm[1].split("*").map((x) => Number(x.trim())).reduce((a, b) => a * b, 1) : Number(dm[1].trim());
if (!(dval >= MIN_LIMIT)) fail(`السكربت المنشور حدّه ${dval} بايت مش ${MIN_LIMIT}`);
if (!/limit:\s*MAX_STORE_BYTES/.test(deployed)) fail("السكربت المنشور بيرجع 413 من غير size/limit — الواجهة مش هتقدر تقول السبب");
console.log(`deployed limit ok: ${dm[1].trim()}`);

// 5) a real save must come back 200 (لو كلمة السر مش موجودة، منقفش النشر —
// بنكمّل بالفحص اللي مش محتاج تسجيل دخول، وبنقول بوضوح إن الحفظ التجريبي اتخطى)
const pw = process.env.BOLT_PASSWORD;
if (!pw) {
  console.log("تحذير: BOLT_PASSWORD مش موجود — الحفظ التجريبي وقراءة مكتبة ويندوز اتخطّوا.");
  console.log(verifyOnly
    ? "OK: live limit verified, 413 contract verified (save test skipped: no BOLT_PASSWORD)"
    : "OK: deployed, limit verified, 413 contract verified (save test skipped: no BOLT_PASSWORD)");
  process.exit(0);
}
const login = await fetch(BASE + "/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: pw }) });
if (login.status !== 200) fail("login فشل " + login.status);
const cookie = (login.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
const got = await fetch(BASE + "/api/store", { headers: { cookie } });
if (got.status !== 200) fail("قراءة المخزن فشلت " + got.status);
const store = await got.json();
store.baseUpdated = store.updated;
const put = await fetch(BASE + "/api/store", { method: "PUT", headers: { "content-type": "application/json", cookie }, body: JSON.stringify(store) });
if (put.status !== 200) fail("الحفظ التجريبي رجع " + put.status + " " + (await put.text()).slice(0, 120));

// 6) the published library the Windows app downloads must read back
const lib = await fetch(BASE + "/api/library.json", { headers: { cookie } });
if (lib.status !== 200) fail("مكتبة ويندوز المنشورة مش مقروءة: " + lib.status);
const libJson = await lib.json().catch(() => null);
const libReplies = libJson && Array.isArray(libJson.cases) ? libJson.cases.reduce((a, c) => a + (c.replies || []).length, 0) : 0;
if (!libReplies) fail("مكتبة ويندوز المنشورة فاضية");
console.log(`published library ok: ${libJson.cases.length} كيس · ${libReplies} رد`);

console.log(verifyOnly
  ? "OK: live limit verified, test save returned 200, published library readable (no deploy)"
  : "OK: deployed, limit verified, test save returned 200, published library readable");
