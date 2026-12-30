// Patch 2 (2026-12-30): outbound frame, duplicate thanks, Arabic voice/spelling, safety apologies, mirrored drafts.
// Self-contained so it can be pasted into a Cloudflare execute call.
function patch2(L){
  const P=JSON.parse(JSON.stringify(L)), AT='2026-12-30T23:30:00Z', log={};
  const bump=k=>log[k]=(log[k]||0)+1;
  const TH='شكرًا لتواصلك معنا.', THEN='Thank you for contacting us.';
  const SUBS=[
    [/(?<!\S)بـ(?=[\u0621-\u064A])/g,'ب'],[/(?<!\S)بناء على/g,'بناءً على'],[/(?<!\S)بان(?!\S)/g,'بأن'],
    [/(?<!\S)وآمل(?!\S)/g,'ونأمل'],[/(?<!\S)آمل(?!\S)/g,'نأمل'],[/(?<!\S)سأغلق(?!\S)/g,'سنغلق'],[/علما أننا/g,'علمًا أننا'],
    [/(?<!\S)(حالي|أيض|دائم|تمام|مؤقت|نهائي|غالب|علم|شكر|فور|تلقائي)ا(?![\u0600-\u06FF])/g,'$1ًا'],
    [/نقدر انتظارك تم استلام الشكوى ويتم خدمتك حاليًا بالشكوى/g,'نقدّر انتظارك، تم استلام الشكوى، ويتم خدمتك حاليًا في الشكوى'],
    [/لا يمكنك مشاركة أي تفاصيل/g,'لا يمكننا مشاركة أي تفاصيل'],
    [/نحن معاك لو احتجت أي حاجة تانية/g,'نحن معك إذا احتجت أي شيء آخر'],[/، نحن معاك لو احتجت أي حاجة\./g,'، نحن معك دائمًا.'],
  ];
  const ONE={
    'draft44-s8-03-captain':[['m',TH+' نتفهم','نتفهم'],['f',TH+' نتفهم','نتفهم'],['en',THEN+' We understand','We understand'],['en_f',THEN+' We understand','We understand']],
    'p398-rider':[['m','\nشكرًا لتواصلك معنا.!',''],['f','\nشكرًا لتواصلك معنا.!','']],
    'p392-rider-s4':[['m',' ونشكر لك تواصلك معنا.','.'],['f',' ونشكر لك تواصلك معنا.','.'],['en',', and thank you for contacting us.','.'],['en_f',', and thank you for contacting us.','.']],
    'p392-rider-s6':[['m',' ونشكر لك تواصلك معنا.','.'],['f',' ونشكر لك تواصلك معنا.','.'],['en',', and thank you for contacting us.','.'],['en_f',', and thank you for contacting us.','.']],
    's8-06-rider':[['en',' Thank you for contacting us.',''],['en_f',' Thank you for contacting us.','']],
  };
  for(const c of P.cases)for(const r of c.replies){
    const rd=r.ready; const before=JSON.stringify(rd);
    for(const k of ['m','f'])if(rd[k])for(const [a,b] of SUBS)rd[k]=rd[k].replace(a,b);
    for(const k of ['m','f'])if(rd[k]){const ls=rd[k].split('\n');if(ls[2]===TH&&ls[3]&&/^شكرًا لتواصلك مع (فريق )?بولت/.test(ls[3])){ls[3]=ls[3].replace(/^شكرًا لتواصلك مع (فريق )?بولت[،.]?\s*/,'');if(!ls[3])ls.splice(3,1);rd[k]=ls.join('\n');bump('lead-thanks');}}
    for(const k of ['en','en_f'])if(rd[k]){const ls=rd[k].split('\n');const i=ls.indexOf(THEN);if(i>=0&&ls[i+1]===''&&/^Thank you for (contacting|reaching out to) (the )?Bolt( Support| Safety)?( team| Team)?[.,!]\s*/.test(ls[i+2]||'')){ls[i+2]=ls[i+2].replace(/^Thank you for (contacting|reaching out to) (the )?Bolt( Support| Safety)?( team| Team)?[.,!]\s*/,'');if(!ls[i+2])ls.splice(i+2,1);rd[k]=ls.join('\n').replace(/\n{3,}/g,'\n\n');bump('lead-thanks-en');}}
    for(const [k,a,b] of ONE[r.id]||[])if(rd[k]&&rd[k].includes(a)){rd[k]=rd[k].replace(a,b);bump('dup-thanks:'+r.id);}
    // Outbound: we start the contact, so no thanks line (Jimmy's frame rule).
    const body=(rd.m||'').split('\n').slice(2,5).join('\n');
    if(r.direction!=='inbound'&&/(^|\n|، ?)و?نتواصل معك/.test(body)){
      let hit=false;
      for(const k of ['m','f'])if(rd[k]){const ls=rd[k].split('\n');const n=ls.filter(l=>l.trim()!==TH);if(n.length!==ls.length){rd[k]=n.join('\n');hit=true;}}
      for(const k of ['en','en_f'])if(rd[k]){const ls=rd[k].split('\n');const n=ls.filter(l=>l.trim()!==THEN);if(n.length!==ls.length){rd[k]=n.join('\n');hit=true;}}
      r.direction='outbound'; if(hit)bump('outbound');
    }
    // Safety apologies use the safety frame.
    if(/^apol-(customer|captain)-safety-/.test(c.id)){
      for(const k of ['m','f'])if(rd[k])rd[k]=rd[k].replace('معك أحمد من فريق بولت.','معك أحمد من فريق بولت للسلامة.').replace(/\nفريق بولت$/,'\nفريق بولت للسلامة');
      for(const k of ['en','en_f'])if(rd[k])rd[k]=rd[k].replace('This is Ahmed from the Bolt team.','This is Ahmed from the Bolt Safety team.').replace(/Bolt Support Team$/,'Bolt Safety Team');
      if(c.hub==='hub-apology'&&!c.safety_frame)c.safety_frame=true;
    }
    if(JSON.stringify(rd)!==before){bump('replies-changed');r.edited={at:AT,by:'owner',note:'PATCH2: إطار/إملاء/صيغة الفريق'};}
  }
  // Mirrored drafts (procedures already exist for the other party; marked for review).
  const mk=(id,title,stage,rank,m,f,en)=>({id,kind:'captain',stage,title,review:true,prov:'mirror',workflow_rank:rank,fields:[],
    ready:{m,f,en,en_f:en,en_review:true},edited:{at:AT,by:'owner',note:'MIRROR: نسخة الكابتن من رد موجود للعميل — للمراجعة'},original:null,compensation:null});
  const hdrM='حياك الله شريكنا {{اسم العميل}}،\nمعك أحمد من فريق بولت للسلامة.\nشكرًا لتواصلك معنا.\n', hdrF='حياك الله شريكتنا {{اسم العميل}}،\nمعك أحمد من فريق بولت للسلامة.\nشكرًا لتواصلك معنا.\n';
  const endM='\nتشرفنا بخدمتك،\nفريق بولت للسلامة', endF='\nتشرفنا بخدمتكِ،\nفريق بولت للسلامة';
  const hdrE='Dear {{اسم العميل}},\nThis is Ahmed from the Bolt Safety team.\nThank you for contacting us.\n\n', endE='\n\nBest regards,\nBolt Safety Team';
  const src84=P.cases.find(c=>c.id==='s8-04');
  if(src84&&!P.cases.some(c=>c.id==='s8-04-cap')){
    const t='الكابتن يسأل عن الإجراء المتخذ تجاه العميل';
    P.cases.push({...JSON.parse(JSON.stringify(src84)),id:'s8-04-cap',title:t,family_id:'s8-04',family_title:src84.family_title,source:'mirror',review:true,mirror_of:'s8-04',order:(src84.order||0)+1,
      replies:[mk('s8-04-captain',t,'',0,
        hdrM+'للأسف لا يمكننا مشاركة أي تفاصيل للإجراء المتخذ تجاه العميل، ولكن نعدك أنه تم أخذ الإجراء اللازم. سلامتك ورفاهيتك هي أهم أولوياتنا.\nيرجى التواصل معنا إذا كنت بحاجة إلى مزيد من المساعدة.'+endM,
        hdrF+'للأسف لا يمكننا مشاركة أي تفاصيل للإجراء المتخذ تجاه العميل، ولكن نعدكِ أنه تم أخذ الإجراء اللازم. سلامتكِ ورفاهيتكِ هي أهم أولوياتنا.\nيرجى التواصل معنا إذا كنتِ بحاجة إلى مزيد من المساعدة.'+endF,
        hdrE+'We cannot share the details of the action taken against the customer, but we assure you that the necessary action has been taken. Your safety and wellbeing are our highest priority, and please contact us if you need further assistance.'+endE)]});
    bump('added-case');
  }
  const src3=P.cases.find(c=>c.id==='apol-customer-safety-3');
  if(src3&&!P.cases.some(c=>c.id==='apol-captain-safety-3')){
    const t='سائق · سلامة · مستوى ٣ (أشد)';
    P.cases.push({...JSON.parse(JSON.stringify(src3)),id:'apol-captain-safety-3',title:t,family_id:'apol-captain-safety-3',family_title:t,source:'mirror',review:true,mirror_of:'apol-customer-safety-3',order:12,
      replies:[
        mk('apol-captain-safety-3-1',t,'صيغة ١',0,hdrM+'نعتذر لك عن تصرف العميل غير اللائق، ونتفهم تمامًا مدى استيائك من هذه التجربة.'+endM,hdrF+'نعتذر لكِ عن تصرف العميل غير اللائق، ونتفهم تمامًا مدى استيائكِ من هذه التجربة.'+endF,
          hdrE+"We apologize for the customer's inappropriate behavior, and we fully understand how upsetting this experience was."+endE),
        mk('apol-captain-safety-3-2',t,'صيغة ٢',1,hdrM+'نتفهم تمامًا مدى أهمية أن تشعر بالأمن والأمان أثناء رحلتك.'+endM,hdrF+'نتفهم تمامًا مدى أهمية أن تشعري بالأمن والأمان أثناء رحلتكِ.'+endF,
          hdrE+'We fully understand how important it is for you to feel safe and secure during your trip.'+endE)]});
    bump('added-case');
  }
  const cnt=id=>P.cases.filter(c=>c.section===id).length, hc=id=>P.cases.filter(c=>c.hub===id).length;
  for(const s of P.sections)if('cases' in s)s.cases=cnt(s.id);
  for(const h of P.hubs)if('cases' in h)h.cases=hc(h.id);
  P.counts={hubs:P.hubs.length,sections:P.sections.length,cases:P.cases.length,replies:P.cases.reduce((n,c)=>n+c.replies.length,0)};
  P.generated_at=AT;
  return {P,log};
}
if(typeof module!=='undefined')module.exports={patch2};
