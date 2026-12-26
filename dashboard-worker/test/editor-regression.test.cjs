'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
function setup(){
  const elements={};
  for(const id of ['#ed-body','#ed-en','#ed-f','#ed-enf','#ed-auto-sync','#ed-en-hint','#ed-suggestion','#ed-suggestion-text','#ed-variants-reviewed','#ed-device-status','#ed-device-en','#ed-device-ar','#ed-device-stop'])elements[id]={value:'',checked:false,hidden:true,textContent:''};
  Object.assign(elements['#ed-body'],{value:'رمز اختباري 42'});
  Object.assign(elements['#ed-en'],{value:'Previous text 42'});
  elements['#ed-f'].value='رمز اختباري 42';elements['#ed-enf'].value='Previous text 42';
  elements['#ed-auto-sync'].checked=true;
  let timer, calls=0;
  const approved={kind:'rider',prov:'src',body:'رمز اختباري 42',en:'Test code 42',f:'رمز اختباري 42',enf:'Test code female 42',variantsReviewed:true};
  const state={editing:true,reply:{kind:'rider'},cases:[{id:'synthetic',replies:[approved]}]};
  const ctx={state,AbortController,$:s=>elements[s],latinDigits:s=>String(s),overrideFor:()=>null,api:async()=>{calls++;throw Error('external network not allowed')},clearTimeout:()=>{timer=null},setTimeout:f=>{timer=f;return 1}};
  vm.createContext(ctx);
  const mem=source.slice(source.indexOf('  function localTranslation('),source.indexOf('  const pendingTranslations'));
  const edit=source.slice(source.indexOf('  let enSession ='),source.indexOf('  async function saveEdit()'));
  const verified=source.slice(source.indexOf('  function verifiedFemale('),source.indexOf('  function bodyFor('));
  vm.runInContext(verified+mem+edit+'\nthis.schedule=scheduleTranslate;this.toggle=toggleAutoSync;this.translate=translatePair;this.apply=applyTranslationDraft;this.valid=variantsValid;this.local=localTranslation;this.enable=enableDeviceTranslator;this.stop=stopDeviceMode;this.mask=maskDeviceTokens;this.restore=restoreDeviceTokens;',ctx);
  return {ctx,elements,state,calls:()=>calls,runTimer:()=>timer?.()};
}
test('automatic suggestion never overwrites the opposite language',async()=>{
 const {ctx,elements,calls,runTimer}=setup();
 ctx.schedule('en');await runTimer();
 assert.equal(elements['#ed-en'].value,'Previous text 42');
 assert.equal(elements['#ed-suggestion-text'].textContent,'Test code 42');
 assert.equal(elements['#ed-suggestion'].hidden,false);
 assert.equal(calls(),0);
 assert.equal(ctx.apply(),true);
 assert.equal(elements['#ed-en'].value,'Test code 42');
 assert.equal(elements['#ed-variants-reviewed','#ed-device-status','#ed-device-en','#ed-device-ar','#ed-device-stop'].checked,false);
});
test('turning off suggestions clears pending draft and preserves manual edits',async()=>{
 const {ctx,elements,calls}=setup();assert.equal(await ctx.translate('en',true),true);
 elements['#ed-auto-sync'].checked=false;ctx.toggle();
 assert.equal(ctx.apply(),false);assert.equal(elements['#ed-en'].value,'Previous text 42');
 assert.equal(calls(),0);
});
test('stale draft rejected after either source or target changes',async()=>{
 const {ctx,elements}=setup();await ctx.translate('en',true);elements['#ed-en'].value='Manual 42';
 assert.equal(ctx.apply(),false);assert.equal(elements['#ed-en'].value,'Manual 42');
});
test('no exact reviewed source means manual entry and zero requests',async()=>{
 const {ctx,elements,calls}=setup();elements['#ed-body'].value='رمز مختلف 43';
 assert.equal(await ctx.translate('en',true),false);assert.equal(elements['#ed-suggestion'].hidden,true);assert.equal(calls(),0);
 assert.match(elements['#ed-en-hint'].textContent,/يدويًا/);
});
test('explicit suggestion works even with automatic suggestion off',async()=>{
 const {ctx,elements}=setup();elements['#ed-auto-sync'].checked=false;ctx.toggle();
 assert.equal(await ctx.translate('en',true),true);assert.equal(elements['#ed-en'].value,'Previous text 42');
});
test('ambiguous, unreviewed, changed numbers or wrong recipient never suggested',()=>{
 const {ctx,state}=setup();assert.equal(ctx.local('رمز اختباري 42','en','captain'),'');
 state.cases[0].replies.push({kind:'rider',prov:'src',body:'رمز اختباري 42',en:'Alternate 42'});
 assert.equal(ctx.local('رمز اختباري 42','en','rider'),'');
 state.cases[0].replies[1].review=true;
 assert.equal(ctx.local('رمز اختباري 42','en','rider'),'Test code 42');
 state.cases[0].replies[0].en='Wrong number 43';assert.equal(ctx.local('رمز اختباري 42','en','rider'),'');
});
test('feminine suggestion targets only the feminine translation field',async()=>{
 const {ctx,elements}=setup();
 assert.equal(await ctx.translate('en',true,'f'),true);
 assert.equal(elements['#ed-enf'].value,'Previous text 42');
 assert.equal(ctx.apply(),true);
 assert.equal(elements['#ed-enf'].value,'Test code female 42');
 assert.equal(elements['#ed-en'].value,'Previous text 42');
});
test('four explicit variants require numbers, fields and links to match',()=>{
 const {ctx}=setup();const a={body:'نموذج 42 {{id}}',f:'نموذج 42 {{id}}',en:'Test 42 {{id}}',enf:'Test 42 {{id}}'};
 assert.equal(ctx.valid(a),true);assert.equal(ctx.valid({...a,f:'نموذج 43 {{id}}'}),false);
 assert.equal(ctx.valid({...a,enf:''}),false);
});
test('editor never invokes remote translate API; explicit action button remains',()=>{
 assert.ok(!source.includes('api("/api/translate"'));
 assert.ok(source.includes('el.querySelector("button.edit").onclick'));
});

function fakeTranslator(ctx,opts={}){
 let created=0,translated=0,destroyed=0,lastOptions,lastInput;
 ctx.Translator={availability:async()=>opts.availability||"available",create:async options=>{
  created++;lastOptions=options;if(opts.create)return opts.create(options);
  return {inputQuota:opts.quota??10000,measureInputUsage:async text=>text.length,translate:async(text,opt)=>{
   translated++;lastInput=text;if(opts.translate)return opts.translate(text,opt);
   return (options.targetLanguage==="en"?"Draft ":"مسودة ")+(text.match(/BEEHIVEPH[0-9]{4}END/g)||[]).join(" ");
  },destroy:()=>{destroyed++;}};
 }};
 return {get created(){return created},get translated(){return translated},get destroyed(){return destroyed},get lastOptions(){return lastOptions},get lastInput(){return lastInput}};
}
test('explicit enable only; exact memory stays first',async()=>{
 const {ctx,elements,calls}=setup(),fake=fakeTranslator(ctx);
 elements['#ed-body'].value='نص جديد 43';
 assert.equal(await ctx.translate('en',true),false);assert.equal(fake.created,0);assert.equal(fake.translated,0);
 assert.equal(await ctx.enable('en'),true);assert.equal(fake.created,1);assert.equal(fake.lastOptions.sourceLanguage,'ar');
 elements['#ed-body'].value='رمز اختباري 42';assert.equal(await ctx.translate('en',true),true);assert.equal(fake.translated,0);assert.equal(calls(),0);
});
test('AR→EN masks tokens, drafts without overwrite and needs explicit apply',async()=>{
 const {ctx,elements,calls}=setup(),fake=fakeTranslator(ctx);
 await ctx.enable('en');elements['#ed-body'].value='اختبار جديد {{id}} 43 https://example.invalid/x 43';elements['#ed-en'].value='Manual old';
 assert.equal(await ctx.translate('en',true),true);assert.equal(fake.translated,1);
 assert.ok(!fake.lastInput.includes('{{id}}')&&!fake.lastInput.includes('https://example.invalid')&&!fake.lastInput.includes('43'));
 assert.equal(elements['#ed-en'].value,'Manual old');assert.equal(elements['#ed-suggestion-text'].textContent,'Draft {{id}} 43 https://example.invalid/x 43');
 assert.equal(ctx.apply(),true);assert.equal(elements['#ed-en'].value,'Draft {{id}} 43 https://example.invalid/x 43');
 assert.equal(elements['#ed-variants-reviewed'].checked,false);assert.equal(calls(),0);
});
test('EN→AR feminine only after independently activating reverse direction',async()=>{
 const {ctx,elements}=setup(),fake=fakeTranslator(ctx);
 elements['#ed-enf'].value='New female 44';assert.equal(await ctx.translate('ar',true,'f'),false);
 assert.equal(await ctx.enable('ar'),true);assert.equal(fake.lastOptions.sourceLanguage,'en');
 assert.equal(await ctx.translate('ar',true,'f'),true);assert.equal(elements['#ed-f'].value,'رمز اختباري 42');
 assert.equal(ctx.apply(),true);assert.equal(elements['#ed-f'].value,'مسودة 44');assert.equal(elements['#ed-body'].value,'رمز اختباري 42');
});
test('unsupported or enterprise disabled never creates or falls back',async()=>{
 const {ctx,elements,calls}=setup();
 assert.equal(await ctx.enable('en'),false);assert.match(elements['#ed-device-status'].textContent,/لا يدعم/);
 const fake=fakeTranslator(ctx,{availability:'unavailable'});assert.equal(await ctx.enable('en'),false);assert.equal(fake.created,0);
 assert.match(elements['#ed-device-status'].textContent,/غير متاحة/);assert.equal(calls(),0);
});
test('cancel during pack creation destroys late response',async()=>{
 const {ctx}=setup();let resolve,destroyed=0,captured;
 const fake=fakeTranslator(ctx,{availability:'downloadable',create:o=>{captured=o;return new Promise(r=>resolve=r)}});
 const p=ctx.enable('en');await new Promise(r=>setImmediate(r));
 assert.equal(fake.created,1);ctx.stop();assert.equal(captured.signal.aborted,true);
 resolve({destroy:()=>destroyed++});assert.equal(await p,false);assert.equal(destroyed,1);
});
test('stale generation after target edit aborted and ignored',async()=>{
 const {ctx,elements}=setup();let resolve,captured;
 fakeTranslator(ctx,{translate:(text,opt)=>{captured=opt;return new Promise(r=>resolve=()=>r('Draft '+(text.match(/BEEHIVEPH[0-9]{4}END/g)||[]).join(' ')))}});
 await ctx.enable('en');elements['#ed-body'].value='اختبار جديد 55';
 const p=ctx.translate('en',true);await new Promise(r=>setImmediate(r));
 elements['#ed-en'].value='Manual newer 55';ctx.schedule('ar');assert.equal(captured.signal.aborted,true);
 resolve();assert.equal(await p,false);assert.equal(elements['#ed-suggestion'].hidden,true);assert.equal(elements['#ed-en'].value,'Manual newer 55');
});
test('omitted, repeated, reordered, added, malformed protected values reject draft',async()=>{
 const {ctx,elements,calls}=setup(),masked=ctx.mask('نص 42 {{id}} 42 https://example.invalid/x');
 for(const out of [
  'Draft BEEHIVEPH0000END BEEHIVEPH0001END BEEHIVEPH0003END',
  'Draft BEEHIVEPH0000END BEEHIVEPH0000END BEEHIVEPH0001END BEEHIVEPH0002END BEEHIVEPH0003END',
  'Draft BEEHIVEPH0001END BEEHIVEPH0000END BEEHIVEPH0002END BEEHIVEPH0003END',
  'Draft BEEHIVEPH0000END BEEHIVEPH0001END BEEHIVEPH0002END BEEHIVEPH0003END 99',
  'Draft BEEHIVEPH0000END {{new}} BEEHIVEPH0001END BEEHIVEPH0002END BEEHIVEPH0003END',
  'Draft BEEHIVEPH0000END BEEHIVEPH0001END BEEHIVEPH0002END BEEHIVEPH0003END {{open'
 ])assert.equal(ctx.restore(out,masked),null);
 assert.equal(ctx.mask('malformed {{id'),null);
 fakeTranslator(ctx,{translate:async()=> 'Damaged 99'});await ctx.enable('en');elements['#ed-body'].value='جديد 43';
 assert.equal(await ctx.translate('en',true),false);assert.equal(elements['#ed-suggestion'].hidden,true);assert.equal(calls(),0);
});
test('quota prevents inference, both directions destroyed at session stop',async()=>{
 const {ctx,elements}=setup(),fake=fakeTranslator(ctx,{quota:1});
 await ctx.enable('en');await ctx.enable('ar');elements['#ed-body'].value='جديد 43';
 assert.equal(await ctx.translate('en',true),false);assert.equal(fake.translated,0);
 ctx.stop();assert.equal(fake.destroyed,2);
});
