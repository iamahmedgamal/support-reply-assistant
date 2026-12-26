'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const s=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
function setup(){
 const r={id:'r',kind:'rider',prov:'src',body:'Raw male',en:'Raw English',f:'Raw female',enf:'Raw female English'};
 const c={id:'c',replies:[r]}, ov={body:'Legacy body',en:'Legacy English',at:'2026-12-25T00:00:00Z'};
 const state={cases:[c],kase:c,store:{overrides:{'c|r':ov}},lang:'ar',gender:'f',mode:'ready',comp:null,disc:null};
 const ready={m:'Published male {{name}}',f:'Published female {{name}}',en:'Published English male {{name}}',en_f:'Published English female {{name}}',en_review:false};
 const lib={schema:1,format:'bolt-support-library',cases:[{id:'c',replies:[{id:'r',kind:'rider',ready,edited:{at:ov.at}}]}]};
 const ctx={state,overrideFor:(c,r)=>state.store.overrides[c.id+'|'+r.id],fillName:(v,n)=>v.replace('{{name}}',n),fillOptionalFields:v=>v};
 vm.createContext(ctx);
 const source=s.slice(s.indexOf('  function verifiedFemale('),s.indexOf('  function bodyFor('))+
    s.slice(s.indexOf('  function copyIssue('),s.indexOf('  function fillBlock('));
 vm.runInContext(source+'\nthis.capture=capturePublishedReady;this.legacy=legacyReady;this.variant=legacyVariant;this.text=publishedText;this.verified=verifiedFemale;this.issue=copyIssue;',ctx);
 return {ctx,state,c,r,ov,ready,lib};
}
test('all four exact legacy published variants remain available with matching stored revision',()=>{
 const {ctx,state,c,r,lib,ready}=setup();ctx.capture(lib);
 for(const [lang,g,k] of [['ar','m','m'],['ar','f','f'],['en','m','en'],['en','f','en_f']]){
  state.lang=lang;state.gender=g;
  assert.equal(ctx.variant(c,r,lang,g),ready[k]);
  assert.equal(ctx.text(c,r,lang,g,'Alex'),ready[k].replace('{{name}}','Alex'));
  assert.equal(ctx.issue(c,r),'');
 }
 assert.equal(ctx.verified(c,r,'ar'),'','legacy must not be promoted to verified translation memory');
});
test('a missing published feminine variant remains missing; never fallback',()=>{
 const {ctx,c,r,lib,ready}=setup();ready.f='';
 ctx.capture(lib);assert.equal(ctx.variant(c,r,'ar','f'),'');assert.match(ctx.issue(c,r),/غير متاحة/);
});
test('same-session source mutation, edit revision mismatch, or different party cannot impersonate baseline',()=>{
 const {ctx,c,r,ov,lib}=setup();ctx.capture(lib);ov.body='Changed same timestamp';
 assert.equal(ctx.legacy(c,r),null);assert.match(ctx.issue(c,r),/غير منشور/);
 ov.at='later';ctx.capture(lib);assert.equal(ctx.legacy(c,r),null);
 ov.at=lib.cases[0].replies[0].edited.at;r.kind='captain';ctx.capture(lib);assert.equal(ctx.legacy(c,r),null);
});
test('newly reviewed complete four variants supersede baseline; unreviewed edits do not',()=>{
 const {ctx,c,r,lib,ov}=setup();ctx.capture(lib);
 Object.assign(ov,{f:'Approved female',enf:'Approved English female',variantsReviewed:true});
 assert.equal(ctx.legacy(c,r),null);assert.equal(ctx.verified(c,r,'ar'),'Approved female');assert.equal(ctx.verified(c,r,'en'),'Approved English female');
});
test('missing or malformed snapshot clears previous baseline; duplicates fail closed',()=>{
 const {ctx,c,r,lib}=setup();ctx.capture(lib);ctx.capture(null);assert.equal(ctx.legacy(c,r),null);
 assert.match(ctx.issue(c,r),/غير متاحة/);
 lib.cases[0].replies.push(lib.cases[0].replies[0]);ctx.capture(lib);assert.equal(ctx.legacy(c,r),null);
});
test('existing published review/extra guards still apply',()=>{
 const {ctx,c,r,lib,state}=setup();lib.cases[0].replies[0].review=true;ctx.capture(lib);assert.match(ctx.issue(c,r),/مراجعة/);
 lib.cases[0].replies[0].review=false;ctx.capture(lib);state.comp='extra';assert.match(ctx.issue(c,r),/الاختيار الإضافي/);
});
