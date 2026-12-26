'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),crypto=require('node:crypto');
const id='fixture-case',rid='fixture-reply',key=id+'|'+rid,stamp='2026-12-25T12:00:00Z';
const baseline={format:'bolt-support-library',schema:1,agent_name:'Synthetic agent',name_token:'{{name}}',sections:[{id:'s'}],hubs:[{id:'h'}],cases:[{id,title:'Synthetic case',section:'s',hub:'h',source:'word',review:false,replies:[{id:rid,kind:'rider',title:'Synthetic',review:false,prov:'src',fields:[],ready:{m:'Old M',f:'Old F',en:'Old EN',en_f:'Old EN F',en_review:false}}]}]};
const proposal=()=>{let b=structuredClone(baseline);let r=b.cases[0].replies[0];r.ready={m:'New M',f:'New F',en:'New EN',en_f:'New EN F',en_review:false};r.edited={at:stamp,by:'owner'};return b};
const store={updated:stamp,overrides:{[key]:{body:'New M',f:'New F',en:'New EN',enf:'New EN F',variantsReviewed:true,at:stamp}}};
async function setup({missing=false,backupFail=false,changeDuringBackup=false,role='owner'}={}){
 const worker=(await import(process.env.BEEHIVE_WORKER_ENTRY ? require('node:url').pathToFileURL(process.env.BEEHIVE_WORKER_ENTRY).href : '../src/worker.js')).default,prev=JSON.stringify(baseline),writes=[],values=new Map([['store:v1',JSON.stringify(store)]]);
 if(!missing)values.set('library:v1',prev);
 const secret='synthetic-only-never-production';
 const env={SESSION_SECRET:secret,STORE:{get:async k=>values.get(k)??null,put:async(k,v)=>{
  if(k.startsWith('library:prev:')&&backupFail)throw Error('synthetic backup failure');
  writes.push(k);values.set(k,v);
  if(k.startsWith('library:prev:')&&changeDuringBackup)values.set('library:v1',JSON.stringify({...baseline,concurrent:true}));
 }},ASSETS:{fetch:async()=>new Response('synthetic asset')}};
 const exp=Math.floor(Date.now()/1000)+3600,sig=crypto.createHmac('sha256',secret).update(exp+'.'+role).digest('base64'),cookie='tpl_sess='+exp+'.'+role+'.'+sig;
 const req=async(path,opts={})=>worker.fetch(new Request('http://mock.local'+path,{...opts,headers:{cookie,...opts.headers}}),env);
 const build=await (await req('/api/build')).json(),buildKey=['app.js','procedures.js','cases.js','templates.js'].map(k=>build[k]||'').join('-');
 const revision=crypto.createHash('sha256').update(prev).digest('hex');
 const publish=(data=proposal(),base=revision)=>req('/api/library',{method:'POST',headers:{'x-bolt-build':buildKey,'x-bolt-library-base':base,'x-bolt-store-base':stamp,'content-type':'application/json'},body:JSON.stringify(data)});
 return {req,publish,revision,prev,writes,values};
}
test('unavailable current library refuses publication without any KV write',async()=>{
 const x=await setup({missing:true});assert.equal((await x.req('/api/library.json')).status,503);assert.equal((await x.publish()).status,409);assert.deepEqual(x.writes,[]);
});
test('same-ID newer library revision rejects stale publish precondition',async()=>{
 const x=await setup();x.values.set('library:v1',JSON.stringify({...baseline,generated_at:'newer'}));assert.equal((await x.publish()).status,409);assert.deepEqual(x.writes,[]);
});
test('unknown/missing reply or unreviewed same-ID variants never writes',async()=>{
 const x=await setup();let unknown=proposal();unknown.cases[0].replies.push({...unknown.cases[0].replies[0],id:'other'});assert.equal((await x.publish(unknown)).status,409);
 let missing=proposal();missing.cases[0].replies=[];assert.equal((await x.publish(missing)).status,409);
 x.values.set('store:v1',JSON.stringify({...store,overrides:{}}));assert.equal((await x.publish()).status,409);assert.deepEqual(x.writes,[]);
});
test('old snapshot retained in KV when backup fails',async()=>{
 const x=await setup({backupFail:true});assert.equal((await x.publish()).status,503);assert.equal(x.values.get('library:v1'),x.prev);assert.deepEqual(x.writes,[]);
});
test('concurrent edit during backup precondition prevents publication',async()=>{
 const x=await setup({changeDuringBackup:true});assert.equal((await x.publish()).status,409);assert.equal(x.writes.length,1);assert.ok(x.writes[0].startsWith('library:prev:'));assert.equal(JSON.parse(x.values.get('library:v1')).concurrent,true);
});
test('owner explicitly publishes only reviewed variants with backup and preserves metadata',async()=>{
 const x=await setup();const get=await x.req('/api/library.json');assert.equal(get.headers.get('x-bolt-library-revision'),x.revision);assert.deepEqual(x.writes,[]);
 const result=await x.publish();assert.equal(result.status,200);const report=await result.json();assert.equal(report.changed,1);
 assert.equal(x.writes[0],'library:prev:'+x.revision);assert.equal(x.values.get(x.writes[0]),x.prev);assert.equal(x.writes[1],'library:v1');assert.equal(JSON.parse(x.values.get('library:v1')).cases[0].replies[0].ready.f,'New F');
});
test('identical publication no-op; editors cannot publish',async()=>{
 const x=await setup();const result=await x.publish(baseline);assert.equal((await result.json()).changed,0);assert.deepEqual(x.writes,[]);
 const y=await setup({role:'editor'});assert.equal((await y.publish()).status,403);assert.deepEqual(y.writes,[]);
});

test('legacy library GET is still byte-for-byte read-only; legacy store fields survive a read',async()=>{
 const x=await setup(),legacy=JSON.stringify({cases:[{id:'older',replies:[{id:'old',ready:{m:'Legacy source',f:'Legacy source'}}]}]});
 const old={updated:stamp,overrides:{'older|old':{body:'Legacy edit',en:'Legacy English',note:'Legacy reviewed note',at:stamp,by:'owner'}},settings:{agentName:'Synthetic agent'}};
 x.values.set('library:v1',legacy);x.values.set('store:v1',JSON.stringify(old));
 const get=await x.req('/api/library.json');assert.equal(get.status,200);assert.equal(await get.text(),legacy);
 const data=await (await x.req('/api/store')).json();assert.deepEqual(data.overrides,old.overrides);assert.deepEqual(x.writes,[]);
 assert.equal((await x.publish()).status,409,'legacy unknown schema cannot be replaced');assert.deepEqual(x.writes,[]);
});

test('only explicitly reviewed direction survives server sync; directed variants must match reviewed bytes',async()=>{
 const x=await setup(),data=proposal(),r=data.cases[0].replies[0];
 r.direction='outbound';
 const approved=structuredClone(store);approved.overrides[key].direction='outbound';
 x.values.set('store:v1',JSON.stringify(approved));
 const altered=structuredClone(data);altered.cases[0].replies[0].ready.m='Unauthorized text';
 assert.equal((await x.publish(altered)).status,409);
 const spoof=structuredClone(data);spoof.cases[0].replies[0].direction='inbound';
 assert.equal((await x.publish(spoof)).status,409);
 assert.equal((await x.publish(proposal())).status,409,'dropping reviewed direction must not succeed');
 assert.deepEqual(x.writes,[]);
 const ok=await x.publish(data);assert.equal(ok.status,200);
 assert.equal(JSON.parse(x.values.get('library:v1')).cases[0].replies[0].direction,'outbound');
});
test('direction-only change requires fresh four-variant review; unrelated text remains exact',async()=>{
 const x=await setup(),data=structuredClone(baseline),r=data.cases[0].replies[0];
 r.direction='inbound';r.edited={at:stamp,by:'owner'};
 assert.equal((await x.publish(data)).status,409,'client direction without store approval refused');
 const approved=structuredClone(store);Object.assign(approved.overrides[key],{body:'Old M',f:'Old F',en:'Old EN',enf:'Old EN F',direction:'inbound'});
 x.values.set('store:v1',JSON.stringify(approved));
 const ok=await x.publish(data);assert.equal(ok.status,200);assert.equal((await ok.json()).changed,1);
 const actual=JSON.parse(x.values.get('library:v1')).cases[0].replies[0];
 assert.equal(actual.direction,'inbound');assert.deepEqual(actual.ready,baseline.cases[0].replies[0].ready);
});
