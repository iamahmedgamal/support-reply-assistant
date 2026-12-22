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
const consts=src.slice(src.indexOf('  const THANKS_RE'),src.indexOf('  function dropThanks('));
const ctx={};
vm.createContext(ctx);
vm.runInContext(consts+'\n'+slice('dropThanks')+'\n'+slice('fixLostPlaceholders')+'\nthis.drop=dropThanks;this.lost=fixLostPlaceholders;',ctx);
const drop=ctx.drop, lost=ctx.lost;

test('an outbound reply loses the thanks line',()=>{
  const t='حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق بولت.\nشكرًا لتواصلك معي.\n\nتم إرسال طلب جديد.\n\nتشرفت بخدمتك،\nفريق بولت';
  const out=drop(t);
  assert.ok(!out.includes('شكرًا لتواصلك معي'));
  assert.ok(out.includes('تم إرسال طلب جديد.'));
  assert.ok(out.includes('معك أحمد من فريق بولت.'));
});

test('dropping thanks leaves every other line exactly as it was',()=>{
  const t='حياك الله عزيزي {{اسم العميل}}،\nمعك أحمد من فريق بولت.\nالمتن الأول.\nالمتن الثاني.';
  assert.equal(drop(t),t,'a reply with no thanks line is returned unchanged');
  const withThanks=t+'\nشكرًا لتواصلك معي.';
  assert.equal(drop(withThanks),t);
});

test('the lost-item placeholder becomes a neutral word, not a question',()=>{
  assert.equal(lost('أعتذر لفقدان {{اسم الغرض}} أثناء الرحلة'),'أعتذر لفقدان غرضك أثناء الرحلة');
  assert.equal(lost('وردني بلاغ بشأن {{الغرض المفقود}}'),'وردني بلاغ بشأن الغرض المفقود');
});

test('text without those placeholders is untouched',()=>{
  const t='أعتذر لفقدان غرضك أثناء الرحلة.';
  assert.equal(lost(t),t);
});
