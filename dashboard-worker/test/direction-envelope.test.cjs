'use strict';
const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const s=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
const ctx={latinDigits:s=>String(s),normalizedDirection:v=>['inbound','outbound'].includes(v)?v:''};
vm.createContext(ctx);
vm.runInContext(s.slice(s.indexOf('  function protectedValues('),s.indexOf('  let enManual='))+s.slice(s.indexOf('  function envelopeDraft('),s.indexOf('  function proposeEnvelope('))+'\nthis.draft=envelopeDraft;',ctx);
const body='  سجل {{id}} 42 https://example.invalid/a.\r\n\r\n  Body content stays byte-for-byte.  ';
const ar=(g='عزيزي',thanks='شكرًا لتواصلك معي.\r\n')=>'حياك الله '+g+' {{name}}،\r\nمعك أحمد من فريق بولت.\r\n'+thanks+body+'\r\nفريق بولت';
const en=(thanks='Thank you for contacting me.\r\n')=>'Dear {{name}},\r\nThis is Ahmed from the Bolt team.\r\n'+thanks+body+'\r\nBolt Team';
test('explicit outbound transforms only recognized envelope across both roles, genders and languages',()=>{
 for(const role of ['rider','captain'])for(const gender of ['m','f']){
  const a=ctx.draft(ar(),'ar',gender,role,'safety','outbound'),e=ctx.draft(en(),'en',gender,role,'safety','outbound');
  assert.ok(a.includes(body));assert.ok(e.includes(body));
  assert.ok(!a.includes('لتواصلك معي'));assert.ok(!e.includes('Thank you for contacting'));
  assert.ok(a.includes('معاك أحمد من فريق السلامة.'));assert.ok(a.endsWith('فريق بولت للسلامة'));
  assert.ok(e.includes('This is Ahmed from the Bolt Safety team.'));assert.ok(e.endsWith('Bolt Safety Team'));
  assert.ok(a.startsWith('حياك الله '+(role==='rider'?(gender==='m'?'عزيزي':'عزيزتي'):(gender==='m'?'شريكنا':'شريكتنا'))));
 }
});
test('explicit inbound adds a single thanks when absent; body and EOL unchanged',()=>{
 const a=ctx.draft(ar('عزيزي',''),'ar','m','rider','normal','inbound'),e=ctx.draft(en(''),'en','f','rider','normal','inbound');
 assert.ok(a.includes(body));assert.ok(e.includes(body));assert.equal((a.match(/شكرًا لتواصلك معنا/g)||[]).length,1);assert.equal((e.match(/Thank you for contacting us/g)||[]).length,1);
});
test('old existing thanks updated without replacing embedded body or changing protected token',()=>{
 const a=ctx.draft(ar(),'ar','f','captain','normal','inbound');assert.ok(a.includes(body));assert.ok(a.includes('{{name}}'));assert.ok(a.includes('شكرًا لتواصلك معنا.'));
});
test('unknown direction, role, intro, signature, body-less or ambiguous thanks remains unchanged',()=>{
 assert.equal(ctx.draft(ar(),'ar','m','rider','normal',''),null);
 assert.equal(ctx.draft(ar(),'ar','m','notice','normal','outbound'),null);
 assert.equal(ctx.draft(ar().replace('معك أحمد','Different person'),'ar','m','rider','normal','outbound'),null);
 assert.equal(ctx.draft(en().replace('Bolt Team','Unknown sign'),'en','m','rider','normal','outbound'),null);
 assert.equal(ctx.draft(ar('عزيزي','شكرًا لتواصلك معي ونؤكد أن 42 باق.\r\n'),'ar','m','rider','normal','outbound'),null);
 assert.equal(ctx.draft(en().replace(body,body+'\r\nThank you for contacting us.'),'en','m','rider','normal','outbound'),null);
});
test('deliberate lost-placeholder asymmetry untouched per variant, no restoration',()=>{
 const a=ar().replace('{{id}}','literal item'),e=en().replace('{{id}}','{{الغرض المفقود}}');
 assert.ok(ctx.draft(a,'ar','m','rider','normal','outbound').includes('literal item'));
 assert.ok(ctx.draft(e,'en','m','rider','normal','outbound').includes('{{الغرض المفقود}}'));
});
