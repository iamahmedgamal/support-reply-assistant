'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
const start=src.indexOf('  function searchMatches(');
const end=src.indexOf('  function renderSearch()',start);
const state={hq:'example',cases:[]};
const ctx={state,tok:s=>s.split(' '),scoreCase:c=>c.score,trimScored:list=>list.filter(x=>x.s>=list[0].s*.35),overrideFor:(_c,r)=>r.override||null};
vm.createContext(ctx);
vm.runInContext(src.slice(start,end)+'\nthis.check=searchReplyEligible;this.match=searchMatches;',ctx);
const c={id:'test'}, r={kind:'rider',body:'Example',en:'Example',prov:'src'};
test('ready filter excludes missing, internal and unreviewed translations',()=>{
  assert.equal(ctx.check(c,r,'rider',true,'ready'),true);
  assert.equal(ctx.check(c,{...r,review:true},'rider',true,'ready'),false);
  assert.equal(ctx.check(c,{...r,enNew:true},'rider',true,'ready'),false);
  assert.equal(ctx.check(c,{...r,fragment:true},'rider',true,''),false);
  assert.equal(ctx.check(c,{...r,kind:'staff'},'',false,'ready'),false);
  assert.equal(ctx.check(c,{...r,en:'',override:{en:'Updated'}},'rider',true,'ready'),true);
});
test('scope is applied before relative score cutoff',()=>{
 const high={id:'other',score:100},low={id:'wanted',score:20};
 state.cases=[high,low];
 assert.deepEqual(Array.from(ctx.match(),c=>c.id),['other']);
 assert.deepEqual(Array.from(ctx.match([low]),c=>c.id),['wanted']);
});
