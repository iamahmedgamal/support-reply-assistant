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
  assert.match(app, /if\(c\.archived\)continue;/);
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
