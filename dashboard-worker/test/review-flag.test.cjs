'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');

function slice(name,nextName){
  const start=src.indexOf('  function '+name+'(');
  if(start<0) throw new Error('missing '+name);
  const end=nextName?src.indexOf('  function '+nextName+'(',start):src.indexOf('\n  }',start)+4;
  if(end<0) throw new Error('missing end of '+name);
  return src.slice(start,end);
}
const code=[
  slice('qaBodyHash','qaNote'),
  slice('qaNote','qaNoteStamp'),
  slice('qaNoteStamp','buildIndex'),
  slice('reviewReply','libraryReplyTotal'),
  slice('libraryDropsReplies',''),
  'this.hash=qaBodyHash;this.note=qaNote;this.stamp=qaNoteStamp;this.review=reviewReply;this.drops=libraryDropsReplies;'
].join('\n');
const ctx={overrideFor:(_c,r)=>r.override||null};
vm.createContext(ctx);
vm.runInContext(code,ctx);

const reply=(body,note,extra={})=>({kind:'rider',body,en:'x',prov:'src',override:note==null?null:{body,note},...extra});

test('a stamped approval covers exactly the text it was stamped on',()=>{
  const body='نص الرد المعتمد.';
  const note=ctx.stamp('QA_APPROVED',body,'راجعه المالك');
  assert.equal(ctx.review({},reply(body,note)),false);
});

test('the same approval stops covering the reply once the text changes',()=>{
  const body='نص الرد المعتمد.';
  const note=ctx.stamp('QA_APPROVED',body,'راجعه المالك');
  assert.equal(ctx.review({},reply('نص الرد بعد التعديل.',note)),true);
});

test('an old unstamped approval never turns the flag off',()=>{
  assert.equal(ctx.review({},reply('أي نص.','QA_APPROVED: راجعه المالك')),true);
  assert.equal(ctx.review({},reply('أي نص.','QA_SOURCE_CONFIRMED: مطابق لملف ردود السلامة')),true);
});

test('owner approval without a source is not a source claim',()=>{
  const body='نص.';
  const note=ctx.stamp('QA_OWNER_APPROVED',body,'موافقة المالك؛ مفيش مرجع مصدر مسجّل');
  assert.equal(ctx.review({},reply(body,note)),false);
  assert.equal(ctx.note(note,body).kind,'QA_OWNER_APPROVED');
});

test('a fixed note keeps working without a stamp, a newer note wins',()=>{
  assert.equal(ctx.review({},reply('نص.','QA_FIXED: تصحيح إملائي')),false);
  const body='نص.';
  const old=ctx.stamp('QA_APPROVED',body,'راجعه المالك');
  assert.equal(ctx.review({},reply(body,old)),false);
  assert.equal(ctx.review({},reply('نص متغيّر.',old)),true);
});

test('a fresh approval also clears an edited reply, a stale one does not',()=>{
  const body='نص معدّل.';
  const fresh=ctx.stamp('QA_APPROVED',body,'راجعه المالك');
  assert.equal(ctx.review({},reply(body,fresh,{prov:'edit'})),false);
  assert.equal(ctx.review({},reply(body,'QA_APPROVED: راجعه المالك',{prov:'edit'})),true);
});

test('a save never publishes a library that drops a published reply',()=>{
  // الردود المنشورة دايمًا ليها نص؛ الرد الفاضي بيتستثنى بالتصميم فمش اختبار صالح
  const published={cases:[{replies:[{id:'a',ready:{m:'نص أ'}},{id:'b',ready:{m:'نص ب'}}]}]};
  assert.deepEqual(Array.from(ctx.drops(published,{cases:[{replies:[{id:'a',ready:{m:'نص أ'}},{id:'b',ready:{m:'نص ب'}}]}]}).dropped),[]);
  assert.deepEqual(Array.from(ctx.drops(published,{cases:[{replies:[{id:'a',ready:{m:'نص أ'}}]}]}).dropped),['b']);
  assert.deepEqual(Array.from(ctx.drops(null,{cases:[]}).dropped),[]);
  // staff notes, archived fragments and empty replies are never exported by design
  const withInternal={cases:[{replies:[{id:'a',ready:{m:'نص أ'}},{id:'st',kind:'staff'},{id:'fr',fragment:true},{id:'em',ready:{m:''}}]}]};
  assert.deepEqual(Array.from(ctx.drops(withInternal,{cases:[{replies:[{id:'a'}]}]}).dropped),[]);
  assert.deepEqual(Array.from(ctx.drops(withInternal,{cases:[{replies:[]}]}).dropped),['a']);
});
