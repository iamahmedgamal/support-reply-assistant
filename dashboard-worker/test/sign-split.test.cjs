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
const consts=src.slice(src.indexOf('  const SIGN_BOLT'),src.indexOf('  function normalizeSign('));
const ctx={};
vm.createContext(ctx);
vm.runInContext(consts+'\n'+slice('normalizeSign')+'\nthis.fix=normalizeSign;',ctx);
const fix=ctx.fix;

const body=(sign)=>'حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق بولت.\nشكرًا لتواصلك معي.\n\nتشرفت بخدمتك،\n'+sign;

test('safety case signs «فريق بولت للسلامة» even when the text says «فريق بولت»',()=>{
  const out=fix(body('فريق بولت'),true);
  assert.equal(out.split('\n').pop(),'فريق بولت للسلامة');
  assert.ok(out.includes('معك أحمد من فريق بولت للسلامة.'),'the intro follows the case type too');
  assert.ok(out.includes('شكرًا لتواصلك معي.'),'the rest of the reply is untouched');
});

test('a safety sign with a stray period is normalised to the exact wording',()=>{
  assert.equal(fix(body('فريق بولت للسلامة.'),true).split('\n').pop(),'فريق بولت للسلامة');
});

test('old safety wordings become the exact safety sign',()=>{
  for(const s of ['فريق السلامة - بولت','فريق السلامة – بولت','فريق السلامة بولت','فريق السلامة في Bolt.','فريق بولت للسلام.']){
    assert.equal(fix(body(s),true).split('\n').pop(),'فريق بولت للسلامة',s);
  }
});

test('a non-safety case that carries the safety sign is corrected to «فريق بولت»',()=>{
  assert.equal(fix(body('فريق بولت للسلامة'),false).split('\n').pop(),'فريق بولت');
});

test('correct signs are left exactly as they are',()=>{
  const nonSafety='حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق بولت.\nشكرًا لتواصلك معي.\n\nتشرفت بخدمتك،\nفريق بولت';
  const safety='حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق بولت للسلامة.\nشكرًا لتواصلك معي.\n\nتشرفت بخدمتك،\nفريق بولت للسلامة';
  assert.equal(fix(nonSafety,false),nonSafety);
  assert.equal(fix(safety,true),safety);
});

test('a closing that is a sentence, not a signature, is never touched',()=>{
  const t='حياك الله عزيزي {{اسم العميل}}،\nشكرًا لتواصلك معي.\n\nأعتذر عن الإزعاج الذي واجهته.';
  assert.equal(fix(t,true),t);
  assert.equal(fix(t,false),t);
});

test('trailing blank lines and the rest of the text survive',()=>{
  const t=body('فريق بولت')+'\n\n';
  const out=fix(t,true);
  assert.ok(out.endsWith('\n\n'));
  assert.equal(out.split('\n').filter(Boolean).pop(),'فريق بولت للسلامة');
});

test('empty text is returned unchanged',()=>{
  assert.equal(fix('',true),'');
  assert.equal(fix(null,false),null);
});

test('the intro follows the case type: safety says «من فريق بولت للسلامة»',()=>{
  const t='حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق السلامة.\nشكرًا لتواصلك معي.\n\nتشرفت بخدمتك،\nفريق بولت للسلامة';
  const out=fix(t,true);
  assert.ok(out.includes('معك أحمد من فريق بولت للسلامة.'),out);
  assert.equal(out.split('\n').pop(),'فريق بولت للسلامة');
});

test('a non-safety case with a safety intro is corrected to «من فريق بولت»',()=>{
  const t='حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق السلامة.\nشكرًا لتواصلك معي.\n\nتشرفت بخدمتك،\nفريق بولت';
  const out=fix(t,false);
  assert.ok(out.includes('معك أحمد من فريق بولت.'),out);
  assert.ok(!out.includes('فريق السلامة'),out);
});

test('the intro keeps its own punctuation and the rest of the reply is untouched',()=>{
  const t='حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق بولت للسلامة.\nشكرًا لتواصلك معي.\n\nتشرفت بخدمتك،\nفريق بولت للسلامة';
  assert.equal(fix(t,true),t);
});

test('an apology with no signature gets «فريق بولت» appended and its wording is untouched',()=>{
  const t='حياك الله عزيزي {{اسم العميل}}،\nشكرًا لتواصلك معي.\n\nأعتذر عن الإزعاج الذي واجهته.';
  const out=fix(t,false,true);
  assert.equal(out,t+'\nفريق بولت');
});

test('without addSign a reply with no signature stays exactly as it is',()=>{
  const t='حياك الله عزيزي {{اسم العميل}}،\nشكرًا لتواصلك معي.\n\nأعتذر عن الإزعاج الذي واجهته.';
  assert.equal(fix(t,false,false),t);
  assert.equal(fix(t,false),t);
});

test('appending keeps trailing blank lines at the end',()=>{
  const t='نص الرد.\n\n';
  assert.equal(fix(t,false,true),'نص الرد.\nفريق بولت\n\n');
});

test('other intro wordings are recognised, not just «معك»',()=>{
  const cases=[
    ['هذا أحمد من فريق السلامة في Bolt.','هذا أحمد من فريق بولت للسلامة.'],
    ['أتواصل معك من فريق السلامة في بولت.','أتواصل معك من فريق بولت للسلامة.'],
    ['معك أحمد من فريق السلامة.','معك أحمد من فريق بولت للسلامة.']
  ];
  for(const [from,to] of cases){
    const out=fix('حياك الله،\n'+from+'\nشكرًا.\n\nتشرفت بخدمتك،\nفريق بولت للسلامة',true);
    assert.ok(out.includes(to),from+' -> '+out);
  }
});

test('every intro line is normalised, including a repeated one further down',()=>{
  const t='حياك الله شريكنا {{اسم العميل}}،\nمعك أحمد من فريق السلامة.\nشكرًا لتواصلك معي.\nمعك أحمد من فريق السلامة.\n\nتشرفت بخدمتك،\nفريق بولت للسلامة';
  const out=fix(t,true);
  assert.ok(!out.includes('من فريق السلامة'),out);
  assert.equal((out.match(/من فريق بولت للسلامة/g)||[]).length,2);
});

test('a long sentence that mentions the team in passing is left alone',()=>{
  const t='حياك الله،\nتم إبلاغ فريق السلامة من جهتنا وسيتم التواصل معك قريبًا جدًا بإذن الله في أقرب وقت ممكن.';
  assert.equal(fix(t,true),t);
});

test('a sentence that carries the safety team name is corrected, not just the intro line',()=>{
  const t='حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق بولت للسلامة.\nشكرًا لتواصلك معي.\nأتواصل معك من فريق السلامة في بولت بخصوص حادث خطير تم الإبلاغ عنه في رحلتك الأخيرة.\n\nتشرفت بخدمتك،\nفريق بولت للسلامة';
  const out=fix(t,true);
  assert.ok(out.includes('أتواصل معك من فريق بولت للسلامة بخصوص حادث خطير'),out);
  assert.ok(!out.includes('في بولت بخصوص'),out);
});

test('a non-safety reply that points at the safety team keeps the safety name',()=>{
  const t='حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق بولت.\nشكرًا لتواصلك معي.\nتم حظر حسابك من قبل قسم السلامة. أرجو منك انتظار رسالة من فريق السلامة توضح الحالة، وسيتم الرد عليك في أقرب وقت.\n\nتشرفت بخدمتك،\nفريق بولت';
  const out=fix(t,false);
  assert.ok(out.includes('رسالة من فريق بولت للسلامة توضح الحالة'),out);
  assert.ok(out.includes('من فريق بولت.\n'),'the intro stays non-safety');
});
