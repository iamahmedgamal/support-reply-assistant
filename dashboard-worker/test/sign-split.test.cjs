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
  assert.ok(out.includes('معك أحمد من فريق بولت.'),'the body is untouched');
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
  assert.equal(fix(body('فريق بولت'),false),body('فريق بولت'));
  assert.equal(fix(body('فريق بولت للسلامة'),true),body('فريق بولت للسلامة'));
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
