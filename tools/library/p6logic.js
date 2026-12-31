function applyP6(L){
const byId={},caseOf={}; for(const c of L.cases)for(const r of c.replies){byId[r.id]=r;caseOf[r.id]=c;}
const all=Object.values(byId);
const rep=(r,keys,o,n)=>{for(const k of keys)r.ready[k]=r.ready[k].split(o).join(n);};
// 1) صيغة واحدة: من غير تشكيل على كاف المخاطَبة، ومفيش مؤنث في المذكر
for(const r of all){
  for(const k of ['m','f']) r.ready[k]=r.ready[k].replace(/([\u0621-\u064A])ك\u0650(?![\u0621-\u064A\u064B-\u0652])/g,'$1ك').replace(/(^|\s)(لك|بك)\u0650/g,'$1$2').replace(/(أنك|منك|لك)\u0650/g,'$1').replace(/(بدوت|كنت)\u0650/g,'$1');
}
const fix=[['s5-05-captain','f','كنت تمسك الهاتف','كنت تمسكين الهاتف'],['p302-rider-s3','f','أن تستعيد جوالك','أن تستعيدي جوالك'],
 ['p296-rider','f','كن محترمة ومراعٍ','كوني محترمة ومراعية'],['p296-rider','f','احرص على','احرصي على'],['p296-rider','f','أغلق الأبواب','أغلقي الأبواب'],
 ['p391-rider','f','ولم تكمل الرحلة','ولم تكملي الرحلة'],['p331-rider','f','الذي تراه','الذي ترينه'],['p508-captain','f','ادع أحد','ادعي أحد']];
for(const [i,k,o,n] of fix) if(byId[i]) rep(byId[i],[k],o,n);
if(byId['p522-captain']) rep(byId['p522-captain'],['m','f'],'لم تأطبق','لم تنطبق');
// 2) رسائل الشكاوى للكباتن إحنا اللي بنبدأها
for(const r of all){ if(/\nيتم التواصل معك بناءً على شكاوى|\nوردتنا ملاحظة من العميل/.test(r.ready.m)&&r.kind==='captain'){
  for(const k of ['m','f']) r.ready[k]=r.ready[k].replace('شكرًا لتواصلك معنا.\n','');
  for(const k of ['en','en_f']) r.ready[k]=r.ready[k].replace(/Thank you for (contacting|reaching out to) us\.\n/,'');
  r.direction='outbound'; } }
// 3) جملة تعاطف مناسبة للموقف
const O={
 block:['نتفهم انزعاجك من إيقاف الحساب، ونشكرك على صبرك.','We understand how frustrating it is to have your account suspended, and we appreciate your patience.'],
 money:['نتفهم أهمية هذا الأمر بالنسبة لك، ونقدّر صبرك.','We understand how important this is to you, and we appreciate your patience.'],
 denied:['نقدّر تواصلك، ونتفهم وجهة نظرك.','We appreciate you reaching out, and we understand your point of view.'],
 done:['نشكرك على صبرك وتعاونك معنا.','Thank you for your patience and cooperation.'],
 help:['يسعدنا تواصلك، ويسرّنا مساعدتك.','We are glad you reached out, and we are happy to help.'],
 sorry:['نعتذر لك عن أي إزعاج، ونحن هنا لمساعدتك.','We are sorry for any inconvenience, and we are here to help.'],
 leave:['يؤسفنا رغبتك في المغادرة، ونقدّر الوقت الذي قضيته معنا.','We are sorry to see you go, and we value the time you have spent with us.'],
};
const G={
 block:'p301-rider-s2 p301-rider-s3 p301-rider-s4 p301-rider-s5 p301-rider-s6 p301-rider-s7 p301-rider-s8 p301-rider-s10 p107-rider p73-rider p74-rider p299-rider p75-rider p482-rider p239-captain p631-captain',
 money:'p84-rider p551-rider p318-rider p306-rider-s3 p85-rider p99-rider p91-rider p92-rider p307-rider-s2 p610-rider p86-rider p330-rider p104-rider p325-rider p348-rider p349-rider',
 denied:'p34-2-captain p549-captain p632-captain p410-captain p415-captain p280-captain p232-captain p646-captain p652-captain p283-captain p535-captain p205-captain p207-captain',
 done:'p19-captain p21-2-captain p20-captain p536-captain p538-captain p34-captain p231-captain p242-captain',
 help:'p33-captain p189-captain p293-rider p398-rider p82-rider p355-rider p690-rider p96-rider p335-rider p333-rider p334-rider p315-rider p80-rider p81-rider p627-rider-s2 p627-rider-s3 p296-rider p689-rider p304-rider p337-rider p337-captain p76-rider p77-rider p295-rider p295-captain',
 sorry:'p614-rider p83-rider p352-rider p79-rider p78-rider p653-captain p245-captain p191-captain p360-captain p297-rider-s2 p297-rider-s3',
 leave:'p37-3-captain p476-captain p236-captain p487-captain p746-captain p72-rider p247-captain p488-captain',
};
const added=[];
for(const [g,ids] of Object.entries(G)) for(const id of ids.split(' ')){
  const r=byId[id]; if(!r) continue; const [ar,en]=O[g];
  if(/يسعدنا تواصلك|سعيد بتواصلك/.test(r.ready.m)&&g==='help') continue;
  let did=false;
  for(const k of ['m','f']){ if(r.ready[k].includes(ar)) continue; const t=r.ready[k].replace(/(معك أحمد من فريق بولت(?: للسلامة)?\.\n(?:شكرًا لتواصلك معنا\.\n)?)/,'$1'+ar+'\n'); if(t!==r.ready[k]){r.ready[k]=t;did=true;} }
  for(const k of ['en','en_f']) r.ready[k]=r.ready[k].replace(/(This is Ahmed from the Bolt (?:Safety )?team\.\n(?:Thank you for (?:contacting|reaching out to) us\.\n)?\n?)/,'$1'+en+'\n');
  if(did) added.push(id);
}
// 4) الاعتذارات: صيغ كاملة
const head=(k,f,safety,inb)=>'حياك الله '+(k==='captain'?(f?'شريكتنا':'شريكنا'):(f?'عزيزتي':'عزيزي'))+' {{اسم العميل}}،\nمعك أحمد من فريق بولت'+(safety?' للسلامة':'')+'.\n'+(inb?'شكرًا لتواصلك معنا.\n':'');
const tail=s=>'\nتشرفنا بخدمتك،\nفريق بولت'+(s?' للسلامة':'');
const set=(r,m,f,en,safety,inb=true)=>{
  r.ready.m=head(r.kind,false,safety,inb)+m+tail(safety); r.ready.f=head(r.kind,true,safety,inb)+(f||m)+tail(safety);
  r.ready.en='Dear {{اسم العميل}},\nThis is Ahmed from the Bolt '+(safety?'Safety team.':'team.')+'\n'+(inb?'Thank you for contacting us.\n':'')+'\n'+en+'\n\nBest regards,\nBolt '+(safety?'Safety':'Support')+' Team';
  r.ready.en_f=r.ready.en; r.ready.en_review=false; r.review=false; if(!inb) r.direction='outbound';
};
const A={
'apol-customer-normal-1-1':['نعتذر لك عن الإزعاج الذي واجهته، ونقدّر أنك أخذت من وقتك لتخبرنا به.\nرأيك يهمنا، فهو يساعدنا على تحسين تجربتك في رحلاتك القادمة.',0,'We are sorry for the inconvenience you experienced, and we appreciate you taking the time to tell us about it.\nYour feedback matters to us and helps us improve your future trips.'],
'apol-customer-normal-1-2':['نأسف لأن الأمور لم تسر كما توقعت، ونتفهم أن المواقف البسيطة قد تعكّر يومك.\nنحن هنا، وإذا كانت لديك أي تفاصيل أخرى فيسعدنا سماعها.',0,'We are sorry things did not go as you expected, and we understand that even small issues can spoil your day.\nWe are here, and if you have any other details we would be glad to hear them.'],
'apol-customer-normal-2-1':['يؤسفنا أن تجربتك هذه المرة لم تكن بالمستوى الذي تستحقه، ونتفهم تمامًا استياءك.\nنشكرك على توضيح ما حدث، فملاحظتك محل اهتمامنا، ونحرص على أن تكون رحلتك القادمة أفضل.',0,'We are sorry that your experience this time was not at the level you deserve, and we completely understand your frustration.\nThank you for explaining what happened. Your feedback has our attention, and we want your next trip to be better.'],
'apol-customer-normal-2-2':['نعتذر لك بصدق عمّا حدث في رحلتك، فمن حقك أن تكون رحلتك مريحة وسلسة من بدايتها إلى نهايتها.\nنقدّر صبرك، ونحن معك حتى تتضح لك الصورة.',0,'We sincerely apologize for what happened during your trip. You deserve a comfortable and smooth ride from start to finish.\nWe appreciate your patience, and we are with you until everything is clear.'],
'apol-customer-normal-2-3':['نفهم شعورك، فليس من السهل أن تنتظر رحلة جيدة ثم تأتي على غير ما توقعت.\nنعتذر لك عن ذلك، ونقدّر ثقتك بنا ومنحنا الفرصة للاستماع إليك.',0,'We understand how you feel. It is not easy to expect a good trip and get something else.\nWe apologize for that, and we value your trust and the chance to listen to you.'],
'apol-customer-normal-3-1':['نعتذر لك أشد الاعتذار عمّا مررت به، ونتفهم غضبك، فما حدث لا يعكس التجربة التي نريدها لك.\nتم اتخاذ الإجراء اللازم لضمان عدم تكرار ذلك، ورضاك يهمنا كثيرًا.',0,'We are truly sorry for what you went through, and we understand your anger. What happened does not reflect the experience we want for you.\nThe necessary action has been taken so that it does not happen again, and your satisfaction matters a lot to us.'],
'apol-customer-normal-3-2':['يؤسفنا جدًا ما تعرضت له، ومن حقك أن تنزعج.\nنعتذر لك عن تصرف الكابتن، وقد تم اتخاذ الإجراء اللازم في حقه. نقدّر أنك أخبرتنا، وبإذن الله لن تواجه هذا الموقف مرة أخرى.','يؤسفنا جدًا ما تعرضت له، ومن حقك أن تنزعجي.\nنعتذر لك عن تصرف الكابتن، وقد تم اتخاذ الإجراء اللازم في حقه. نقدّر أنك أخبرتنا، وبإذن الله لن تواجهي هذا الموقف مرة أخرى.','We are very sorry for what happened to you, and you have every right to be upset.\nWe apologize for the captain\'s behavior, and the necessary action has been taken. We appreciate you telling us, and we hope you will not face this again.'],
'apol-customer-safety-1-1':['نعتذر لك عن تصرف الكابتن، ونشكرك على إبلاغنا، فكل ملاحظة تخص راحتك وسلامتك تهمنا.\nستتم مراجعة حسابه واتخاذ الإجراء اللازم.',0,'We apologize for the captain\'s behavior, and thank you for reporting it. Every concern about your comfort and safety matters to us.\nHis account will be reviewed and the necessary action taken.'],
'apol-customer-safety-1-2':['يؤسفنا أن هذا الموقف سبّب لك عدم الارتياح، فمن حقك أن تشعر بالاطمئنان طوال رحلتك.\nنقدّر أنك أخبرتنا بما حدث.','يؤسفنا أن هذا الموقف سبّب لك عدم الارتياح، فمن حقك أن تشعري بالاطمئنان طوال رحلتك.\nنقدّر أنك أخبرتنا بما حدث.','We are sorry this situation made you uncomfortable. You have every right to feel at ease for your whole trip.\nWe appreciate you telling us what happened.'],
'apol-customer-safety-2-1':['يؤسفنا ما حدث لك، ونتفهم أن مثل هذا الموقف يترك أثرًا مزعجًا.\nسلامتك أولوية لدينا، ونتعامل مع بلاغك بكل جدية واهتمام.',0,'We are sorry for what happened to you, and we understand that a situation like this can stay with you.\nYour safety is our priority, and we are treating your report with full seriousness and care.'],
'apol-customer-safety-2-2':['يؤسفنا ما وصفته من تجربة غير مريحة أثناء الرحلة، ونشكرك على ثقتك بنا ومشاركتنا التفاصيل.\nإذا تذكرت أي تفاصيل أخرى فلا تتردد في إضافتها.','يؤسفنا ما وصفته من تجربة غير مريحة أثناء الرحلة، ونشكرك على ثقتك بنا ومشاركتنا التفاصيل.\nإذا تذكرت أي تفاصيل أخرى فلا تترددي في إضافتها.','We are sorry about the uncomfortable experience you described, and thank you for trusting us with the details.\nIf you remember anything else, please feel free to add it.'],
'apol-customer-safety-2-3':['يؤسفنا ما شعرت به من قلق بشأن سلامة المركبة، فقلقك في مكانه ونأخذه على محمل الجد.\nنشكرك على تنبيهنا، فملاحظتك تساعد على حمايتك وحماية غيرك.',0,'We are sorry you felt worried about the safety of the vehicle. Your concern is valid and we take it seriously.\nThank you for alerting us. Your feedback helps protect you and others.'],
'apol-customer-safety-3-1':['نعتذر لك بشدة عن تصرف الكابتن غير اللائق، ونتفهم تمامًا مدى استيائك، فما حدث غير مقبول.\nسلامتك وراحتك أهم أولوياتنا، ونحن هنا لنستمع إليك متى ما كنت مستعدًا.','نعتذر لك بشدة عن تصرف الكابتن غير اللائق، ونتفهم تمامًا مدى استيائك، فما حدث غير مقبول.\nسلامتك وراحتك أهم أولوياتنا، ونحن هنا لنستمع إليك متى ما كنت مستعدة.','We are deeply sorry for the captain\'s inappropriate behavior, and we completely understand how upset you are. What happened is not acceptable.\nYour safety and comfort are our top priority, and we are here to listen whenever you are ready.'],
'apol-customer-safety-3-2':['ما وصفته مقلق فعلًا، ونعتذر لك عن مرورك بهذا الموقف.\nقبل كل شيء نود أن نطمئن عليك، ومن المهم جدًا لنا أن تشعر بالأمن والأمان في كل رحلة.','ما وصفته مقلق فعلًا، ونعتذر لك عن مرورك بهذا الموقف.\nقبل كل شيء نود أن نطمئن عليك، ومن المهم جدًا لنا أن تشعري بالأمن والأمان في كل رحلة.','What you described is truly concerning, and we are sorry you had to go through it.\nAbove all, we want to make sure you are okay. It matters greatly to us that you feel safe and secure on every trip.'],
'apol-captain-normal-1-1':['نعتذر لك عن سوء تصرف العميل، ونقدّر هدوءك وحسن تعاملك.\nشكرًا لأنك أخبرتنا.',0,'We are sorry for the rider\'s poor behavior, and we appreciate your calm and professionalism.\nThank you for letting us know.'],
'apol-captain-normal-1-2':['نأسف لما حصل في رحلتك، ونعرف أن مثل هذه المواقف تزعج خصوصًا أثناء العمل.\nنقدّر صبرك، ويسعدنا دعمك.',0,'We are sorry about what happened on your trip. We know moments like this are upsetting, especially while working.\nWe appreciate your patience and are happy to support you.'],
'apol-captain-normal-1-3':['نعتذر لك عن سوء تصرف العميل، وقد تم اتخاذ الإجراء اللازم في حقه.\nشكرًا لالتزامك واحترافيتك.',0,'We are sorry for the rider\'s poor behavior, and the necessary action has been taken.\nThank you for your commitment and professionalism.'],
'apol-captain-normal-2-1':['يؤسفنا ما بدر من العميل، ونتفهم استياءك، فمن حقك أن تُعامل باحترام.\nنؤكد لك أنه تم اتخاذ الإجراء اللازم بحقه وفق سياسات بولت، ونقدّر جهدك معنا.',0,'We are sorry for the rider\'s behavior, and we understand why you are upset. You deserve to be treated with respect.\nWe confirm that the necessary action has been taken under Bolt\'s policies, and we appreciate your efforts with us.'],
'apol-captain-normal-2-2':['يؤسفنا ما واجهته، ونعرف أنك تبذل جهدك لتقدم رحلة مريحة.\nنشكرك على توضيح الموقف، وصوتك مسموع لدينا.','يؤسفنا ما واجهته، ونعرف أنك تبذلين جهدك لتقدمي رحلة مريحة.\nنشكرك على توضيح الموقف، وصوتك مسموع لدينا.','We are sorry for what you faced, and we know you work hard to give a comfortable ride.\nThank you for explaining the situation. Your voice is heard.'],
'apol-captain-normal-2-3':['نتفهم استياءك من التقييم، خاصة عندما تشعر أنك قدمت ما عليك.\nنقدّر مشاركتك لملاحظتك، واهتمامك بجودة خدمتك محل تقدير.','نتفهم استياءك من التقييم، خاصة عندما تشعرين أنك قدمت ما عليك.\nنقدّر مشاركتك لملاحظتك، واهتمامك بجودة خدمتك محل تقدير.','We understand why the rating upsets you, especially when you feel you did your part.\nWe appreciate you sharing this, and your care for the quality of your service is valued.'],
'apol-captain-normal-3-1':['نعتذر لك بشدة لأنك اضطررت للتعامل مع مثل هذه التجربة، ونتفهم غضبك تمامًا.\nأنت شريك مهم لنا، واحترامك أثناء العمل حق لك.','نعتذر لك بشدة لأنك اضطررت للتعامل مع مثل هذه التجربة، ونتفهم غضبك تمامًا.\nأنت شريكة مهمة لنا، واحترامك أثناء العمل حق لك.','We are deeply sorry you had to deal with an experience like this, and we completely understand your anger.\nYou are an important partner to us, and you have the right to be respected while working.'],
'apol-captain-normal-3-2':['نتفهم تمامًا استياءك، وما ذكرته ليس أمرًا بسيطًا.\nنشكرك على هدوئك رغم الموقف، ونقدّر ملاحظاتك ونأخذها باهتمام.',0,'We completely understand your frustration, and what you mentioned is not a small matter.\nThank you for staying calm despite the situation. We value your feedback and give it our attention.'],
'apol-captain-normal-3-3':['يؤسفنا بشدة ما واجهته، ونحن نقدّر كل ساعة تقضيها في خدمة عملائنا.\nتوفير بيئة آمنة ومحترمة ومريحة لجميع شركاء بولت من أولوياتنا.','يؤسفنا بشدة ما واجهته، ونحن نقدّر كل ساعة تقضينها في خدمة عملائنا.\nتوفير بيئة آمنة ومحترمة ومريحة لجميع شركاء بولت من أولوياتنا.','We are very sorry for what you faced, and we value every hour you spend serving our customers.\nProviding a safe, respectful and comfortable environment for all Bolt partners is one of our priorities.'],
'apol-captain-safety-1-1':['نعتذر لك عن تصرف الراكب، ونشكرك على إبلاغنا.\nستتم مراجعة حسابه واتخاذ الإجراءات اللازمة، وسلامتك تهمنا.',0,'We apologize for the rider\'s behavior, and thank you for reporting it.\nTheir account will be reviewed and the necessary action taken. Your safety matters to us.'],
'apol-captain-safety-1-2':['يؤسفنا الموقف الذي تعرضت له من العميل، ونقدّر تصرفك بحكمة.\nستتم مراجعة حسابه واتخاذ الإجراء اللازم.',0,'We are sorry for the situation you faced with the rider, and we appreciate how wisely you handled it.\nTheir account will be reviewed and the necessary action taken.'],
'apol-captain-safety-2-1':['يؤسفنا ما وصفته في بلاغك، ونقدّر حرصك على إبلاغنا به.\nأولًا نود أن نطمئن عليك، وسلامتك أولوية لدينا.',0,'We are sorry about what you described in your report, and we appreciate you bringing it to us.\nFirst, we hope you are okay. Your safety is our priority.'],
'apol-captain-safety-2-2':['يؤسفنا ما تعرضت له، ونتفهم أن العمل بعد موقف كهذا ليس سهلًا.\nستتم مراجعة حساب العميل واتخاذ الإجراء اللازم.',0,'We are sorry for what happened to you, and we understand that carrying on working after something like this is not easy.\nThe rider\'s account will be reviewed and the necessary action taken.'],
'apol-captain-safety-3-1':['نعتذر لك بشدة عن تصرف العميل غير اللائق، ونتفهم تمامًا مدى استيائك، فما حدث غير مقبول.\nسلامتك وكرامتك تهمنا، ونحن هنا لدعمك.',0,'We are deeply sorry for the rider\'s inappropriate behavior, and we completely understand how upset you are. What happened is not acceptable.\nYour safety and dignity matter to us, and we are here to support you.'],
'apol-captain-safety-3-2':['ما وصفته موقف صعب، ونعتذر لك عن مرورك به.\nقبل كل شيء نود أن نطمئن عليك، ومن المهم جدًا لنا أن تشعر بالأمن والأمان وأنت تعمل معنا.','ما وصفته موقف صعب، ونعتذر لك عن مرورك به.\nقبل كل شيء نود أن نطمئن عليك، ومن المهم جدًا لنا أن تشعري بالأمن والأمان وأنت تعملين معنا.','What you described is a hard situation, and we are sorry you went through it.\nAbove all, we want to make sure you are okay. It matters greatly to us that you feel safe and secure while working with us.'],
};
for(const [id,[m,f,en]] of Object.entries(A)){ const r=byId[id]; if(!r) continue; set(r,m,f||'',en,/-safety-/.test(id)); }
// 5) ترتيب الاعتذارات + قسم التهدئة
const S=(id,name,order)=>{let s=L.sections.find(x=>x.id===id); if(!s){s={id,name,hub:'hub-apology',order,cases:0};L.sections.push(s);} s.name=name; s.order=order; return s;};
S('apol','للعميل — مشكلة في الخدمة',11); S('apol-rs','للعميل — سلامة',11.2); S('apol-cn','للكابتن — مشكلة في الخدمة',11.4); S('apol-cs','للكابتن — سلامة',11.6); S('apol-handle','تهدئة ومتابعة المحادثة',11.8);
const hub=L.hubs.find(h=>h.id==='hub-apology'); hub.name='اعتذارات وتهدئة';
const LV={1:'اعتذار خفيف (موقف بسيط)',2:'اعتذار متوسط (منزعج)',3:'اعتذار قوي (غاضب جدًا)'};
for(const c of L.cases){ const m=c.id.match(/^apol-(customer|captain)-(normal|safety)-(\d)$/); if(!m) continue;
  c.section=m[1]==='customer'?(m[2]==='safety'?'apol-rs':'apol'):(m[2]==='safety'?'apol-cs':'apol-cn');
  c.title=LV[m[3]]; c.family_id=c.id; c.family_title=c.title; c.family_rank=+m[3]-1;
  c.replies.forEach((r,i)=>{r.title='صيغة '+(i+1); r.stage='صيغة '+(i+1);});
}
// 6) عبارات التهدئة
const H=[
['h-wait','محتاجين وقت للتحقق',
 'نشكرك على انتظارك. نراجع التفاصيل الآن حتى نعطيك إجابة دقيقة، ونقدّر صبرك.',0,'Thank you for waiting. We are checking the details now so we can give you an accurate answer, and we appreciate a little more patience.'],
['h-late','تأخرنا في الرد',
 'نعتذر لك عن التأخر في الرد، ونقدّر انتظارك.\nنحن معك الآن، وسنكمل معك من حيث توقفنا.',0,'We are sorry for the late reply, and we appreciate you waiting.\nWe are with you now and will continue from where we left off.'],
['h-angry','تهدئة شخص غاضب',
 'نتفهم تمامًا غضبك، ومن حقك أن تنزعج.\nنحن هنا لنستمع إليك ونفهم ما حدث بالضبط، فاشرح لنا التفاصيل على راحتك.','نتفهم تمامًا غضبك، ومن حقك أن تنزعجي.\nنحن هنا لنستمع إليك ونفهم ما حدث بالضبط، فاشرحي لنا التفاصيل على راحتك.','We completely understand your anger, and you have every right to be upset.\nWe are here to listen and understand exactly what happened, so please explain the details in your own time.'],
['h-repeat','المشكلة تكررت معه',
 'نعتذر لك لأن الأمر تكرر معك، ونتفهم أن تكراره يزيد الانزعاج.\nملاحظتك محل اهتمامنا، ونقدّر صبرك وثقتك بنا.',0,'We are sorry this has happened to you again, and we understand that it makes it even more frustrating.\nYour feedback has our attention, and we value your patience and trust.'],
['h-details','طلب توضيح بلطف',
 'حتى نتمكن من مساعدتك بشكل صحيح، نرجو منك توضيح ما حدث بالتفصيل، مع تاريخ الرحلة ووقتها إن أمكن.\nكل معلومة تفيدنا في خدمتك.',0,'So we can help you properly, please explain what happened in detail, with the date and time of the trip if possible.\nEvery detail helps us serve you.'],
['h-policy','الرد بالرفض بلطف',
 'نتفهم رغبتك، ونقدّر تواصلك معنا.\nللأسف لا يمكننا تنفيذ هذا الطلب وفق سياسات بولت، ونأمل أن تتفهم ذلك. يسعدنا مساعدتك في أي أمر آخر.','نتفهم رغبتك، ونقدّر تواصلك معنا.\nللأسف لا يمكننا تنفيذ هذا الطلب وفق سياسات بولت، ونأمل أن تتفهمي ذلك. يسعدنا مساعدتك في أي أمر آخر.','We understand what you are asking, and we appreciate you contacting us.\nUnfortunately we cannot do this under Bolt\'s policies, and we hope you understand. We are happy to help with anything else.'],
['h-thanks','شكر على التعاون',
 'نشكرك على تعاونك وتفهمك، فقد ساعدنا ذلك كثيرًا.\nنتمنى لك يومًا سعيدًا.',0,'Thank you for your cooperation and understanding. It helped us a lot.\nWe wish you a lovely day.'],
['h-close','إنهاء المحادثة',
 'يسعدنا أننا استطعنا مساعدتك. إذا احتجت أي شيء آخر فلا تتردد في التواصل معنا.\nنتمنى لك رحلات آمنة ومريحة.','يسعدنا أننا استطعنا مساعدتك. إذا احتجت أي شيء آخر فلا تترددي في التواصل معنا.\nنتمنى لك رحلات آمنة ومريحة.','We are glad we could help. If you need anything else, please do not hesitate to contact us.\nWe wish you safe and comfortable trips.'],
];
H.forEach(([id,title,m,f,en],i)=>{ if(L.cases.some(c=>c.id===id)) return;
  const reps=['rider','captain'].map((kind,j)=>{const r={id:id+'-'+kind,kind,stage:'',title,review:false,prov:'user',workflow_rank:j,fields:[],ready:{},original:null,compensation:null};
    let mm=m,ff=f||'',ee=en; if(kind==='captain'){ee=ee.replace('safe and comfortable trips','a safe and successful day');mm=mm.replace('رحلات آمنة ومريحة','يومًا موفقًا وآمنًا');ff=ff.replace('رحلات آمنة ومريحة','يومًا موفقًا وآمنًا');}
    set(r,mm,ff,ee,false,id!=='h-close'&&id!=='h-thanks'); return r;});
  L.cases.push({id,title,section:'apol-handle',source_section:'apol-handle',family_id:id,family_title:title,hub:'hub-apology',order:0,family_rank:i,source:'user',review:false,auto_sorted:false,procedure:null,replies:reps});
});
// 7) إصلاح صياغات مكسورة أو عامية
const sub=(id,keys,o,n)=>{const r=byId[id]; if(r) for(const k of keys) r.ready[k]=r.ready[k].split(o).join(n);};
const AR=['m','f'], EN=['en','en_f'];
for(const id of Object.keys(byId)){
  sub(id,AR,'وبيوصلك خلال','وسيصلك خلال'); sub(id,AR,'وتقدر تتأكد من','ويمكنك التأكد من');
  sub(id,AR,'سعيد بتواصلك معنا، تقدر تغير البلد، من خلال:','يمكنك تغيير البلد من خلال:');
  sub(id,AR,'تقدر تغير','يمكنك تغيير'); sub(id,AR,'والحظر تلقائيًا من النظام لكثرة إلغاء الطلب','وتبين أن الحظر تلقائي من النظام بسبب كثرة إلغاء الطلبات');
  sub(id,AR,'\nالحظر تلقائيًا من النظام','\nالحظر تلقائي من النظام'); sub(id,AR,'سياسة بولت في بولت','سياسة بولت');
  sub(id,AR,'لحجز رحلة,','لحجز رحلة،');
}
for(const k of EN){ const r=byId['p84-rider']; if(r) r.ready[k]=r.ready[k].replace(' We understand how important it is to know when to expect the money.',''); }
sub('p306-rider-s5',AR,'رغبتِ','رغبت');
{const r=byId['p547-captain']; if(r){ for(const [k,w] of [['m','شريكنا'],['f','شريكتنا']]){ const h=r.ready[k].split('\n').slice(0,2).join('\n');
 r.ready[k]=h+'\nنأخذ مسؤوليتنا في توفير تجربة آمنة على منصة بولت على محمل الجد. ونثق بأن شركاءنا الكباتن لا يتعمدون مخالفة الشروط والأحكام التي وافقوا عليها عند بدء استخدام المنصة، لكن من واجبنا توضيح الحالات التي قد يحدث فيها ذلك.\nعندما تصلنا بلاغات أو شكاوى متكررة من العملاء عن سلوك يخالف شروط بولت وأحكامها، نحقق فيها ونرسل تنبيهًا إلى الكابتن يتضمن تفاصيل ما حدث، حتى يكون على دراية به ونتعاون على بيئة أكثر أمانًا.\nتشرفنا بخدمتك،\nفريق بولت'; } r.direction='outbound'; }}
// 8) تقسيم المجموعات الطويلة
const split=(fid,title,fn)=>{ for(const c of L.cases) if(c.family_id===fid&&c.family_title===title){ const g=fn(c); if(g){ c.family_id=fid+'-'+g[0]; c.family_title=g[1]; c.family_rank=(c.family_rank||0)+g[2]; } } };
const body=c=>c.replies[0].ready.m;
const rider=c=>c.replies[0].kind==='rider';
split('p102','رسوم الإلغاء — العميل والكابتن',c=>rider(c)?['r','رسوم الإلغاء — اعتراض العميل',0]
  : /عدم وجود تعويض|عدم رفع شكوى/.test(body(c))?['no','رسوم الإلغاء — الكابتن: لا يوجد تعويض',0.2]:['yes','رسوم الإلغاء — الكابتن: تم التعويض أو المتابعة',0.1]);
split('p424-2','عدم إنهاء الرحلة أو بدء الرحلة — ظروف الدفع والتعويض',c=>rider(c)?['r','مبلغ زائد — الرد على العميل',0]
  : /يتم التواصل معك|نود تذكيرك|عدم بدء الرحلة تكررت|عدم إنهاء الرحلة عند الوجهة المحددة تكرر/.test(body(c))?['warn','بدء وإنهاء الرحلة — تنبيه الكابتن',0.1]:['res','بدء وإنهاء الرحلة — نتيجة مراجعة الكابتن',0.2]);
split('p72','حذف الحساب أو التطبيق — العميل والكابتن',c=>rider(c)?['r','حذف الحساب — العميل',0]
  : /محظور|مديونية/.test(c.title+body(c))?['blk','حذف الحساب — كابتن محظور أو عليه مديونية',0.2]:['c','حذف الحساب — الكابتن',0.1]);
L.counts={hubs:L.hubs.length,sections:L.sections.length,cases:L.cases.length,replies:L.cases.reduce((a,c)=>a+c.replies.length,0)};
for(const s of L.sections) if('cases' in s) s.cases=L.cases.filter(c=>c.section===s.id).length;
for(const h of L.hubs) if('cases' in h) h.cases=L.cases.filter(c=>c.hub===h.id).length;
return L;}
