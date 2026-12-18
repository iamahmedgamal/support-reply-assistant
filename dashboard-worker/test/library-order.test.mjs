import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/*
  ترتيب المكتبة كما بيظهر في الداشبورد.

  الداشبورد بيرتّب الحالات بـ (ترتيب القسم → family_rank → order).
  عشان يبقى العرض مستقر لازم:
    1. مفيش عائلتين في نفس القسم بنفس family_rank (وإلا بيتلخبطوا مع بعض).
    2. مفيش حالتين في نفس العائلة بنفس order (وإلا الترتيب بينهم عشوائي).
    3. كل حالة قسمها موجود، والأقسام بترتيبها من غير تكرار.

  المصدر: LIBRARY_JSON=/path/to/library.json أو BOLT_PASSWORD=... (من /api/library.json).
*/
const WORKER = process.env.BOLT_WORKER_URL || 'https://bolt-support-templates.ahmedgamalhq.workers.dev';

async function loadLibrary() {
  if (process.env.LIBRARY_JSON) return JSON.parse(fs.readFileSync(process.env.LIBRARY_JSON, 'utf8'));
  if (process.env.BOLT_PASSWORD) {
    const res = await fetch(`${WORKER}/api/library.json`, { headers: { 'x-bolt-password': process.env.BOLT_PASSWORD } });
    if (!res.ok) throw new Error(`library -> HTTP ${res.status}`);
    return await res.json();
  }
  return null;
}

const lib = await loadLibrary();
const skip = lib ? false : 'محتاج LIBRARY_JSON أو BOLT_PASSWORD';

test('مفيش عائلتين في نفس القسم بنفس family_rank', { skip }, () => {
  const bySection = new Map();
  for (const c of lib.cases) {
    if (!bySection.has(c.section)) bySection.set(c.section, new Map());
    const families = bySection.get(c.section);
    const family = c.family_id || c.id;
    if (!families.has(family)) families.set(family, Number(c.family_rank) || 0);
  }
  const problems = [];
  for (const [section, families] of bySection) {
    const seen = new Map();
    for (const [family, rank] of families) {
      if (!seen.has(rank)) seen.set(rank, []);
      seen.get(rank).push(family);
    }
    for (const [rank, list] of seen) {
      if (list.length > 1) problems.push(`القسم ${section}: العائلات ${list.join(' + ')} كلها family_rank = ${rank}`);
    }
  }
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('مفيش حالتين في نفس العائلة بنفس order', { skip }, () => {
  const byFamily = new Map();
  for (const c of lib.cases) {
    const family = c.family_id || c.id;
    if (!byFamily.has(family)) byFamily.set(family, []);
    byFamily.get(family).push({ id: c.id, order: Number(c.order) || 0 });
  }
  const problems = [];
  for (const [family, list] of byFamily) {
    const seen = new Map();
    for (const item of list) {
      if (!seen.has(item.order)) seen.set(item.order, []);
      seen.get(item.order).push(item.id);
    }
    for (const [order, ids] of seen) {
      if (ids.length > 1) problems.push(`العائلة ${family}: ${ids.join(' + ')} كلهم order = ${order}`);
    }
  }
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('كل حالة ليها قسم موجود، والأقسام بترتيبها من غير تكرار', { skip }, () => {
  const ids = new Set((lib.sections || []).map((s) => s.id));
  for (const c of lib.cases) {
    assert.ok(ids.has(c.section), `الحالة ${c.id} قسمها "${c.section}" مش موجود في قايمة الأقسام`);
  }
  const orders = (lib.sections || []).map((s) => Number(s.order) || 0);
  assert.equal(new Set(orders).size, orders.length, `فيه أكتر من قسم بنفس ترتيب القسم: ${orders.join(', ')}`);
  assert.deepEqual(orders, [...orders].sort((a, b) => a - b), 'ترتيب الأقسام مش تصاعدي');
});
