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
test('screen path is local and never invokes PowerShell or browser APIs',()=>{
 const main=fs.readFileSync(path.join(__dirname,'../src/main.js'),'utf8');
 assert.doesNotMatch(main,/readViaCdp|readConversation\(|suggestWithAi|rephraseReply|9333|beehive\.bolt\.eu|listBrowserWindows\(|readOcr\(/);
 assert.match(main,/await readWindow\(desktopCapturer/);
 const screen=fs.readFileSync(path.join(__dirname,'../src/screen-ocr.js'),'utf8');
 assert.match(screen,/types:\['window'\]/);
 assert.doesNotMatch(screen,/fetch\(|powershell\.exe|execFile\(|spawn\(/);
});
test('window picker excludes other apps and the panel; ambiguity requires user action',()=>{
 const {chooseWindow}=require('../src/screen-ocr');
 const a={id:'window:1:0',name:'Beehive - Google Chrome'};
 const b={id:'window:2:0',name:'ردود Beehive'};
 assert.equal(chooseWindow([a,b]),a);
 assert.equal(chooseWindow([b]),null);
 assert.equal(chooseWindow([a,{...a,id:'window:3:0'}]),null);
});
test('left-aligned short customer bubbles survive OCR crop',()=>{
 const {analyzeBlocks,chatCrop}=require('../src/screen-ocr');
 const {classifyLines,pendingReply}=require('../src/reader');
 const rows=[{text:'عندي مشكلة في الرحلة',bbox:{x0:40,y0:420,x1:220,y1:440},confidence:90},{text:'أرجو التحقق',bbox:{x0:40,y0:460,x1:115,y1:480},confidence:90},{text:'Yesterday, 23:59',bbox:{x0:40,y0:492,x1:200,y1:510},confidence:90}];
 const analysis=analyzeBlocks([{paragraphs:[{lines:rows}]}],{width:1000,height:600});
 assert.equal(analysis.messageLike,2);
 assert.equal(pendingReply(classifyLines(analysis,'left',[])).target.text,'أرجو التحقق');
 const crop=chatCrop({width:2048,height:1080});assert.ok(crop.x>400 && crop.width>1000 && crop.y>100 && crop.y+crop.height<1000);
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
test('window selection only resolves an eligible Beehive window, never unrelated windows',()=>{
 const {chooseWindow}=require('../src/screen-ocr');
 const a={id:'window:1:0',name:'Beehive - Google Chrome'}, b={id:'window:2:0',name:'Beehive - Microsoft Edge'}, c={id:'window:3:0',name:'Personal - Chrome'};
 assert.equal(chooseWindow([a,b,c]),null);
 assert.equal(chooseWindow([a,b,c],b.id),b);
 assert.equal(chooseWindow([a,b,c],c.id),null);
 assert.equal(chooseWindow([a,b,c],'window:99:0'),null);
 assert.equal(chooseWindow([{id:'window:4:0',name:'Beehive - Case 123'}]).id,'window:4:0');
});

test('workflow browsing groups only matching recipients and keeps source conditions', () => {
  const {normalizeLibrary,casesForAudience}=require('../src/library');
  const manual=require('../src/manual');
  const raw={cases:[
    {id:'a',title:'First condition',section:'payment',family_id:'a',family_title:'Payment',family_rank:0,replies:[{id:'a-r',kind:'rider',workflow_rank:1,ready:{m:'First',en:'First'}}]},
    {id:'b',title:'Second condition',section:'payment',family_id:'a',family_title:'Payment',family_rank:0,replies:[{id:'b-r',kind:'rider',workflow_rank:0,ready:{m:'Second',en:'Second'}},{id:'b-c',kind:'captain',ready:{m:'Captain',en:'Captain'}}]},
  ]};
  const library=normalizeLibrary(raw); 
  const exact=casesForAudience(library.cases,'customer');assert.equal(exact.length,2);
  const grouped=manual.browse(library,{audience:'customer',language:'en'});assert.equal(grouped.cards.length,1);
  assert.equal(grouped.cards[0].caseTitle,'Payment');
  assert.deepEqual(grouped.cards[0].choices.map(x=>x.card.replyId),['b-r','a-r']);
  assert.ok(grouped.cards[0].choices[0].label.includes('Second condition'));
  const captain=manual.browse(library,{audience:'driver',language:'en'});assert.equal(captain.cards[0].replyId,'b-c');
});


test('private note footer cannot close a customer turn; both messages remain for matching',()=>{
 const {analyzeBlocks,issueFromHeader}=require('../src/screen-ocr');
 const {classifyLines,pendingReply}=require('../src/reader');
 const {buildTranscript}=require('../src/context');
 const row=(text,x,y,w)=>({text,bbox:{x0:x,y0:y,x1:x+w,y1:y+15},confidence:90});
 const blocks=[{paragraphs:[{lines:[
   row('وصلت الموقع من نص ساعة تقريبا',40,390,220),
   row('والحين الرحلة قائمة',40,425,160),
   row('Customer · Today, 09:00',40,455,180),
   row('عميل',900,490,45),
   row('Agent · Today, 09:07 · Internal Note',730,515,255),
 ]}]}];
 const analysis=analyzeBlocks(blocks,{width:1000,height:600});
 const lines=classifyLines(analysis,'left',[]);
 assert.equal(lines.at(-1).role,'internal');
 assert.ok(!lines.some(l=>l.text.includes('Internal Note')));
 const verdict=pendingReply(lines);
 assert.equal(verdict.pending,true);
 assert.equal(verdict.target.text,'والحين الرحلة قائمة');
 assert.equal(verdict.contextText,'وصلت الموقع من نص ساعة تقريبا والحين الرحلة قائمة');
 const transcript=buildTranscript({...analysis,lines},{customerSide:'left'});
 assert.equal(transcript.customerTurns,2);
 assert.equal(transcript.agentTurns,0);
 assert.equal(issueFromHeader("Select Issues My driver didn't finish the trip on time").query,'الكابتن لم ينهي الرحلة');
 assert.equal(issueFromHeader('Select Issues Trip fare'),null);
});
test('uncertain right-side text does not prevent suggestions',()=>{
 const {classifyLines,pendingReply}=require('../src/reader');
 const lines=classifyLines({screenOnly:true,lines:[{text:'الرحلة قائمة',side:'left',tp:1},{text:'عميل',side:'right',tp:2}]},'left',[]);
 const v=pendingReply(lines);
 assert.equal(v.pending,true);assert.equal(v.uncertain,true);
});
test('only positively identified public reply can close a turn; later customer reopens',()=>{
 const {classifyLines,pendingReply}=require('../src/reader');
 const lines=classifyLines({screenOnly:true,lines:[{text:'الرحلة قائمة',side:'left',tp:1},{text:'أهلًا',side:'right',tp:2,confirmedPublic:true}]},'left',[]);
 assert.equal(pendingReply(lines).pending,false);
 const later={text:'لم تنته حتى الآن',role:'customer',tp:3};
 assert.equal(pendingReply([...lines,later]).contextText,later.text);
});

test('identity comes from the case panel header, Persona and ORDER DETAILS',()=>{
  const {identityFromText,identityCrop}=require('../src/screen-ocr');
  const {nameCandidates}=require('../src/reader');
  const panel=[
    'NQ','Nazli Quliyeva','Rider','CONTACT DETAILS','Persona','Rider','ID 340852368',
    'Email nazliquliyeva454@icloud.com','Phone +966538538944','Brand Bolt','Source Trip anomaly detection',
    'Reputation Trusted (70)','Business User No','ORDER DETAILS','Order ID 3218625000','Order system Taxi',
    'City Riyadh City','Country Saudi Arabia','Language','English, American','Safety level Significant','Tier Safety'
  ].join('\n');
  assert.deepEqual(identityFromText(panel),{name:'Nazli Quliyeva',role:'customer',audience:'customer',language:'English, American'});
  const captain=identityFromText(['AH','Ahmed Ali','Driver','Persona','Driver','Language','Arabic'].join('\n'));
  assert.equal(captain.name,'Ahmed Ali');
  assert.equal(captain.role,'driver');
  assert.equal(captain.language,'Arabic');
  // الأوليات مش اسم، والدور لوحده من غير اسم مش اسم
  assert.equal(identityFromText(['NQ','Rider','Persona','Rider'].join('\n')).name,'');
  assert.equal(identityFromText('Driver Name: مازلت احتاج للمساعدة'),null);
  assert.equal(identityFromText('Rider Name\nRider\nStatus'),null);
  assert.deepEqual(nameCandidates({lines:[{text:'مازلت احتاج للمساعدة',side:'left'}]}),[]);
  assert.equal(nameCandidates({identity:identityFromText('Driver Name: Example Person')})[0].text,'Example Person');
  const crop=identityCrop({width:1920,height:1080});assert.ok(crop.x>=1500 && crop.y>=0 && crop.height>600);
});

test('the customer name in the reply follows the customer language, never a guess',()=>{
  const {firstName}=require('../src/names');
  const {acceptArabic}=require('../src/translit');
  assert.equal(firstName('Nazli Quliyeva'),'Nazli');
  // التحويل المقبول: عربي ومفيهوش حروف لاتينية ومش جملة
  assert.equal(acceptArabic('نازلي'),'نازلي');
  assert.equal(acceptArabic(''),'');
  assert.equal(acceptArabic('Nazli'),'');
  assert.equal(acceptArabic('نازلي Quliyeva'),'');
  assert.equal(acceptArabic('اسم غير معروف'),'');
  const main=fs.readFileSync(path.join(__dirname,'../src/main.js'),'utf8');
  // اللغة من ORDER DETAILS، والاسم الأول بس، والفشل بيرجع مفيش اسم
  assert.match(main,/function customerLanguage\(\)/);
  assert.match(main,/arabic\|عربي/);
  assert.match(main,/if \(lang === 'en'\) return first;/);
  assert.match(main,/if \(lang !== 'ar'\) return '';/);
  assert.match(main,/await translit\.toArabic\(first/);
  // مفيش «حضرتك» كبديل للاسم
  const renderer=fs.readFileSync(path.join(__dirname,'../src/renderer/app.js'),'utf8');
  assert.doesNotMatch(renderer,/حضرتك/);
  assert.match(renderer,/dropNameToken\(body, token\)/);
});
test('a follow-up uses actual visible complaint; conflicting or absent tag never injects a reply',()=>{
  const {complaintQuery,rankEvidence}=require('../src/matcher');
  const lines=[{role:'customer',text:'السائق اتخذ طريق مختلف'},{role:'internal',text:'تهديد'},{role:'customer',text:'مازلت احتاج للمساعدة'}];
  assert.equal(complaintQuery('مازلت احتاج للمساعدة',lines),'السائق اتخذ طريق مختلف');
  assert.equal(complaintQuery('مازلت احتاج للمساعدة',[]),'');
  const chat=[{id:'route',percent:72},{id:'other',percent:42}],tag=[{id:'wrong',percent:95}];
  assert.deepEqual(rankEvidence(chat,tag).map(c=>c.id),['route']);
  assert.deepEqual(rankEvidence([],tag),[]);
  assert.equal(rankEvidence(chat,[])[0].id,'route');
  assert.equal(rankEvidence(chat,[{id:'route',percent:100}])[0].tagAgrees,true);
});
test('visible issue tags are optional cues, including poor route',()=>{
  const {issueFromHeader}=require('../src/screen-ocr');
  assert.equal(issueFromHeader('Select Issues'),null);
  assert.equal(issueFromHeader('Select Issues My driver took a poor route').label,'My driver took a poor route');
});

test('new complaint is not treated as a generic follow-up and previous resolved issues stay separate',()=>{
 const {isFollowup,complaintQuery,rankEvidence}=require('../src/matcher');
 assert.equal(isFollowup('لا السائق لم ينهي الرحلة'),false);
 assert.equal(isFollowup('still my driver took a poor route'),false);
 assert.equal(isFollowup('مازلت احتاج للمساعدة'),true);
 const lines=[{role:'customer',text:'Old topic'},{role:'team',text:'Resolved'},{role:'customer',text:'New issue'},{role:'customer',text:'شكرا'}];
 assert.equal(complaintQuery('New issue شكرا',lines),'New issue');
 assert.equal(complaintQuery('شكرا',[{role:'customer',text:'Earlier issue'},{role:'team',text:'Reply'},{role:'customer',text:'شكرا'}]),'Earlier issue');
 assert.deepEqual(rankEvidence([{id:'low',percent:40},{id:'high',percent:91}],[]).map(x=>x.id),['high']);
});

test('reply eligibility blocks incomplete and unreviewed variants consistently',()=>{
 const {replyEligible,stageChoices}=require('../src/manual');
 const valid={id:'ok',kind:'rider',ready:{m:'Example'},english:{m:'Example',review:false}};
 const locked={...valid,id:'locked',ready:{m:'Example',en_review:true}};
 assert.equal(replyEligible(valid,'en'),true);
 assert.equal(replyEligible(locked,'en'),false);
 assert.equal(replyEligible({...valid,prov:'ours'},'ar'),false);
 assert.equal(replyEligible({...valid,missing:true},'ar'),false);
 assert.equal(replyEligible({...valid,kind:'staff'},'ar'),false);
 const choices=stageChoices({id:'sample',title:'Example',replies:[valid,locked]},{language:'en'});
 assert.ok(choices[0].card);assert.equal(choices[1].card,null);
});

test('updates download and install on quit without a hidden restart, and shortcuts stay off Chrome keys',()=>{
  const main=fs.readFileSync(path.join(__dirname,'../src/main.js'),'utf8');
  // أوتو أبديت حقيقي: تنزيل تلقائي + تثبيت عند القفل. مفيش إعادة تشغيل صامتة أثناء الشغل.
  assert.match(main,/autoUpdater\.autoDownload = true/);
  assert.match(main,/autoUpdater\.autoInstallOnAppQuit = true/);
  assert.doesNotMatch(main,/quitAndInstall\(true/);
  assert.doesNotMatch(main,/CommandOrControl\+Shift\+[RC]/);
  assert.match(main,/CommandOrControl\+Alt\+R/);
  assert.match(main,/CommandOrControl\+Alt\+C/);
  assert.doesNotMatch(main,/'screen-saver'/);
  const html=fs.readFileSync(path.join(__dirname,'../src/renderer/index.html'),'utf8');
  assert.doesNotMatch(html,/Alfred/);
});
test('ai module is language detection only',()=>{
  const ai=require('../src/ai');
  assert.deepEqual(Object.keys(ai),['detectLanguage']);
  assert.equal(ai.detectLanguage('مرحبا hello'),'ar');
});

test('reader module never shells out',()=>{
  const reader=fs.readFileSync(path.join(__dirname,'../src/reader.js'),'utf8');
  assert.doesNotMatch(reader,/powershell\.exe|child_process|spawn\(/);
  assert.equal(fs.existsSync(path.join(__dirname,'../src/ps')),false);
});

test('updater module only checks the version, it never downloads or shells out',()=>{
  const u=fs.readFileSync(path.join(__dirname,'../src/updater.js'),'utf8');
  assert.doesNotMatch(u,/powershell\.exe|\.zip|createWriteStream|child_process|spawn\(/i);
  assert.match(u,/checkForUpdate/);
});

test('customer name goes into the reply as a first name only',()=>{
  const {firstName}=require('../src/names');
  assert.equal(firstName('محمد أحمد علي'),'محمد');
  assert.equal(firstName('  سارة   عبدالله '),'سارة');
  assert.equal(firstName('عبد الله محمد'),'عبد الله');
  assert.equal(firstName('أبو بكر سالم'),'أبو بكر');
  assert.equal(firstName('Mohamed Ali Hassan'),'Mohamed');
  assert.equal(firstName(''),'');
  // الاسم الأول هو اللي بيتحط في {{اسم العميل}}، مش الاسم بالكامل
  const renderer=fs.readFileSync(path.join(__dirname,'../src/renderer/app.js'),'utf8');
  assert.match(renderer,/const name = firstName\(String\(state\.name \|\| state\.customerFirstName/);
  const main=fs.readFileSync(path.join(__dirname,'../src/main.js'),'utf8');
  assert.match(main,/customerFirstName: firstName\(customerName\)/);
});

test('employee name is replaced at display time only, inside the greeting frame',()=>{
  const {detectAgentName,fillAgentName}=require('../src/names');
  const body='حياك الله عزيزي محمد، شكرًا لتواصلك معنا. معك أحمد من فريق السلامة.';
  assert.equal(detectAgentName(body),'أحمد');
  assert.equal(fillAgentName(body,'أحمد','خالد'),'حياك الله عزيزي محمد، شكرًا لتواصلك معنا. معك خالد من فريق السلامة.');
  // اسم عميل اسمه أحمد ما يتلمسش
  const customer='العميل أحمد قال إنه استلم الطلب. معك أحمد من فريق بولت.';
  assert.equal(fillAgentName(customer,'أحمد','خالد'),'العميل أحمد قال إنه استلم الطلب. معك خالد من فريق بولت.');
  assert.equal(fillAgentName('Hi, I am Ahmed from the Bolt team.','Ahmed','Khaled'),'Hi, I am Khaled from the Bolt team.');
  assert.equal(fillAgentName(body,'أحمد','أحمد'),body);
  assert.equal(fillAgentName(body,'','خالد'),body);
  assert.equal(detectAgentName('This is Khaled from the Bolt team'),'Khaled');
  // نفس الدالة في الواجهة: مفيش نسختين مختلفتين
  const renderer=fs.readFileSync(path.join(__dirname,'../src/renderer/app.js'),'utf8');
  const pick=(src,name)=>{
    const start=src.indexOf('function '+name+'(');
    assert.ok(start>=0,'missing '+name);
    let depth=0,i=src.indexOf('{',start);
    for(let j=i;j<src.length;j++){ if(src[j]==='{')depth++; else if(src[j]==='}'){depth--; if(!depth)return src.slice(start,j+1).replace(/\/\/[^\n]*/g,'').replace(/\s+/g,' ');} }
    return '';
  };
  for(const fn of ['firstName','fillAgentName']) assert.equal(pick(renderer,fn),pick(fs.readFileSync(path.join(__dirname,'../src/names.js'),'utf8'),fn),fn);
});

test('the employee name has a saved setting that survives a restart',()=>{
  const main=fs.readFileSync(path.join(__dirname,'../src/main.js'),'utf8');
  assert.match(main,/ipcMain\.handle\('set-agent-name'/);
  assert.match(main,/config\.agentName = name/);
  assert.match(main,/settings\.save\(configDir, config\)/);
  assert.match(main,/return saved \|\| libraryAgentName\(\) \|\| 'أحمد'/);
  assert.match(main,/agentName: agentName\(\)/);
  assert.match(main,/libraryAgentName: libraryAgentName\(\)/);
  const preload=fs.readFileSync(path.join(__dirname,'../src/preload.js'),'utf8');
  assert.match(preload,/setAgentName: \(value\) => ipcRenderer\.invoke\('set-agent-name', value\)/);
  const html=fs.readFileSync(path.join(__dirname,'../src/renderer/index.html'),'utf8');
  assert.match(html,/id="agent-name"/);
  const lib=require('../src/library');
  const normalized=lib.normalizeLibrary({agent_name:'أحمد',cases:[{id:'x',title:'t',replies:[{id:'r',kind:'rider',ready:{m:'م'}}]}]});
  assert.equal(normalized.agentName,'أحمد');
});

test('the name is read from the case header in Arabic or Latin, initials excluded',()=>{
  const {identityFromText}=require('../src/screen-ocr');
  const real=['ل','لمى','Lama','Rider','CONTACT DETAILS','Persona','Rider','Language','Arabic'].join('\n');
  assert.equal(identityFromText(real).name,'لمى');
  const noRole=['ل','لمى','Lama','CONTACT DETAILS','Persona','Rider','Language','Arabic'].join('\n');
  assert.equal(identityFromText(noRole).name,'لمى');
  const english=['NQ','Nazli Quliyeva','Rider','Persona','Rider','Language','English, American'].join('\n');
  assert.equal(identityFromText(english).name,'Nazli Quliyeva');
  const merged=['ل','لمى Lama','Rider','Language','Arabic'].join('\n');
  assert.equal(identityFromText(merged).name,'لمى');
  const initialOnly=['ل','Rider','Language','Arabic'].join('\n');
  assert.equal(identityFromText(initialOnly).name,'');
});

test('no template is suggested below the minimum similarity; the nearest three are shown instead',()=>{
  const main=fs.readFileSync(path.join(__dirname,'../src/main.js'),'utf8');
  assert.match(main,/const MIN_SUGGEST_PERCENT = 65;/);
  assert.match(main,/if \(candidates\[0\]\.percent < MIN_SUGGEST_PERCENT\)/);
  assert.match(main,/nearMisses: candidates\.slice\(0,3\)/);
  const renderer=fs.readFileSync(path.join(__dirname,'../src/renderer/app.js'),'utf8');
  assert.match(renderer,/state\.nearMisses/);
  assert.match(renderer,/أقرب حالات/);
  // الاسم اللي مش مقروء ليه سبب ظاهر
  assert.match(main,/nameNote: customerName \? '' :/);
});

test('a safety report never opens with an apology, and the match gate needs real evidence',()=>{
  const {isSafetyCase,isApologyFirst,TUNING}=require('../src/matcher');
  assert.equal(isSafetyCase({title:'تحرش لفظي - عميل',hubName:'السلامة',sectionName:'قضايا سلوك السائق والتحرش'}),true);
  assert.equal(isSafetyCase({title:'تأخير في الرحلة',hubName:'خدمة العملاء',sectionName:'التأخير'}),false);
  assert.equal(isApologyFirst('حياك الله عزيزي، نأسف لما تعرضت له، وسيتم اتخاذ الإجراء.'),true);
  assert.equal(isApologyFirst('حياك الله عزيزي، نأسف لما حدث. نرجو تزويدنا بتفاصيل ما حدث ومتى وأين.'),false);
  assert.equal(isApologyFirst('نرجو تزويدنا بتفاصيل ما حدث ومتى وأين ومن قام بذلك.'),false);
  assert.equal(TUNING.minBestMatch,0.8);
  assert.equal(TUNING.replyTextWeight>0,true);
  const main=fs.readFileSync(path.join(__dirname,'../src/main.js'),'utf8');
  assert.match(main,/isSafetyCase\(caseItem\) && isApologyFirst\(source\.m \|\| source\.f\)/);
  const renderer=fs.readFileSync(path.join(__dirname,'../src/renderer/app.js'),'utf8');
  assert.match(renderer,/تطابق قوي/);
  assert.doesNotMatch(renderer,/'تشابه ' \+ card\.percent/);
});

test('the OCR engine gets explicit unpacked paths and a real failure reason',()=>{
  const fs2=require('fs');
  const screen=fs2.readFileSync(path.join(__dirname,'../src/screen-ocr.js'),'utf8');
  assert.match(screen,/workerPath: paths\.workerPath/);
  assert.match(screen,/corePath: paths\.corePath/);
  assert.match(screen,/app\.asar\.unpacked/);
  // مفيش fallback على مسار السورس في النسخة المثبتة
  assert.match(screen,/if \(!process\.resourcesPath\)/);
  assert.match(screen,/محرك القراءة المحلي مش مكتمل في التثبيت\. الملفات الناقصة/);
  const main=fs2.readFileSync(path.join(__dirname,'../src/main.js'),'utf8');
  assert.match(main,/process\.argv\.includes\('--selftest'\)/);
  // الفحص بيتشغّل كعملية منفصلة: أي تعليق جوه التطبيق مايقدرش يمنع كتابة السبب
  assert.match(main,/ELECTRON_RUN_AS_NODE: '1'/);
  assert.match(main,/scripts', 'ocr-selftest\.cjs'/);
  assert.match(main,/child\.kill\(\)/);
  const child=fs2.readFileSync(path.join(__dirname,'../scripts/ocr-selftest.cjs'),'utf8');
  assert.match(child,/fs\.fsyncSync\(fd\)/);
  assert.match(child,/stage=createWorker/);
  assert.match(child,/stage=worker-ready/);
  assert.match(child,/SELFTEST ' \+ status/);
  assert.match(main,/readCount \+= 1/);
  assert.match(main,/logLine\('read #' \+ readCount \+ ' start'\)/);
  assert.match(main,/القراءة وقفت: ' \+ reason/);
});

/*
  من شاشة حقيقية (ديسمبر ١٩): اللوحة الجانبية بتقرا الاسم والدور، لكن
  القيمة «Arabic» بتطلع قبل لافتة «Language» في ترتيب القراءة، والاسم بيطلع
  تحته سطر أوليات مش اسم. الكود القديم طلّع الاسم «با» واللغة «High».
  الاسم هنا مستبدل — بنختبر الشكل، مش بيانات عميل.
*/
test('the case panel reads the real name, role and language, not the avatar initials or the safety level',()=>{
  const {identityFromText}=require('../src/screen-ocr');
  const panel=[
    'با',' ذاه >-','سارة العتيبي','Rider','CONTACT DETAILS','+','319529842 2 2','ID',
    'x@privaterelay... [J','Email','+966500000000 ©','Phone','Bolt','Brand','Rider app','Source',
    'Reputation','No','Business User','©.262.0 ©','App Version','COMPENSATION GUIDE','Result',
    'Updated 53 minutes ago','ORDER DETAILS','3221300254 2 [J','Order ID.','Taxi','Order system',
    'Riyadh City','City','Saudi Arabia','Country','Arabic','Language','High','Safety level','Tier','I'
  ].join('\n');
  assert.deepEqual(identityFromText(panel),{name:'سارة العتيبي',role:'customer',audience:'customer',language:'Arabic'});
  assert.equal(identityFromText(['سارة العتيبي','Rider','CONTACT DETAILS','Language: English'].join('\n')).language,'English');
  assert.equal(identityFromText(['سارة العتيبي','Rider','CONTACT DETAILS','High','Language'].join('\n')).language,'');
});

test('a greeting alone is not the complaint, and the query is the customer lines only',()=>{
  const M=require('../src/matcher');
  const R=require('../src/reader');
  assert.equal(M.isFollowup('السلام عليكم'),true);
  assert.equal(M.isFollowup('السلامعليكم'),true);
  assert.equal(M.isFollowup('السايق تحرشفيني'),false);
  const analysis={ok:true,screenOnly:true,lines:[
    {text:'السلام عليكم',side:'left',l:94,tp:481},
    {text:'السايق تحرشفيني',side:'left',l:94,tp:527},
    {text:'Reports harassment and early dropoff',side:'right',l:978,tp:656}
  ]};
  const classified=R.classifyLines(analysis,'left',[]);
  const query=M.complaintQuery('السلام عليكم السايق تحرشفيني Reports harassment',classified);
  assert.equal(query,'السايق تحرشفيني');
});

test('a complaint with a greeting still finds the safety case, and an unrelated question does not',()=>{
  const M=require('../src/matcher');
  const cases=[
    {id:'s1',title:'تحرش السايق بالعميل',sectionName:'Safety',replies:[{id:'r1',ready:{m:'نرجو تفاصيل',f:'نرجو تفاصيل'}}]},
    {id:'s2',title:'الكابتن اتأخر عن الوصول',sectionName:'Delay',replies:[{id:'r2',ready:{m:'نعتذر',f:'نعتذر'}}]},
    {id:'s3',title:'تم رفع طلب الحذف والكابتن محظور',sectionName:'Account',replies:[{id:'r3',ready:{m:'تم',f:'تم'}}]}
  ];
  const matcher=M.createMatcher(cases);
  const hit=matcher.match('السايق تحرشفيني',1);
  assert.equal(hit[0] && hit[0].id,'s1');
  assert.ok(hit[0].percent>=65);
  const miss=matcher.match('فين طلبي',1);
  assert.ok(!miss.length || miss[0].percent<65);
});

/*
  الشاشة مش نص نظيف: تحية وتواريخ ولوحة إنجليزي. التست ده بيقفل الباب على
  الحاجة اللي ضيّعت المطابقة: الاستعلام لازم يبقى كلام العميل بس.
  كل البيانات هنا وهمية (اسم/تليفون/إيميل/رقم طلب).
*/
test('the query sent to the library never contains the greeting, the dates or the English panel',()=>{
  const M=require('../src/matcher');
  const R=require('../src/reader');
  const screen={
    ok:true,screenOnly:true,
    lines:[
      {text:'السلام عليكم',side:'left',l:94,tp:481},
      {text:'السايق تحرشفيني',side:'left',l:94,tp:527},
      {text:'Today, 13:22 · عميل تجريبي',side:'left',l:94,tp:560},
      {text:'Reports harassment and early dropoff',side:'right',l:978,tp:656},
      {text:'+ Says the driver harassed them and dropped them off',side:'right',l:982,tp:690},
      {text:'Order ID 0000000000',side:'right',l:982,tp:720}
    ],
    identity:{name:'عميل تجريبي',role:'customer',audience:'customer',language:'Arabic'}
  };
  const classified=R.classifyLines(screen,'left',[]);
  const text=screen.lines.map(l=>l.text).join(' ');
  const query=M.complaintQuery(text,classified);
  assert.equal(query,'السايق تحرشفيني');
  assert.doesNotMatch(query,/Reports|harassment|Today|13:22|السلام عليكم|Order ID/);
  const greetingOnly=R.classifyLines({ok:true,screenOnly:true,lines:[{text:'السلام عليكم',side:'left',l:94,tp:481}]},'left',[]);
  assert.equal(M.complaintQuery('السلام عليكم',greetingOnly),'');
  assert.deepEqual(M.createMatcher([{id:'x',title:'تحرش السايق بالعميل',replies:[]}]).match('',3),[]);
});

test('a name shorter than 3 Arabic letters (or 2 Latin) is never the customer name',()=>{
  const {identityFromText}=require('../src/screen-ocr');
  assert.equal(identityFromText(['با','ل','سارة العتيبي','Rider','CONTACT DETAILS','Arabic','Language'].join('\n')).name,'سارة العتيبي');
  assert.equal(identityFromText(['ل','Rider','CONTACT DETAILS'].join('\n')),null);
  // حرفين لاتينيين اسم مقبول («Al»)، وحرف واحد لأ
  assert.equal(identityFromText(['Al','Rider','CONTACT DETAILS','English','Language'].join('\n')).name,'Al');
  assert.equal(identityFromText(['A','Rider','CONTACT DETAILS','English','Language'].join('\n')).name,'');
});

/*
  شاشة أحمد الحقيقية: النسب الثابتة كانت بتقطع أول رسالة من العميل،
  والشريط الجانبي كان بيدخل شذرات («مش»، «بس»، «التاريخ») في السطور.
*/
test('the chat is captured wide and the sidebar and AI card are filtered out',()=>{
  const {chatCapture,chatCrop}=require('../src/screen-ocr');
  const size={width:2560,height:1440};
  const wide=chatCapture(size,'standard'), old=chatCrop(size,'standard');
  assert.ok(wide.x<old.x,'capture starts further left than the old crop');
  assert.ok(wide.x+wide.width>old.x+old.width,'capture reaches further right');
  const screen=fs.readFileSync(path.join(__dirname,'../src/screen-ocr.js'),'utf8');
  assert.match(screen,/selected\.thumbnail\.crop\(chatCapture\(/);
  const lines=[
    {text:'مش',l:20,tp:10,w:30,h:12,side:'left'},
    {text:'© Due in 31m',l:30,tp:40,w:100,h:12,side:'left'},
    {text:'I cancelled the ride because I felt uncomfortable',l:200,tp:100,w:520,h:14,side:'left'},
    {text:'I safe completely',l:200,tp:200,w:150,h:14,side:'left'},
    {text:'Hello Nasser,',l:900,tp:120,w:200,h:14,side:'right'},
    {text:'+ Order records cancellation as rider not showing up.',l:905,tp:300,w:450,h:14,side:'right'},
    {text:'4“ Guide me',l:905,tp:340,w:90,h:14,side:'right'},
    {text:'لوحة الحالة على اليمين',l:2100,tp:150,w:300,h:14,side:'right'}
  ];
  const kept=lines.filter(l=>{
    if(String(l.text).trim().length<3) return false;
    if(/^\s*[+✓•·-]\s|Guide me\s*$/.test(String(l.text).trim())) return false;
    if(l.l>size.width*0.80) return false;
    return true;
  });
  assert.ok(kept.some(l=>l.text==='I safe completely'),'a short real customer line survives');
  assert.ok(!kept.some(l=>l.text==='مش'));
  assert.ok(!kept.some(l=>l.text.includes('Guide me')));
  assert.ok(!kept.some(l=>l.text.includes('لوحة الحالة')));
});


// Agent identity regression coverage runs in the existing Windows CI entry point.
{
const vm = require('node:vm');
const names = require('../src/names');
const renderer = fs.readFileSync(path.join(__dirname,'../src/renderer/app.js'),'utf8');

// Load the real renderer composition path without launching the GUI or accessing Beehive.
function rendererFixture(overrides = {}) {
  const start = renderer.indexOf('const courtesy = [');
  const end = renderer.indexOf('function renderCards() {', start);
  assert.ok(start >= 0 && end > start);
  const ctx = vm.createContext({
    state: { manual:false, gender:'m', name:'', customerFirstName:'', agentName:'', libraryAgentName:'', ...overrides }
  });
  vm.runInContext(renderer.slice(start, end) + '\nthis.fillAgentName = fillAgentName; this.composeReply = compose;', ctx);
  return ctx;
}

test('employee placeholders resolve identically in Node and the renderer, even with no legacy name', () => {
  const ui = rendererFixture();
  const cases = [
    ['معك {{اسم الموظف}} من فريق بولت.', '', 'منى', 'معك منى من فريق بولت.'],
    ['معك {{ اسم الموظف }} من فريق السلامة.', 'أحمد', 'خالد', 'معك خالد من فريق السلامة.'],
    ['معك {{اسم الموظف}} من فريق بولت.', '', '$&', 'معك $& من فريق بولت.'],
    ['معك {{اسم الموظف}} من فريق بولت.', 'أحمد', '', 'معك {{اسم الموظف}} من فريق بولت.'],
    ['معك {{اسم الموظف}} من فريق بولت.', 'أحمد', 'أحمد', 'معك أحمد من فريق بولت.'],
  ];
  for (const [body, from, to, expected] of cases) {
    assert.equal(names.fillAgentName(body,from,to),expected);
    assert.equal(ui.fillAgentName(body,from,to),expected);
  }
});

test('legacy employee introduction replacement never rewrites a customer with the same name', () => {
  const ui = rendererFixture();
  const cases = [
    ['أحمد من فريق النادي هو العميل. معاك أحمد من فريق السلامة.', 'أحمد', 'خالد', 'أحمد من فريق النادي هو العميل. معاك خالد من فريق السلامة.'],
    ['المستند معك أحمد، راجع التفاصيل. معك أحمد من فريق بولت.', 'أحمد', 'خالد', 'المستند معك أحمد، راجع التفاصيل. معك خالد من فريق بولت.'],
    ['أنا أحمد من فريق بولت. أحمد من فريق المتجر أبلغنا.', 'أحمد', 'خالد', 'أنا خالد من فريق بولت. أحمد من فريق المتجر أبلغنا.'],
    ['معك أحمد من فريق النادي.', 'أحمد', 'خالد', 'معك أحمد من فريق النادي.'],
    ['معك أحمد من فريق دعم بولت.', 'أحمد', 'خالد', 'معك خالد من فريق دعم بولت.'],
    ["Customer Ahmed from Riyadh sent a message. I'm Ahmed from the Bolt team.", 'Ahmed', 'Khaled', "Customer Ahmed from Riyadh sent a message. I'm Khaled from the Bolt team."],
    ['This is Ahmed from the Safety team. Customer Ahmed from the store confirmed.', 'Ahmed', 'Khaled', 'This is Khaled from the Safety team. Customer Ahmed from the store confirmed.'],
    ['This is Ahmed from Riyadh.', 'Ahmed', 'Khaled', 'This is Ahmed from Riyadh.'],
  ];
  for (const [body, from, to, expected] of cases) {
    assert.equal(names.fillAgentName(body,from,to),expected);
    assert.equal(ui.fillAgentName(body,from,to),expected);
  }
  assert.equal(names.detectAgentName('معاك أحمد من فريق بولت.'),'أحمد');
  assert.equal(names.detectAgentName('معك أحمد من فريق النادي.'),'');
  assert.equal(names.detectAgentName('This is Ahmed from Riyadh.'),'');
  assert.equal(names.detectAgentName("I'm Ahmed from the Bolt Safety team."),'Ahmed');
});

test('renderer composition keeps the customer, resolves the agent placeholder and leaves source unchanged', () => {
  const ui = rendererFixture({name:'أحمد التجريبي', agentName:'منى', libraryAgentName:'أحمد'});
  const raw = 'حياك الله عزيزي {{اسم العميل}}،\nمعك {{ اسم الموظف }} من فريق بولت. العميل أحمد من فريق النادي أبلغنا.';
  const card = {id:'fixture',replyId:'reply-fixture',rawM:raw};
  const preview = ui.composeReply(card);
  assert.equal(preview.body, 'حياك الله عزيزي أحمد،\nمعك منى من فريق بولت. العميل أحمد من فريق النادي أبلغنا.');
  assert.equal(preview.missing.length,0);
  assert.equal(card.rawM,raw);
});
}

// Updater tests exercise the real main/renderer functions with synthetic events.
// No Electron app launch, HTTP requests, downloaded binaries or installer execution.
{
const vm = require('node:vm');
const {EventEmitter} = require('node:events');
const mainSource = fs.readFileSync(path.join(__dirname,'../src/main.js'),'utf8');
const rendererSource = fs.readFileSync(path.join(__dirname,'../src/renderer/app.js'),'utf8');
function updaterFixture({packaged=true, metadata=true, initialFailures=0} = {}) {
  const calls = {checks:0,downloads:0,installs:0,quits:0,opens:0,saves:0,manualChecks:0};
  const queuedTimers=[]; const updates=[];
  const autoUpdater = new EventEmitter();
  autoUpdater.checkForUpdates = async () => { calls.checks++; autoUpdater.emit('update-not-available'); };
  autoUpdater.downloadUpdate = async () => { calls.downloads++; };
  autoUpdater.quitAndInstall = () => { calls.installs++; };
  const manualUpdater = { checkForUpdate: async () => { calls.manualChecks++; return {ok:true,hasUpdate:true,version:'3.0.38',tag:'v3.0.38'}; } };
  const context = vm.createContext({
    autoUpdater, updater:manualUpdater, calls, config:{updateFailures:initialFailures},
    app:{isPackaged:packaged, quit:()=>{calls.quits++}},
    fs:{existsSync:()=>metadata},path:{join:(...x)=>x.join('/')},
    process:{resourcesPath:'/synthetic'}, configDir:'/synthetic',
    shell:{openExternal:async()=>{calls.opens++}},
    settings:{save:()=>{calls.saves++}}, appVersion:()=> '3.0.37',
    pushState:()=>{updates.push('state')}, setTimeout:(fn)=>{queuedTimers.push(fn)},
  });
  const globals=mainSource.slice(mainSource.indexOf('let updateState ='),mainSource.indexOf('function dataDir()'));
  const start=mainSource.indexOf('function canAutoUpdate()');
  const finish=mainSource.indexOf('let languageChoice =',start);
  assert.ok(start>=0 && finish>start);
  vm.runInContext(globals+'\n'+mainSource.slice(start,finish)+
    '\nthis.api={checkUpdates,applyUpdate,setupUpdater,state:()=>updateState};',context);
  if(packaged && metadata)context.api.setupUpdater();
  return {api:context.api,autoUpdater,manualUpdater,calls,config:context.config,queuedTimers,updates};
}
test('unsupported auto-update reports a manual-only release with an explicit separate action',async()=>{
  const f=updaterFixture({packaged:true,metadata:false});
  const state=await f.api.checkUpdates();
  assert.equal(state.status,'manual');
  assert.equal(state.available,true);
  assert.equal(state.manualOnly,true);
  assert.equal(f.calls.manualChecks,1);
});
test('pressing the update action never opens a release page as a surprise',async()=>{
  const f=updaterFixture({packaged:false,metadata:false});
  await f.api.checkUpdates();
  await f.api.applyUpdate();
  assert.equal(f.calls.opens,0);
});
test('manual fallback check errors can be retried and a new no-update result clears stale state',async()=>{
  const f=updaterFixture({packaged:false,metadata:false});
  let count=0;
  f.manualUpdater.checkForUpdate=async()=> (++count===1 ? {ok:false,error:'offline'} : count===2 ? {ok:true,hasUpdate:true,version:'3.0.38',tag:'v3.0.38'} : {ok:true,hasUpdate:false,version:'3.0.37'});
  assert.equal((await f.api.checkUpdates()).status,'error');
  await f.api.applyUpdate();
  assert.equal(f.api.state().status,'manual');
  assert.equal((await f.api.checkUpdates()).available,false);
  assert.equal(f.api.state().status,'idle');
  assert.equal(f.calls.opens,0);
});
test('double Install Now schedules once and a failed install never quits the app',async()=>{
  const f=updaterFixture();
  f.autoUpdater.emit('update-available',{version:'3.0.38'});
  f.autoUpdater.emit('update-downloaded',{version:'3.0.38'});
  f.autoUpdater.quitAndInstall=()=>{f.calls.installs++;throw Error('installer failed');};
  await f.api.applyUpdate();
  await f.api.applyUpdate();
  assert.equal(f.queuedTimers.length,1);
  assert.equal(f.api.state().status,'installing');
  f.queuedTimers.shift()();
  assert.equal(f.calls.quits,0);
  assert.equal(f.calls.installs,1);
  assert.equal(f.api.state().status,'error');
  assert.equal(f.api.state().downloaded,true);
  f.autoUpdater.quitAndInstall=()=>{f.calls.installs++;};
  await f.api.applyUpdate();
  assert.equal(f.queuedTimers.length,1);
  f.queuedTimers.shift()();
  assert.equal(f.calls.downloads,0);
  assert.equal(f.calls.installs,2);
});
test('one download failure counts once even when Electron emits an event and rejects the promise',async()=>{
  const f=updaterFixture();
  f.autoUpdater.emit('update-available',{version:'3.0.38'});
  f.autoUpdater.emit('error',Error('first download failure'));
  assert.equal(f.config.updateFailures,1);
  f.autoUpdater.downloadUpdate=async()=>{
    f.calls.downloads++;
    f.autoUpdater.emit('error',Error('retry failed'));
    throw Error('retry failed');
  };
  await f.api.applyUpdate();
  assert.equal(f.config.updateFailures,2);
  assert.equal(f.calls.downloads,1);
  f.autoUpdater.emit('update-downloaded',{version:'3.0.38'});
  assert.equal(f.config.updateFailures,0);
  assert.equal(f.api.state().error,'');
});
test('check failures before availability retry the check, not an unrelated download',async()=>{
  const f=updaterFixture();
  f.autoUpdater.checkForUpdates=async()=>{f.calls.checks++;throw Error('offline');};
  assert.equal((await f.api.checkUpdates()).status,'error');
  f.autoUpdater.checkForUpdates=async()=>{f.calls.checks++;f.autoUpdater.emit('update-not-available');};
  await f.api.applyUpdate();
  assert.equal(f.calls.checks,2);
  assert.equal(f.calls.downloads,0);
  assert.equal(f.api.state().status,'idle');
});
test('concurrent update checks share one operation',async()=>{
  const f=updaterFixture();
  let done;
  f.autoUpdater.checkForUpdates=()=>{f.calls.checks++;return new Promise(r=>{done=r});};
  const a=f.api.checkUpdates(), b=f.api.checkUpdates();
  assert.equal(f.calls.checks,1);
  f.autoUpdater.emit('update-not-available');
  done();
  await Promise.all([a,b]);
});
test('the automatic download promise is observed and errors still count just once',async()=>{
  const f=updaterFixture();
  assert.equal(f.autoUpdater.autoDownload,true);
  assert.equal(f.autoUpdater.autoInstallOnAppQuit,true);
  let failDownload;
  f.autoUpdater.checkForUpdates=async()=>{
    f.calls.checks++;
    f.autoUpdater.emit('update-available',{version:'3.0.38'});
    return {downloadPromise:new Promise((resolve,reject)=>{failDownload=reject;})};
  };
  const pending=f.api.checkUpdates();
  const duplicate=f.api.checkUpdates();
  assert.equal(f.calls.checks,1);
  assert.equal(f.api.state().status,'downloading');
  f.autoUpdater.emit('error',Error('background failure'));
  f.autoUpdater.emit('download-progress',{percent:99});
  failDownload(Error('background failure'));
  const results=await Promise.all([pending,duplicate]);
  assert.equal(results[0].status,'error');
  assert.equal(results[1].status,'error');
  assert.equal(f.config.updateFailures,1);
  assert.equal(f.queuedTimers.length,0);
  assert.equal(f.calls.installs,0);
  assert.equal(f.calls.quits,0);
});
test('renderer labels manual fallback honestly and hides stale release actions during download/install',()=>{
  const ids=['update-bar','update-text','update-btn','update-page','update-log'];
  const elements=Object.fromEntries(ids.map(id=>{
    const classes=new Set();
    return [id,{textContent:'',classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),toggle:(c,v)=>v?classes.add(c):classes.delete(c),contains:c=>classes.has(c)}}];
  }));
  const ctx=vm.createContext({$:id=>elements[id],state:{update:{available:true,status:'manual',manualOnly:true,version:'3.0.38'}}});
  const start=rendererSource.indexOf('function renderUpdate()');
  const end=rendererSource.indexOf('function turnsLabel(',start);
  vm.runInContext(rendererSource.slice(start,end)+'\nthis.renderUpdate=renderUpdate;',ctx);
  ctx.renderUpdate();
  assert.match(elements['update-text'].textContent,/يدوي/);
  assert.doesNotMatch(elements['update-text'].textContent,/بينزّل في الخلفية/);
  assert.equal(elements['update-btn'].classList.contains('hidden'),true);
  assert.equal(elements['update-page'].classList.contains('hidden'),false);
  ctx.state.update={available:true,status:'downloading',percent:40};
  ctx.renderUpdate();
  assert.equal(elements['update-page'].classList.contains('hidden'),true);
  assert.match(elements['update-text'].textContent,/40%/);
  ctx.state.update={available:true,status:'installing'};
  ctx.renderUpdate();
  assert.equal(elements['update-page'].classList.contains('hidden'),true);
  assert.equal(elements['update-btn'].classList.contains('hidden'),true);
});
}
