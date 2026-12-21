'use strict';
/*
  الحذف في الداشبورد = أرشفة:
  - الكيس المؤرشف بيتشال من الكروت ومن التصدير، ويفضل في المخزن بتاريخه.
  - الحماية في المزامنة بتسمح باختفاء ردود الكيسات المؤرشفة بس، وأي اختفاء تاني يوقفها.
  - «حذف نهائي» مش الزر الافتراضي، والزرار الأساسي اسمه «أرشف الكيس».
*/
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
const worker = fs.readFileSync(path.join(__dirname, '../src/worker.js'), 'utf8');

test('archived replies are the only disappearance the guard allows', () => {
  const start = app.indexOf('  function archivedReplyIds(store) {');
  const end = app.indexOf('\n  }', start) + 4;
  assert.ok(start > 0 && end > start);
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(app.slice(start, end) + '\nthis.archivedReplyIds = archivedReplyIds;', ctx);
  const store = { custom: [
    { id: 'a', archived: true, replies: [{ id: 'a-r1' }, { id: 'a-r2' }] },
    { id: 'b', replies: [{ id: 'b-r1' }] }
  ] };
  const ids = ctx.archivedReplyIds(store);
  assert.deepEqual([...ids].sort(), ['a-r1', 'a-r2']);
});

test('the archive button is the default, permanent delete is separate', () => {
  assert.match(html, /id="del-btn" hidden>أرشف الكيس</);
  assert.match(html, /id="purge-btn" hidden>حذف نهائي</);
  assert.match(app, /archivedReplyIds\(state\.store\)/);
  assert.match(app, /if\(c\.archived\)\{ state\.archivedCases\.push\(\{ \.\.\.c, custom: true \}\); continue; \}/);
});

test('the worker keeps the archive marker in the store', () => {
  assert.match(worker, /archived: c\.archived === true/);
  assert.match(worker, /archivedAt:/);
});

test('the automatic publish lets archived replies leave the library', () => {
  const at = app.indexOf('const blocked = drop.dropped.filter((id) => !archived.has(id));');
  assert.ok(at > 0, 'pushLibrary must filter the drop list by archived replies');
  assert.match(app, /const archived = archivedReplyIds\(state\.store\);/);
  assert.match(app, /fmtNum\(blocked\.length\)/);
  // the sync button keeps its own allowance for the same archived replies
  assert.match(app, /for\(const id of archivedReplyIds\(state\.store\)\)allowedArchive\.add\(id\);/);
});

test('the archived list is reachable and offers restore and permanent delete', () => {
  assert.match(html, /id="archived-btn"/);
  assert.match(html, /id="view-archived"/);
  assert.match(html, /id="archived-list"/);
  assert.match(app, /function renderArchived\(\)/);
  assert.match(app, /textContent = "رجّع للمكتبة"/);
  assert.match(app, /textContent = "احذف نهائي"/);
  // restore clears the marker so the next sync puts the case back in the library
  assert.match(app, /delete entry\.archived;/);
  assert.match(app, /delete entry\.archivedAt;/);
  // permanent delete asks first
  assert.match(app, /if \(!window\.confirm\("حذف نهائي للكيس «"/);
});

test('permanent delete is written to the audit log', () => {
  const start = app.indexOf('  function auditEntry(log, entry) {');
  const end = app.indexOf('\n  }', start) + 4;
  assert.ok(start > 0 && end > start);
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(app.slice(start, end) + '\nthis.auditEntry = auditEntry;', ctx);
  const first = ctx.auditEntry(undefined, { at: '2026-12-20T13:00:00Z', by: 'owner', action: 'purge-archived', id: 'c1', title: 'كيس', section: 'lost' });
  assert.equal(first.length, 1);
  const second = ctx.auditEntry(first, { at: '2026-12-20T14:00:00Z', by: 'owner', action: 'purge-archived', id: 'c2', title: 'كيس ٢', section: 'lost' });
  assert.equal(JSON.stringify(second.map((x) => x.id)), '["c2","c1"]'); // newest first
  let big = [];
  for (let i = 0; i < 260; i++) big = ctx.auditEntry(big, { at: '2026-12-20T14:00:00Z', by: 'owner', action: 'purge-archived', id: 'c' + i, title: '', section: '' });
  assert.equal(big.length, 200); // capped
  assert.equal(big[0].id, 'c259');
});

test('the store keeps the audit log and the archived marker survives a save', () => {
  assert.match(worker, /audit: \[\]/);
  assert.match(worker, /out\.audit = aud\.slice\(0, 200\)/);
  assert.match(app, /audit: state\.store\.audit \|\| \[\]/);
});

test('a purge that the server did not log says so instead of claiming it was logged', () => {
  assert.match(app, /const logged = \(state\.store\.audit \|\| \[\]\)\.some/);
  assert.match(app, /لكن سجل الحذف مش اتحفظ على السيرفر/);
});

test('the store read returns the audit log it saved', () => {
  assert.match(worker, /audit: Array\.isArray\(s\.audit\) \? s\.audit : \[\]/);
  assert.match(app, /audit: \(s && Array\.isArray\(s\.audit\)\) \? s\.audit : \[\]/);
});

test('the review counter splits owner decisions from dashboard reviews', () => {
  assert.match(app, /function needsOwnerDecision\(r\) \{ return !!\(r && r\.review === true\); \}/);
  assert.match(app, /\(r\.enNew && !approved\)/);
  assert.match(app, /function reviewQueueSplit\(\)/);
  assert.match(app, /محتاجين قرار أحمد/);
  assert.match(app, /if \(needsOwnerDecision\(r\)\) decision\++; else mine\++;/);
});

test('dead drafts whose replies already live in the library are not exported', () => {
  assert.match(app, /const libReplyIds = new Set\(\);/);
  assert.match(app, /if \(\(c\.replies \|\| \[\]\)\.length && c\.replies\.every\(\(r\) => libReplyIds\.has\(r\.id\)\)\) continue;/);
});

test('the counters read their numbers from the published library, not the generated file', () => {
  assert.match(app, /const lib = await api\("\/api\/library\.json"\);/);
  assert.match(app, /state\.publishedCounts = \{ cases: lib\.cases\.length, replies: lib\.cases\.reduce/);
  assert.match(app, /state\.libCounts = state\.publishedCounts \|\| data\.counts \|\| null;/);
});
