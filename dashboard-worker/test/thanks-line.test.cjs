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
const consts=src.slice(src.indexOf('  const GREET_RE'),src.indexOf('  function ensureThanks('));
const ctx={};
vm.createContext(ctx);
vm.runInContext(consts+'\n'+slice('ensureThanks')+'\nthis.fix=ensureThanks;',ctx);
const fix=ctx.fix;

test('a framed reply without the thanks line gets it, right after the intro',()=>{
  const t='حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق بولت.\nأعتذر عن الإزعاج.';
  assert.equal(fix(t),'حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق بولت.\nشكرًا لتواصلك معي.\nأعتذر عن الإزعاج.');
});

test('an apology or notice that starts without a greeting is left alone',()=>{
  const t='أعتذر عن سوء تصرف العميل. فريق بولت';
  assert.equal(fix(t),t);
});

test('a reply that already thanks is not given a second thanks line',()=>{
  for(const s of ['شكرًا لتواصلك معي.','شكراً لك على التواصل معنا.','شكرا لتواصلك معي']){
    const t='حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق بولت.\n'+s+'\nالمتن.';
    assert.equal(fix(t),t,s);
  }
});

test('a greeting without an intro is left alone',()=>{
  const t='حياك الله {{اسم العميل}}،\nيؤسفني ما وصفته في بلاغك.';
  assert.equal(fix(t),t);
});

test('the thanks line lands after the intro even with a blank line under it',()=>{
  const t='حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق بولت.\n\nالمتن.';
  assert.equal(fix(t),'حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق بولت.\nشكرًا لتواصلك معي.\n\nالمتن.');
});

test('the rest of the reply is untouched',()=>{
  const t='حياك الله شريكنا {{اسم العميل}}،\nهذا أحمد من فريق بولت للسلامة.\n\nأود إبلاغك بأن الحساب معلّق.\n\nتشرفت بخدمتك،\nفريق بولت للسلامة';
  const out=fix(t);
  assert.ok(out.includes('هذا أحمد من فريق بولت للسلامة.\nشكرًا لتواصلك معي.'));
  assert.ok(out.endsWith('تشرفت بخدمتك،\nفريق بولت للسلامة'));
});
