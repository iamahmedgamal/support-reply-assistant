'use strict';
// Manual smoke: requires locally available Playwright and Chromium. Network loopback only.
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const { chromium }=require('playwright');
(async()=>{
 const worker=(await import(process.env.BEEHIVE_WORKER_ENTRY ? require('node:url').pathToFileURL(process.env.BEEHIVE_WORKER_ENTRY).href : '../src/worker.js')).default;
 const fixture={hubs:[{id:'hub-customers',name:'العملاء',desc:'حالات تجريبية',order:1},{id:'hub-safety',name:'السلامة',desc:'حالات تجريبية',order:2},{id:'hub-lost',name:'المفقودات',desc:'حالات تجريبية',order:3},{id:'hub-captains',name:'دعم الكباتن',desc:'حالات تجريبية',order:4}],sections:[{id:'general',name:'اختبار عام',hub:'hub-customers',order:1},{id:'safety-demo',name:'اختبار سيفتي',hub:'hub-safety',order:2},{id:'lost-demo',name:'اختبار مفقودات',hub:'hub-lost',order:3},{id:'captain-demo',name:'اختبار كابتن',hub:'hub-captains',order:4}],cases:[
 {id:'testcase',title:'اختبار ألف',section:'general',sectionName:'اختبار عام',order:1,replies:[{id:'sample-r',kind:'rider',stage:'',title:'تجربة',body:'رمز اختباري 42',f:'رمز اختباري 42',en:'Test code 42',enf:'Test code 42',orig:'رمز اختباري 42',prov:'src',full:true,review:false,fields:[]}]},
 {id:'testcase2',title:'اختبار باء',section:'general',sectionName:'اختبار عام',order:2,replies:[{id:'sample-r2',kind:'rider',stage:'',title:'تجربة ثانية',body:'نموذج اختباري 42',f:'نموذج اختباري 42',en:'Sample code 42',enf:'',orig:'نموذج اختباري 42',prov:'src',full:true,review:false,fields:[]}]}
 ]};
 const storage=new Map([['data:cases.js','window.CASES_DATA='+JSON.stringify(fixture)+';'],['data:procedures.js','window.PROCEDURES={};'],['data:templates.js','window.TEMPLATE_DATA={templates:[]};']]);
 const writes=[];let aiCalls=0;
 const env={SESSION_SECRET:'synthetic-smoke-secret-not-used-in-production',STORE:{get:async k=>storage.get(k)||null,put:async(k,v)=>{storage.set(k,v);writes.push(k)}},AI:{run:async()=>{aiCalls++;throw Error('No AI calls')}},ASSETS:{fetch:async req=>{
  const p=new URL(req.url).pathname, file=path.join(__dirname,'../public',p==='/index.html'?'index.html':p);
  try{let body=await fs.readFile(file);
    if(p==="/app.js")body=body.toString().replace(/\}\)\(\);\s*$/, "window.__syntheticExport=buildLibraryExport;})();");
    return new Response(body,{headers:{'content-type':p.endsWith('.js')?'application/javascript':p.endsWith('.css')?'text/css':p.endsWith('.html')?'text/html':'application/octet-stream'}})}catch{return new Response('missing',{status:404})}
 }}};
 const server=http.createServer(async(req,res)=>{
  try{const chunks=[];for await(const b of req)chunks.push(b);const body=Buffer.concat(chunks);
   const response=await worker.fetch(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body}: {})}),env);
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  }catch(e){res.writeHead(500);res.end(String(e));}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||chromium.executablePath(),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const context=await browser.newContext({viewport:{width:1400,height:1000}});
  await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const exp=Math.floor(Date.now()/1000)+3600;const sig=crypto.createHmac('sha256',env.SESSION_SECRET).update(exp+'.owner').digest('base64');
  await context.addCookies([{name:'tpl_sess',value:exp+'.owner.'+sig,url:origin}]);
  await context.addInitScript(()=>{Object.defineProperty(globalThis,'Translator',{value:undefined,configurable:true});});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(origin);await page.locator('#app').waitFor({state:'visible',timeout:8000});
  assert.equal(writes.length,0,'opening must never write mock KV');assert.equal(await page.locator('#cards .card').count(),4);
  const baseline=await page.evaluate(()=>window.__syntheticExport());
  const output=process.env.BEEHIVE_SCREEN_DIR;
  if(output)await page.screenshot({path:path.join(output,'dashboard-home-mock.png'),fullPage:true});
  await page.locator('#global-search').fill('اختبار ألف');
  await page.locator('#search-list button').filter({hasText:'اختبار ألف'}).first().click();
  await page.locator('#reply-list button.edit').first().click();await page.locator('#editor').waitFor({state:'visible'});
  assert.equal(await page.locator('#ed-f').inputValue(),'رمز اختباري 42');
  await page.locator('#ed-device-en').click();assert.match(await page.locator('#ed-device-status').textContent(),/لا يدعم/);
  assert.equal(aiCalls,0);
  await page.locator('#ed-body').fill('نموذج اختباري 42');
  await page.locator('#ed-suggestion').waitFor({state:'visible',timeout:4000});
  assert.equal(await page.locator('#ed-en').inputValue(),'Test code 42');
  if(output)await page.locator('#editor').screenshot({path:path.join(output,'dashboard-editor-draft-mock.png')});
  await page.locator('#ed-suggestion-apply').click();
  assert.equal(await page.locator('#ed-en').inputValue(),'Sample code 42');
  assert.equal(await page.locator('#ed-variants-reviewed').isChecked(),false);
  await page.locator('#ed-f').fill('نموذج اختباري مؤنث 42');
  await page.locator('#ed-enf').fill('Sample code female 42');
  await page.locator('#ed-save').click();
  assert.equal(writes.length,0,'unreviewed form must not save');
  await page.locator('#ed-variants-reviewed').check();page.once('dialog',d=>d.accept());
  await page.locator('#ed-save').click();await page.locator('#editor').waitFor({state:'hidden',timeout:5000});
  const stored=JSON.parse(storage.get('store:v1'));const v=stored.overrides['testcase|sample-r'];
  assert.equal(v.f,'نموذج اختباري مؤنث 42');assert.equal(v.enf,'Sample code female 42');assert.equal(v.variantsReviewed,true);
  await page.waitForTimeout(300);
  assert.equal(storage.has('library:v1'),false,'generic save must not publish library');
  // Explicit sync with missing GET must not POST or write to KV.
  await page.locator('#brand-home').click();let postCount=0;page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/api/library'))postCount++});
  await page.locator('#sync-library').click();await page.waitForTimeout(200);
  assert.equal(postCount,0);assert.equal(storage.has('library:v1'),false);
  // Inject a complete prior published mock snapshot directly, not a Worker write.
  storage.set('library:v1',JSON.stringify(baseline));
  page.once('dialog',d=>d.accept());await page.locator('#sync-library').click();
  await page.waitForFunction(()=>document.querySelector('#sync-status').textContent.includes('اتزامنت'));
  assert.equal(postCount,1);
  assert.equal(writes.filter(k=>k.startsWith('library:prev:')).length,1);
  const lib=JSON.parse(storage.get('library:v1'));
  const ready=lib.cases.find(c=>c.id==='testcase').replies[0].ready;
  assert.match(ready.f,/نموذج اختباري مؤنث 42/);assert.match(ready.en_f,/Sample code female 42/);
  assert.equal(lib.cases.find(c=>c.id==='testcase2').replies[0].ready.f,'','unverified identical source feminine must not export a generated form');
  if(require('node:fs').existsSync(path.join(__dirname,'../../app/src/renderer/reply-variant.js'))){
  // Actual dashboard export, consumed by the separately patched desktop modules.
  const {normalizeLibrary}=require('../../app/src/library');
  const {chooseVariant}=require('../../app/src/renderer/reply-variant');
  const {browse,englishOf}=require('../../app/src/manual');
  const missing=lib.cases.find(c=>c.id==='testcase2').replies[0].ready;
  assert.equal(missing.en_f,null,'unverified English feminine is not created');
  const normalized=normalizeLibrary(lib);
  const n1=normalized.cases.find(c=>c.id==='testcase').replies[0];
  const n2=normalized.cases.find(c=>c.id==='testcase2').replies[0];
  assert.equal(n1.ready.m,ready.m);assert.equal(n1.ready.f,ready.f);
  assert.deepEqual(englishOf(n1),{m:ready.en,f:ready.en_f});
  assert.equal(n2.ready.f,'');assert.equal(englishOf(n2).f,'');
  const cardsAr=browse(normalized,{language:'ar',gender:'female'}).cards;
  const cardsEn=browse(normalized,{language:'en',gender:'female'}).cards;
  const card=(cards,id)=>cards.find(x=>x.id===id);
  assert.equal(chooseVariant({...card(cardsAr,'testcase'),language:'ar'},'f').body,ready.f);
  assert.equal(chooseVariant({...card(cardsEn,'testcase'),language:'en'},'f').body,ready.en_f);
  assert.equal(chooseVariant({...card(cardsAr,'testcase2'),language:'ar'},'f').body,'');
  assert.equal(chooseVariant({...card(cardsEn,'testcase2'),language:'en'},'f').body,'');
  // Both approved and missing explicit gender forms survive desktop cache-format normalization.
  const reloaded=normalizeLibrary(JSON.parse(JSON.stringify(normalized)));
  assert.equal(reloaded.cases.find(c=>c.id==='testcase').replies[0].ready.f,ready.f);
  assert.equal(englishOf(reloaded.cases.find(c=>c.id==='testcase2').replies[0]).f,'');
  console.log('PASS: live synthetic dashboard export → desktop normalization / manual cards / explicit gender guard / cache-format round-trip; missing AR/EN female fail closed.');

  }else console.log('Desktop compatibility check skipped in dashboard-only checkout; combined checkout test is separate.');
  // A fully populated legacy publication with a corresponding old override.
  const legacyStore=JSON.parse(storage.get("store:v1"));
  const at="2026-12-25T00:00:00Z";
  legacyStore.overrides["testcase2|sample-r2"]={body:"نموذج اختباري 42",en:"Sample code 42",at,by:"owner"};
  storage.set("store:v1",JSON.stringify(legacyStore));
  const legacyRow=lib.cases.find(c=>c.id==="testcase2").replies[0];
  legacyRow.edited={at,by:"owner"};
  legacyRow.ready={m:"نص منشور مذكر 42",f:"نص منشور مؤنث 42",en:"Published masculine 42",en_f:"Published feminine 42",en_review:false};
  storage.set("library:v1",JSON.stringify(lib));
  const readonlyWrites=writes.length;
  await page.reload();await page.locator("#app").waitFor({state:"visible"});
  await page.locator("#global-search").fill("اختبار باء");
  await page.locator("#search-list button").filter({hasText:"اختبار باء"}).first().click();
  await page.getByRole("button",{name:/مؤنث/}).filter({visible:true}).first().click();
  const block=page.locator('#reply-list [data-rid="sample-r2"]');
  assert.equal(await block.locator(".reply:not(.reply-en)").textContent(),"نص منشور مؤنث 42");
  assert.equal(await block.locator(".copy").isEnabled(),true);
  await context.grantPermissions(["clipboard-read","clipboard-write"],{origin});
  await block.locator(".copy").click();
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),"نص منشور مؤنث 42");
  assert.match(await block.locator(".legacy-ready").textContent(),/في انتظار المراجعة/);
  assert.equal(await block.locator(".reply-en").textContent(),"Published feminine 42");
  assert.equal(writes.length,readonlyWrites);
  await block.locator("button.edit").click();
  assert.equal(await page.locator("#ed-f").inputValue(),"نص منشور مؤنث 42");
  assert.equal(await page.locator("#ed-enf").inputValue(),"Published feminine 42");
  assert.equal(await page.locator("#ed-variants-reviewed").isChecked(),false);
  console.log("PASS: real dashboard legacy store + fully populated publication, exact female AR/EN, copy enabled, legacy review label, no writes, editor no auto-approval.");
  // Direction remains unknown on legacy rows. Selecting never mutates content.
  assert.equal(await page.locator("#ed-direction").inputValue(),"");
  const arBody="متن تجريبي {{id}} 42";
  const enBody="Synthetic substantive body {{id}} 42";
  const arabic=g=>"حياك الله "+g+" {{name}}،\nمعك أحمد من فريق بولت.\nشكرًا لتواصلك معي.\n"+arBody+"\nفريق بولت";
  const english="Dear {{name}},\nThis is Ahmed from the Bolt team.\nThank you for contacting me.\n"+enBody+"\nBolt Team";
  await page.locator("#ed-body").fill(arabic("عزيزي"));await page.locator("#ed-f").fill(arabic("عزيزتي"));
  await page.locator("#ed-en").fill(english);await page.locator("#ed-enf").fill(english);
  await page.locator("#ed-direction").selectOption("outbound");
  assert.equal(await page.locator("#ed-en").inputValue(),english);
  page.once("dialog",d=>d.accept());await page.locator("#ed-envelope").click();
  for(const id of ["#ed-body","#ed-f"]) {
    const v=await page.locator(id).inputValue();assert.ok(v.includes(arBody));assert.ok(!v.includes("لتواصلك معي"));assert.ok(v.includes("معاك أحمد"));
  }
  for(const id of ["#ed-en","#ed-enf"]) {
    const v=await page.locator(id).inputValue();assert.ok(v.includes(enBody));assert.ok(!v.includes("Thank you for contacting"));
  }
  assert.equal(await page.locator("#ed-variants-reviewed").isChecked(),false);
  await page.locator("#ed-variants-reviewed").check();page.once("dialog",d=>d.accept());await page.locator("#ed-save").click();
  await page.locator("#editor").waitFor({state:"hidden",timeout:5000});
  const directional=JSON.parse(storage.get("store:v1")).overrides["testcase2|sample-r2"];
  assert.equal(directional.direction,"outbound");assert.equal(directional.variantsReviewed,true);assert.ok(directional.en.includes(enBody));
  assert.equal(postCount,1,"direction review must not implicitly publish");
  assert.equal(JSON.parse(storage.get("library:v1")).cases.find(c=>c.id==="testcase2").replies[0].ready.f,"نص منشور مؤنث 42");
  console.log("PASS: real explicit direction selection, no automatic mutation; confirmed envelope-only draft, all four reviewed forms persisted locally, no library publication.");
  const response=await page.request.post(origin+'/api/translate',{data:{text:'synthetic only'}});
  assert.equal(response.status(),410);assert.equal(aiCalls,0);
  assert.deepEqual(errors,[]);
  await page.setViewportSize({width:390,height:844});await page.reload();await page.locator('#app').waitFor({state:'visible'});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'mobile no horizontal overflow');
  if(output)await page.screenshot({path:path.join(output,'dashboard-mobile-mock.png'),fullPage:true});
  console.log('PASS: real dashboard + real worker routes + memory KV; open read-only, search/edit, draft review, approval gate, persisted/exported variants, remote translation blocked, unsupported browser Translator fallback, explicit owner sync only, missing GET zero POST, previous library backup, mobile no overflow.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
