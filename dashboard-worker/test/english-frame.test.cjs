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

test('duplicate thanks line is dropped when the frame already thanked',()=>{
  const t="Dear {{اسم العميل}},\nThis is Ahmed from the Bolt team.\nThank you for contacting me.\n\nI'm glad you contacted me. You have been unsubscribed from all Bolt marketing messages.\n\nBest regards,\nBolt Support Team";
  const out=fix(t);
  assert.ok(!/glad you contacted me/i.test(out),'duplicate glad line must go');
  assert.ok(/You have been unsubscribed/.test(out));
  assert.ok(/Thank you for contacting me\./.test(out));
});

test('one voice: a personal intro never switches to we/our/us',()=>{
  const out=fix("Dear {{اسم العميل}},\nThis is Ahmed from the Bolt team.\n\nwe're glad to help. Our team reviewed your trip and we will call you.");
  assert.ok(!/\bwe\b|\bour\b|\bus\b|we're/i.test(out),"no plural voice next to a personal intro: "+out);
  assert.ok(/I'm glad to help/.test(out));
  assert.ok(/My team reviewed/.test(out));
});

test('every sentence starts with a capital letter',()=>{
  assert.equal(fix("Dear {{اسم العميل}},\nBody one. body two. body three."),"Dear {{اسم العميل}},\nBody one. Body two. Body three.");
});

test('no space before punctuation',()=>{
  assert.equal(fix("Dear {{اسم العميل}},\nBody text , with a comma ."),"Dear {{اسم العميل}},\nBody text, with a comma.");
});

test('an Arabic quoted phrase keeps only its English gloss',()=>{
  const out=fix('If you agree, reply: “أوافق على المشاركة” (I agree to share).');
  assert.ok(!/[\u0600-\u06FF]/.test(out.replace(/\{\{[^}]*\}\}/g,'')),'no Arabic left: '+out);
  assert.ok(/“I agree to share”/.test(out),out);
});

test('a second Dear line and a stray Return line are dropped',()=>{
  const out=fix('Dear {{اسم العميل}},\nThis is Ahmed.\n\nReturn\n\nDear {{اسم العميل}},\n\nThank you for submitting your request.');
  assert.equal((out.match(/^\s*Dear\b/gim)||[]).length,1,'one greeting only: '+out);
  assert.ok(!/^\s*Return\s*$/m.test(out));
  assert.ok(/Thank you for submitting your request/.test(out));
});

test('a reply with a personal intro never keeps an Arabic letter',()=>{
  const out=fix('Dear {{اسم العميل}},\nThis is أحمد from the Bolt team.\nThank you.');
  assert.ok(!/[\u0600-\u06FF]/.test(out.replace(/\{\{[^}]*\}\}/g,'')),out);
});

test('the card shows the same English as the published library',()=>{
  // enFor() runs the published-text rules, so a card can never show «Hello» or the doubled thank-you
  const src=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
  const i=src.indexOf('function enFor(');
  const body=src.slice(i,src.indexOf('\n  }',i));
  assert.ok(/fixEnglish\(withAgentEn\(out\)\)/.test(body),'enFor must run fixEnglish(withAgentEn(out))');
});

test('employeeVoice never turns English into plural',()=>{
  const src2=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
  const start=src2.indexOf('function employeeVoice(');
  const body=src2.slice(start,src2.indexOf('\n}',start));
  const code=body.replace(/\/\*[\s\S]*?\*\//g,'').split('\n').filter(l=>!l.trim().startsWith('//')).join('\n');
  assert.ok(!/we're|"we"|"our"|"us"/.test(code),'no English plural rewrite inside employeeVoice');
});
