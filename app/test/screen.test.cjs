const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {casesForAudience,normalizeLibrary}=require('../src/library');
const manual=require('../src/manual');
const data={cases:[{id:'demo',title:'test',replies:[
  {id:'A',kind:'rider',ready:{m:'عربي',f:'عربية',en:'English'},compensation:{option:{m:'نسخة'}}},
  {id:'B',kind:'captain',ready:{m:'كابتن'},original:{m:'الأصل'}},
  {id:'C',kind:'staff',ready:{m:'داخلي'}}
]}]};
const once=normalizeLibrary(data),cached=normalizeLibrary(once);
test('mixed audiences stay separate',()=>{
 for(const [role,kind] of [['driver','captain'],['customer','rider']]){
 const cases=casesForAudience(cached.cases,role);
 assert.ok(cases.length && cases[0].replies.length);
 assert.ok(cases[0].replies.every(r=>r.kind===kind));
 }
});
test('no cross-audience fallback',()=>assert.deepEqual(casesForAudience(casesForAudience(once.cases,'driver'),'customer'),[]));
test('cache keeps English and explicit variants',()=>{
 assert.equal(cached.cases[0].replies[0].english.m,'English');
 assert.equal(cached.cases[0].replies[1].compensationLabel,'option');
});
test('Arabic original does not become English',()=>{
 assert.equal(manual.browse(cached,{audience:'driver',language:'en'}).cards.length,0);
});
test('screen path has no browser connection or cloud suggestion calls',()=>{
 const main=fs.readFileSync(path.join(__dirname,'../src/main.js'),'utf8');
 assert.doesNotMatch(main,/readViaCdp|readConversation\(|suggestWithAi|rephraseReply|9333|beehive\.bolt\.eu/);
 assert.match(main,/await readOcr/);
 const script=fs.readFileSync(path.join(__dirname,'../src/ps/ocr.ps1'),'utf8');
 assert.doesNotMatch(script,/CopyFromScreen/);
 assert.match(script,/PrintWindow/);
});

test('Western digits in UI and clipboard, including Persian and leading zeros',()=>{
  for(const file of ['main.js','renderer/app.js']){
    const code=fs.readFileSync(path.join(__dirname,'../src',file),'utf8');
    const line=code.match(/^const latinDigits = .*$/m)[0];
    assert.equal(require('node:vm').runInNewContext(line+'\nlatinDigits("٠۰1٢۳٤٥۶٧۸٩")'),'00123456789');
  }
});

test('related replies keep both stages, isolate audiences and require reviewed English',()=>{
 const cases=['s6-04','s6-05','s6-06'].map((id,i)=>({id,title:'Example '+i,replies:[{id:id+'r',title:'Message '+i,stage:'Step '+i,kind:i?'captain':'rider',ready:{m:'AR'+i,en:i===1?'EN':''}}]}));
 const lib=normalizeLibrary(normalizeLibrary({cases}));
 const driver=manual.browse(lib,{audience:'driver'}).cards;
 assert.equal(driver.length,1);
 assert.deepEqual(driver[0].choices.map(x=>x.card.stage),['Step 1','Step 2']);
 const en=manual.browse(lib,{audience:'driver',language:'en'}).cards[0];
 assert.equal(en.choices[0].card.rawM,'EN');
 assert.equal(en.choices[1].card,null);
 assert.equal(manual.browse(lib,{audience:'customer'}).cards[0].rawM,'AR0');
});
