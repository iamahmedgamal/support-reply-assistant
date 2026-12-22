'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync('/tmp/sra/dashboard-worker/public/app.js','utf8');
const start=src.indexOf('  function fixBrokenPlaceholders(');
const end=src.indexOf('\n  }',start)+4;
const ctx={};vm.createContext(ctx);
vm.runInContext(src.slice(start,end)+'\nthis.fix=fixBrokenPlaceholders;',ctx);
const fix=ctx.fix;
test('an empty duration becomes a real placeholder',()=>{
  assert.equal(fix('سيتم حظر حسابك لمدة () لهذا السبب'),'سيتم حظر حسابك لمدة {{المدة}} لهذا السبب');
});
test('the fake date becomes a placeholder',()=>{
  assert.equal(fix('رحلة بتاريخ 00/00/2025'),'رحلة بتاريخ {{التاريخ}}');
  assert.equal(fix('رحلة بتاريخ (اذكر التاريخ)'),'رحلة بتاريخ {{التاريخ}}');
});
test('a repeated accused-party token is collapsed',()=>{
  assert.equal(fix('[اسم الطرف المتهم] [اسم الطرف المتهم] قام بـ…'),'[اسم الطرف المتهم] قام بـ…');
});
test('text with nothing broken is returned unchanged',()=>{
  const t='حياك الله شريكنا {{اسم العميل}}،\nتم إبلاغي بالحادث.';
  assert.equal(fix(t),t);
});
