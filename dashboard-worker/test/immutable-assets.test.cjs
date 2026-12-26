"use strict";
const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs/promises'),path=require('node:path');
const sha16=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,16);
test('bundled shell and public source stay in lockstep; both in-flight asset versions survive',async()=>{
 const {UI_BUNDLES:b}=await import('../src/ui-bundles.generated.js');const w=(await import('../src/worker.js')).default;
 for(const [key,file] of [['js','app.js'],['css','app.css'],['html','index.html']])assert.equal((await fs.readFile(path.join(__dirname,'../public',file),'utf8')).replace(/\r\n/g,'\n'),b.candidate[key],`Regenerate immutable UI bundle after changing ${file}`);
 const env={STORE:{get:async()=>null,put:async()=>{throw Error('unexpected write')}},ASSETS:{fetch:async()=>{throw Error('mutable UI asset invoked')}}};
 const get=(u)=>w.fetch(new Request('https://synthetic.invalid'+u),env);
 for(const v of Object.values(b))for(const [key,file,hash] of [['js','app.js',v.jsHash],['css','app.css',v.cssHash]]){assert.equal(sha16(v[key]),hash);const r=await get('/'+file+'?v='+hash);assert.equal(r.status,200);assert.equal(await r.text(),v[key]);}
 const shell=await (await get('/')).text();assert.ok(shell.includes('app.js?v='+b.candidate.jsHash));assert.ok(shell.includes('app.css?v='+b.candidate.cssHash));assert.ok(shell.includes('id="ed-direction"'));
 assert.equal((await get('/app.js?v=unknown')).status,409);assert.equal(await (await get('/app.css?v=3.0.51')).text(),b.bridge.css);
 assert.equal((await (await get('/api/build')).json())['app.js'],b.candidate.jsHash);
});
