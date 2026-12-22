'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
function slice(name){
  const start=src.indexOf('  function '+name+'(');
  if(start<0) throw new Error('missing '+name);
  const end=src.indexOf('\n  }',start)+4;
  return src.slice(start,end);
}
const ctx={};
vm.createContext(ctx);
vm.runInContext(slice('fixEnglish')+'\nthis.fix=fixEnglish;',ctx);
const fix=ctx.fix;

test('Hello becomes Dear',()=>{
  assert.equal(fix('Hello {{اسم العميل}},\nThis is Ahmed.'),'Dear {{اسم العميل}},\nThis is Ahmed.');
  assert.equal(fix('Hello,\nThis is Ahmed.'),'Dear,\nThis is Ahmed.');
});

test('Kind regards becomes Best regards',()=>{
  assert.equal(fix('Body.\n\nKind regards,\nBolt Safety Team'),'Body.\n\nBest regards,\nBolt Safety Team');
});

test('text that already follows the rule is untouched',()=>{
  const t='Dear {{اسم العميل}},\nThank you.\n\nBest regards,\nBolt Team';
  assert.equal(fix(t),t);
});

test('a Hello in the middle of a reply is not touched',()=>{
  const t='Dear {{اسم العميل}},\nI said Hello to the driver.\n\nBest regards,';
  assert.equal(fix(t),t);
});

test('empty and null are safe',()=>{
  assert.equal(fix(''),'');
  assert.equal(fix(null),'');
});
