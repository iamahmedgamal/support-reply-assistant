'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
function setup(){
  const elements={'#ed-body':{value:'Arabic'},'#ed-en':{value:'English'},'#ed-auto-sync':{checked:true},'#ed-en-hint':{textContent:''}};
  let callCount=0, callback;
  const ctx={state:{editing:true}, $:s=>elements[s],latinDigits:s=>String(s),api:async()=>{callCount++;return {text:'translated'}},clearTimeout:()=>{callback=null},setTimeout:f=>{callback=f;return 1}};
  vm.createContext(ctx);
  vm.runInContext(source.slice(source.indexOf('  let enSession ='),source.indexOf('  async function saveEdit()'))+'\nthis.schedule=scheduleTranslate;this.toggle=toggleAutoSync;this.translate=translatePair;',ctx);
  return {ctx,elements,calls:()=>callCount,runTimer:()=>callback?.()};
}
test('manual mode preserves both independently edited languages',async()=>{
  const {ctx,elements,calls,runTimer}=setup();
  elements['#ed-body'].value='Manual Arabic';ctx.schedule('en');
  elements['#ed-auto-sync'].checked=false;ctx.toggle();
  elements['#ed-en'].value='Manual English';ctx.schedule('ar');
  await runTimer();
  assert.equal(calls(),0);
  assert.equal(elements['#ed-body'].value,'Manual Arabic');
  assert.equal(elements['#ed-en'].value,'Manual English');
});
test('turning off sync invalidates an already-running translation',async()=>{
  const {ctx,elements}=setup();
  let resolve;ctx.api=()=>new Promise(r=>{resolve=r});
  const pending=ctx.translate('en',true);
  elements['#ed-auto-sync'].checked=false;ctx.toggle();
  resolve({text:'Automatic English'});
  assert.equal(await pending,false);
  assert.equal(elements['#ed-en'].value,'English');
});
test('explicit translation is available even with automatic sync disabled',async()=>{
  const {ctx,elements}=setup();
  elements['#ed-auto-sync'].checked=false;ctx.toggle();
  assert.equal(await ctx.translate('en',true),true);
  assert.equal(elements['#ed-en'].value,'translated');
});
test('edit handler is bound to the action button, not the provenance badge',()=>{
  assert.ok(source.includes('el.querySelector("button.edit").onclick'));
});
