// Text rules for the Bolt support library: team voice, one frame, spelling, placeholders.
// Pure functions: no I/O. Used by the library migration and by the dashboard editor.
const AR = '\\u0600-\\u06FF';
const NA = `(?<![${AR}])`, NZ = `(?![${AR}])`;
export const EN_MAP = [[/\(insert date\)/g,'{{تاريخ الرحلة}}'],[/the \{\{اسم الغرض\}\}/g,'your item'],[/\{\{اسم الغرض\}\}/g,'your item'],
 [/\bI\s+am\b/g,'we are'],[/\bI'm\b/g,"we're"],[/\bI\s+was\b/g,'we were'],[/\bI\s+were\b/g,'we were'],[/\bI've\b/g,"we've"],[/\bI'll\b/g,"we'll"],
 [/\bI'd\b/g,"we'd"],[/\bI\b/g,'we'],[/\bmyself\b/g,'ourselves'],[/\bmine\b/g,'ours'],[/\bmy\b/g,'our'],[/\bMy\b(?! (?:rides|services|vehicles))/g,'Our'],[/\bme\b/g,'us'],[/\bwe\s+has\b/g,'we have'],[/\bwe\s+is\b/g,'we are']];
export function teamEn(t){
  const parts=t.split(/(“[^”]*”|"[^"\n]*")/);
  for(let i=0;i<parts.length;i+=2){
    let s=parts[i];
    for(const [a,b] of EN_MAP) s=s.replace(a,b);
    s=s.replace(/(^|[.!?]\s+|\n\s*)(we|our|us)\b/g,(m,p,w)=>p+w[0].toUpperCase()+w.slice(1));
    parts[i]=s;
  }
  return parts.join('');
}
export const AR_MAP=[['يمكنني','يمكننا'],['أتفهم','نتفهم'],['وأتفهم','ونتفهم'],['سأقوم','سنقوم'],['وسأقوم','وسنقوم'],['إليّ','إلينا'],
 ['تساعدني','تساعدنا'],['سيساعدني','سيساعدنا'],['لديّ','لدينا'],['أولويتي','أولويتنا'],['أتطلع','نتطلع'],['وأتطلع','ونتطلع'],
 ['واتخذت','واتخذنا'],['مراجعتي','مراجعتنا'],['تواصلك معي','تواصلك معنا'],['بلغتنا','بلغنا'],['أتعامل','نتعامل'],['أحرص','نحرص'],['وأحرص','ونحرص'],['أقدّر','نقدّر'],['وأقدّر','ونقدّر'],['أوضح','نوضح'],['وأوضح','ونوضح'],
 ['أطمئنك','نطمئنك'],['أوصي','نوصي'],['أوصيك','نوصيك'],['وأسعى','ونسعى'],['أسعى','نسعى'],['أعلمك','نعلمك'],['أذكّرك','نذكّرك'],['أذكرك','نذكرك'],
 ['أولويتي،','أولويتنا،'],['أولوياتي','أولوياتنا'],['أولوياتي،','أولوياتنا،'],['أقوم','نقوم'],['أضفت','أضفنا'],['وأعمل','ونعمل'],['أحتفظ','نحتفظ'],
 ['أسمع','نسمع'],['أردت','أردنا'],['لأحاول','لنحاول'],['وسأكون','وسنكون'],['سأكون','سنكون'],['أتوقع','نتوقع'],['أعدك','نعدك'],['سأستمر','سنستمر'],
 ['أرسلتها','أرسلناها'],['أحيلك','نحيلك'],['أصدرت','أصدرنا'],['وأدخلتها','وأدخلناها'],['وأعدت','وأعدنا'],['وسأتحقق','وسنتحقق'],['سأتخذ','سنتخذ'],
 ['أحصل','نحصل'],['أسجل','نسجل'],['أبلغتني','أبلغتنا'],['اهتمامي','اهتمامنا'],['وتقديري','وتقديرنا'],['تقديري','تقديرنا'],['إفادتي','إفادتنا'],
 ['وإفادتي','وإفادتنا'],['زودني','زودنا'],['وردتني','وردتنا'],['تهمني','تهمنا'],['تمكنني','تمكننا'],['تمكني','تمكننا'],['يهمّني','يهمّنا'],['خدماتي','خدماتنا'],
 ['مسؤوليتي','مسؤوليتنا'],['مايرضيني','ما يرضينا'],['لأنني','لأننا'],['تعطيني','تعطينا'],['تسعدني','تسعدنا'],['تزودني','تزودنا'],['ترضيني','ترضينا'],
 ['معالجتي','معالجتنا'],['يمسني','يمسنا'],['عمليتي','عمليتنا'],['تفيدني','تفيدنا'],['يسرني','يسرنا'],['مركباتي','مركباتنا'],['بي،','بنا،'],['ثقتك بي','ثقتك بنا'],
 ['أختيار','اختيار'],['فريقي','فريقنا'],['بحقي','بحقنا'],['منّي','منّا'],['عنّي','عنّا'],['أتلقَّ','نتلقَّ']];
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const AR_RES=AR_MAP.map(([a,b])=>[new RegExp(NA+esc(a)+NZ,'g'),b]);
export const WORDS={"الامر": "الأمر", "بالاسفل": "بالأسفل", "اشرطة": "أشرطة", "المكافاة": "المكافأة", "بالانجليزي": "بالإنجليزي", "ارباحك": "أرباحك", "ارباح": "أرباح", "ازالة": "إزالة", "الرحله": "الرحلة", "امانتك": "أمانتك", "اسفل": "أسفل", "بالاعلى": "بالأعلى", "اجمالي": "إجمالي", "مره": "مرة", "بانه": "بأنه", "صوره": "صورة", "باي": "بأي", "اشعار": "إشعار", "تاكيد": "تأكيد", "للاسف": "للأسف", "اضافه": "إضافة", "مفعله": "مفعّلة", "منطقه": "منطقة", "بصوره": "بصورة", "مكافات": "مكافآت", "الاساسية": "الأساسية", "اقصى": "أقصى", "اضافتها": "إضافتها", "نسبه": "نسبة", "لانه": "لأنه", "اعلامك": "إعلامك", "بالغاء": "بإلغاء", "شحنه": "شحنة", "باخذ": "بأخذ", "سياره": "سيارة", "المنطقه": "المنطقة", "لانها": "لأنها", "الدعوه": "الدعوة", "لاخر": "لآخر", "باعلى": "بأعلى", "الابطال": "الأبطال", "واكمال": "وإكمال", "واحده": "واحدة", "وانما": "وإنما", "هيئه": "هيئة", "استعاده": "استعادة", "مشكله": "مشكلة", "مراجعه": "مراجعة", "ايداع": "إيداع", "محادثه": "محادثة", "الاكرامية": "الإكرامية", "اللازمه": "اللازمة", "الدردشه": "الدردشة", "الامامية": "الأمامية", "ملاحظه": "ملاحظة", "بالاكل": "بالأكل", "افراد": "أفراد", "الاسرة": "الأسرة", "بادخال": "بإدخال", "فئه": "فئة", "الفئه": "الفئة", "اولوية": "أولوية", "باسفل": "بأسفل", "رحله": "رحلة", "علامه": "علامة", "واوقف": "وأوقف", "برحله": "برحلة", "لاعادة": "لإعادة", "لاسطول": "لأسطول", "واعطاء": "وإعطاء", "احدهم": "أحدهم", "معرفه": "معرفة", "مختلفه": "مختلفة", "جديده": "جديدة", "بانها": "بأنها", "احدث": "أحدث", "بامكانك": "بإمكانك", "تاخير": "تأخير", "بتاخيره": "بتأخيره", "بالاخضر": "بالأخضر", "وتصفيه": "وتصفية", "بالاحمر": "بالأحمر", "الي": "إلى", "مسافه": "مسافة", "المسافه": "المسافة", "الاسبوعي": "الأسبوعي", "اشد": "أشد", "للامر": "للأمر", "لمإذا": "لماذا", "ولمإذا": "ولماذا", "والان": "والآن", "اخرى": "أخرى", "اولا": "أولًا", "انجليزي": "إنجليزي", "الانجليزية": "الإنجليزية", "انهاء": "إنهاء", "افادتك": "إفادتك", "دوما": "دائمًا", "استيائك": "استياءك"};
const WORDS_RX=new RegExp(NA+'('+Object.keys(WORDS).sort((a,b)=>b.length-a.length).join('|')+')'+NZ,'g');
export const SPELL=[[/(?<!\S)او(?!\S)/g,'أو'],[/(?<!\S)الى(?!\S)/g,'إلى'],[/(?<!\S)اذا(?!\S)/g,'إذا'],[/(?<!\S)اي(?!\S)/g,'أي'],
 [/بناءا/g,'بناءً'],[new RegExp(NA+'لان'+NZ,'g'),'لأن'],[new RegExp('نهائيا'+NZ,'g'),'نهائيًا'],[new RegExp('الشكاوي'+NZ,'g'),'الشكاوى'],[new RegExp(NA+'شكاوي'+NZ,'g'),'شكاوى'],
 [new RegExp(NA+'احدى'+NZ,'g'),'إحدى'],[new RegExp(NA+'واخذ'+NZ,'g'),'وأخذ'],[new RegExp(NA+'ان(?= (تم|كان|كانت|لم|وجد|وجدت)'+NZ+')','g'),'إن'],
 [new RegExp(NA+'(ان)(ه|ك|ها|كم|نا)'+NZ,'g'),'أن$2'],[/بتاريخ \{\{التاريخ\}\}/g,'بتاريخ {{تاريخ الرحلة}}'],[/\{\{المدة\}\}/g,'{{مدة الحظر}}'],
 [/لـ ?الغرض المفقود/g,'{{الغرض المفقود}}'],[/عثر على الغرض المفقود/g,'عثر على {{الغرض المفقود}}'],[new RegExp(NA+'و (?=['+AR+'])','g'),'و'],[/(?<!\S)اخذ(?!\S)/g,'أخذ'],
 [new RegExp(NA+'(اعلى|اخرى|احد|ادنى|اثناء|ام)'+NZ,'g'),m=>({'اعلى':'أعلى','اخرى':'أخرى','احد':'أحد','ادنى':'أدنى','اثناء':'أثناء','ام':'أم'})[m]],
 [new RegExp(NA+'(و?)(الالغاء|اضافة|ارجاع)'+NZ,'g'),(m,w,x)=>w+({'الالغاء':'الإلغاء','اضافة':'إضافة','ارجاع':'إرجاع'})[x]],
 [new RegExp(NA+'(حالي|أيض|دائم|تمام|مؤقت|غالب|علم|شكر|فور|تلقائي|نقد|مسبق|مجان|تقريب)ا'+NZ,'g'),'$1ًا'],
 [WORDS_RX,m=>WORDS[m]],[new RegExp('(['+AR+'])اً'+NZ,'g'),'$1ًا'],
 [/ +([،.؟!:])/g,'$1'],[/[ \t]+\n/g,'\n'],[/  +/g,' ']];
export function arFix(t){for(const [a,b] of AR_RES)t=t.replace(a,b);for(const [a,b] of SPELL)t=t.replace(a,b);return t;}
const SIGN=/^فريق بولت(?: للسلامة)?\.?$/;
export function dropDoubleSign(t){
  let ls=t.trimEnd().split('\n');
  if(ls.length>=4&&ls.at(-2).startsWith('تشرفنا بخدمت')&&SIGN.test(ls.at(-1).trim())&&SIGN.test(ls.at(-3).trim())){ls=ls.slice(0,-2);ls[ls.length-1]=ls.at(-1).replace(/\.+$/,'');}
  return ls.join('\n');
}
export function dropDoubleSignEn(t){
  let ls=t.trimEnd().split('\n');
  const sig=s=>/^(Bolt( Safety| Support)?( Team)?|The Bolt (Safety )?Team)\.?$/.test(s.trim());
  if(ls.length>=4&&sig(ls.at(-1))&&/^(Best regards|Regards|Kind regards),?$/.test(ls.at(-2).trim())&&sig(ls.at(-3)))ls=ls.slice(0,-2);
  return ls.join('\n');
}
export function titleFix(s){let t=s.replace(/^\s*\d+\s*[-–.]\s*/,'').replace(/\s+([.،])\s*$/,'');return t.replace(/^[ .]+|[ .]+$/g,'');}
const AR_TOP=/^(معك أحمد.*|معك فريق السلامة.*|نتواصل معك من (قسم|فريق) السلامة( في بولت)?\.?|سعداء بتواصلك.*|شكرًا لتواصلك معنا\.?|نشكرك لتواصلك مع فريق السلامة\.?)$/;
const AR_END=/^(تشرفنا بخدمتكِ?[،.]?|فريق بولت( للسلامة)?\.?|مع (خالص )?التحية،?|مع التحية\.?)$/;
const EN_TOP=/^(This is Ahmed from.*|This is the Bolt Safety Team\.?|We are contacting you from the Bolt Safety [Tt]eam[.!]?|Thank you for contacting us\.?|We are happy to hear from you.*)$/;
const EN_END=/^(Best regards,?|Kind regards,?|Regards,?|It was a pleasure serving you,?|We are happy to have served you,?|(The )?Bolt( Safety| Support)?( Team)?\.?)$/;
export function bodyOf(lines,top,end,greet){
  const ls=lines.map(l=>l.trim());
  while(ls.length&&!ls[0])ls.shift();
  if(ls.length&&greet(ls[0]))ls.shift();
  for(let i=0;i<4;i++){while(ls.length&&!ls[0])ls.shift();if(ls.length&&top.test(ls[0]))ls.shift();}
  while(ls.length&&(!ls.at(-1)||end.test(ls.at(-1))))ls.pop();
  if(ls.length&&/[،,]$/.test(ls.at(-1)))ls[ls.length-1]=ls.at(-1).slice(0,-1).trimEnd()+'.';
  if(ls.length&&!/[.!?؟:)\]}”"]$/.test(ls.at(-1)))ls[ls.length-1]+='.';
  return ls;
}
export const isSafety=(c,m)=>m.split('\n').slice(0,3).join('\n').includes('للسلامة')||c.hub==='hub-safety';
export const isInbound=(r,m)=>(r.direction==='inbound'||r.direction==='outbound')?r.direction==='inbound':m.includes('شكرًا لتواصلك معنا');
export function arFrame(text,{captain,female,safety,inbound}){
  const team=safety?'فريق بولت للسلامة':'فريق بولت';
  const g=captain?(female?'حياك الله شريكتنا':'حياك الله شريكنا'):(female?'حياك الله عزيزتي':'حياك الله عزيزي');
  const b=bodyOf(text.split('\n'),AR_TOP,AR_END,s=>['حياك الله','مرحب','أهلا','اهلا'].some(p=>s.startsWith(p)));
  return [g+' {{اسم العميل}}،','معك أحمد من '+team+'.',...(inbound?['شكرًا لتواصلك معنا.']:[]),...b,'تشرفنا بخدمتك،',team].join('\n');
}
export function enFrame(text,{safety,inbound}){
  const b=bodyOf(text.split('\n'),EN_TOP,EN_END,s=>['Dear','Hello','Hi '].some(p=>s.startsWith(p)));
  while(b.length&&!b.at(-1))b.pop();
  const out=['Dear {{اسم العميل}},','This is Ahmed from the Bolt '+(safety?'Safety team.':'team.'),...(inbound?['Thank you for contacting us.']:[]),'',...b,'','Best regards,',safety?'Bolt Safety Team':'Bolt Support Team'];
  return out.join('\n').replace(/\n{3,}/g,'\n\n');
}
export function frameReply(c,r){
  if(r.kind!=='rider'&&r.kind!=='captain')return;
  const rd=r.ready,m=rd.m||'';
  if(!m.trim())return;
  const o={captain:r.kind==='captain',safety:isSafety(c,m),inbound:isInbound(r,m)};
  for(const [k,female] of [['m',false],['f',true]]) if(rd[k]) rd[k]=arFrame(rd[k],{...o,female});
  for(const k of ['en','en_f']) if(rd[k]) rd[k]=enFrame(rd[k],o);
}
const SYN=[['التاريخ','تاريخ الرحلة'],['المدة','مدة الحظر'],['الوقت','وقت الرحلة']];
export function alignPlaceholders(rd){
  const a=new Set([...(rd.m||'').matchAll(/\{\{([^}]*)\}\}/g)].map(x=>x[1]));
  for(const k of ['en','en_f']){
    let t=rd[k]||'';const t0=t;
    for(const [x,y] of SYN)for(const [o,n] of [[x,y],[y,x]])if(t.includes('{{'+o+'}}')&&!a.has(o)&&a.has(n))t=t.split('{{'+o+'}}').join('{{'+n+'}}');
    if(t!==t0)rd[k]=t;
  }
}
export function fixLibrary(L,A){
  const P=JSON.parse(JSON.stringify(L));
  for(const s of P.sections)s.name=titleFix(s.name);
  for(const c of P.cases){
    c.title=titleFix(c.title);
    for(const r of c.replies){
      const rd=r.ready;
      for(const k of ['m','f'])if(rd[k])rd[k]=dropDoubleSign(arFix(rd[k]));
      for(const k of ['en','en_f'])if(rd[k])rd[k]=dropDoubleSignEn(teamEn(rd[k]));
      if(r.kind==='captain')for(const [k,n] of [['m','حياك الله شريكنا'],['f','حياك الله شريكتنا']]){const t=rd[k]||'';if(t.startsWith('حياك الله عزيز'))rd[k]=t.replace(/^حياك الله عزيز(?:ي|تي)(?:\s*\/\s*عزيزتي)?/,n);}
    }
  }
  const idx=new Map();for(const c of P.cases)for(const r of c.replies)idx.set(r.id,r);
  for(const [rid,p] of Object.entries(A.replace||{})){const r=idx.get(rid);Object.assign(r.ready,p.ready);r.review=true;if(p.ready.en&&!p.ready.en_f)r.ready.en_f=p.ready.en;r.edited={at:A.at,by:'owner',note:'PROPOSED: '+p.why};}
  const added=new Set();
  for(const ar of A.add_reply||[]){const c=P.cases.find(x=>x.id===ar.case);const r=JSON.parse(JSON.stringify(ar.reply));if(!r.ready.en_f)r.ready.en_f=r.ready.en;c.replies.push(r);added.add(r.id);}
  for(const nc of A.add||[])P.cases.push(nc);
  P.counts={hubs:P.hubs.length,sections:P.sections.length,cases:P.cases.length,replies:P.cases.reduce((n,c)=>n+c.replies.length,0)};
  P.generated_at=A.at;
  for(const c of P.cases)for(const r of c.replies)if(!(rid=>rid in (A.replace||{}))(r.id)&&!added.has(r.id))frameReply(c,r);
  for(const c of P.cases)for(const r of c.replies)alignPlaceholders(r.ready);
  return P;
}

// ---------- Lint: what the editor and the copy button warn about ----------
const PH=t=>new Set([...(t||'').matchAll(/\{\{([^}]*)\}\}/g)].map(x=>x[1].trim()));
export const placeholders=t=>[...PH(t)];
const EN_FIRST=/\b(I|I'm|I've|I'll|I'd|me|my|mine|myself)\b/;
export function lintReply(c,r){
  const out=[],rd=r.ready||{},warn=(k,msg)=>out.push({k,msg});
  const captain=r.kind==='captain',m=rd.m||'';
  if(r.kind!=='rider'&&r.kind!=='captain')return out;
  const safety=isSafety(c,m),inbound=isInbound(r,m),team=safety?'فريق بولت للسلامة':'فريق بولت';
  for(const [k,female] of [['m',false],['f',true]]){
    const t=(rd[k]||'').trim();if(!t){if(k==='m')warn(k,'النص العربي فاضي');continue;}
    const ls=t.split('\n').map(s=>s.trim());
    const g=captain?(female?'حياك الله شريكتنا':'حياك الله شريكنا'):(female?'حياك الله عزيزتي':'حياك الله عزيزي');
    if(!ls[0].startsWith(g))warn(k,'التحية لازم تبدأ بـ«'+g+'»');
    if(ls[1]!=='معك أحمد من '+team+'.')warn(k,'السطر الثاني لازم يكون «معك أحمد من '+team+'.»');
    const hasThanks=ls[2]==='شكرًا لتواصلك معنا.';
    if(inbound&&!hasThanks)warn(k,'رد على رسالة جاية: ناقص «شكرًا لتواصلك معنا.»');
    if(!inbound&&hasThanks)warn(k,'إحنا اللي بادئين التواصل: شيل «شكرًا لتواصلك معنا.»');
    if(t.split('شكرًا لتواصلك').length>2)warn(k,'«شكرًا لتواصلك» متكررة');
    if(ls.at(-1)!==team||!/^تشرفنا بخدمتكِ?،$/.test(ls.at(-2)||''))warn(k,'الختام لازم يكون «تشرفنا بخدمتك،» ثم «'+team+'»');
    const fixed=arFix(t);
    if(fixed!==t){const a=t.split(/\s+/),b=fixed.split(/\s+/);const d=[];for(let i=0;i<Math.min(a.length,b.length)&&d.length<4;i++)if(a[i]!==b[i])d.push(a[i]+' ← '+b[i]);warn(k,'إملاء/صيغة الفريق: '+(d.join('، ')||'مسافات أو علامات ترقيم'));}
  }
  for(const k of ['en','en_f']){
    const t=(rd[k]||'').trim();if(!t){if(k==='en')warn(k,'English text is empty');continue;}
    if(!t.startsWith('Dear '))warn(k,'Start with "Dear {{اسم العميل}},"');
    if(/Kind regards/i.test(t))warn(k,'Use "Best regards," not "Kind regards"');
    const sig=safety?'Bolt Safety Team':'Bolt Support Team';
    if(!t.endsWith('Best regards,\n'+sig))warn(k,'End with "Best regards," then "'+sig+'"');
    const plain=t.replace(/“[^”]*”|"[^"\n]*"/g,'');
    if(EN_FIRST.test(plain))warn(k,'Team voice: "'+plain.match(EN_FIRST)[0]+'" → we / us / our');
    if(inbound!==/\nThank you for contacting us\.\n/.test(t))warn(k,inbound?'Missing "Thank you for contacting us."':'Outbound message: remove "Thank you for contacting us."');
  }
  const base=PH(m);
  for(const k of ['f','en','en_f']){
    if(!rd[k])continue;const p=PH(rd[k]);
    const miss=[...base].filter(x=>!p.has(x)),extra=[...p].filter(x=>!base.has(x));
    if(miss.length||extra.length)warn(k,'الحقول مش زي العربي: '+[...miss.map(x=>'ناقص {{'+x+'}}'),...extra.map(x=>'زيادة {{'+x+'}}')].join('، '));
  }
  return out;
}

// ---------- Search ----------
export function norm(s){return String(s||'').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();}
const SYN_GROUPS=[['كابتن','سائق','سواق','درايفر','الكابتن','السائق','driver','captain','شريك'],['عميل','راكب','عميله','الراكب','العميل','rider','customer','passenger'],
 ['مفقود','مفقودات','نسي','نسيت','شنطه','شنطتي','حقيبه','محفظه','ضايع','غرض','lost','item','forgot'],['تحرش','harassment','لفظي','جنسي','sexual'],['حادث','حادثه','تصادم','accident','crash','اصابه','injury'],
 ['مبلغ','فلوس','اخد','اخذ','كاش','نقدي','cash','money','سعر','تسعيره','اجره','fare','price','زياده','overcharge'],['حظر','بلوك','block','ban','ايقاف','تعليق','suspend','suspension'],
 ['اعتذار','نعتذر','اسف','apology','sorry','apologize'],['سرعه','speed','speeding','مسرع'],['جوال','موبايل','phone','mobile','هاتف'],['مركبه','سياره','عربيه','car','vehicle'],
 ['رحله','مشوار','trip','ride'],['سلاح','weapon','سكين','gun'],['مخدرات','drugs','حشيش'],['سرقه','سرق','theft','steal','stolen','حراميه'],['تهديد','threat','هدد'],
 ['استرداد','استرجاع','refund','تعويض','compensation'],['حساب','account'],['خارج','offline','off'],['تواصل','اتصال','contact','رقم'],['مختلف','different','اختلاف','مختلفه']];
const SYNW=new Map();for(const g of SYN_GROUPS){const n=g.map(norm);for(const w of n)SYNW.set(w,n);}
const strip=w=>w.length>4&&w.startsWith('ال')?w.slice(2):w;
export function expand(word){const w=norm(word);return SYNW.get(w)||SYNW.get(strip(w))||[w];}
export function indexCase(c){
  const t=norm(c.title+' '+(c.family_title||''));
  const body=norm(c.replies.map(r=>[r.stage,r.title,r.ready?.m,r.ready?.en].join(' ')).join(' '));
  return {t,body};
}
export function score(ix,q){
  const words=norm(q).split(' ').filter(w=>w.length>1);if(!words.length)return 1;
  let s=0,hit=0;
  for(const w of words){
    const alts=new Set([...expand(w),strip(w)]);let best=0;
    for(const a of alts){if(a.length<2)continue;if(ix.t.includes(a))best=Math.max(best,3);else if(ix.body.includes(a))best=Math.max(best,1);}
    if(best)hit++;s+=best;
  }
  return hit>=Math.ceil(words.length*0.6)?s+hit*2:0;
}

// ---------- Complaint counter ----------
// Every threshold below is quoted from the safety Word file headings (src) or an existing library case. Nothing invented.
export const COMPLAINTS=[
  {id:'vehicle',name:'اختلاف المركبة',kw:['different car','different vehicle','wrong car','car mismatch','اختلاف المركبه','اختلاف مركبه','سياره مختلفه','مركبه مختلفه','العربيه مختلفه'],
   steps:[{min:1,max:1,act:'تنبيه (المرة الأولى)',case:'s6-02'},{min:2,act:'حظر (مرتين أو أكثر)',case:'s6-03',ban:true}],src:'«اختلاف مركبة (اول) - كابتن» / «اختلاف المركبة (من مرتين و أكثر) - كابتن»'},
  {id:'driver',name:'اختلاف الكابتن',kw:['different driver','wrong driver','driver mismatch','اختلاف الكابتن','كابتن مختلف','الكابتن مختلف','سائق مختلف','شخص اخر'],
   steps:[{min:1,max:2,act:'تنبيه (الشكوى الأولى والثانية)',case:'s6-05'},{min:3,act:'حظر نهائي (الثالثة وما بعدها)',case:'s6-06',ban:true}],src:'«اختلاف الكابتن (اول شكوى ثاني شكوى)» / «اختلاف الكابتن (ثالث وفوق نهائي)»'},
  {id:'offapp',name:'رحلة خارج التطبيق',kw:['off app','off-app','offline trip','outside the app','outside app','خارج التطبيق','برا التطبيق','بره التطبيق'],
   steps:[{min:1,max:1,act:'الشكوى الأولى',case:'s11-12'},{min:2,act:'حظر نهائي (أكثر من شكوى)',case:'s11-13',ban:true}],src:'«رحلة خارج التطبيق - كابتن (اول شكوى)» / «(أكثر من شكوى)»'},
  {id:'overcharge',name:'تحصيل مبلغ أكثر',kw:['overcharge','overcharged','charged more','extra money','more money','took more','مبلغ اكثر','مبلغ اكبر','فلوس زياده','زياده في السعر','اخذ مبلغ'],
   steps:[{min:1,max:2,act:'إنذار (أول وثاني مرة)',case:'s4-03'}],src:'«الكابتن اخذ مبلغ أكثر warning اول وثاني مره» — الملف ما بيقولش إيه بعد التانية، فالعداد بينبّه بس'},
  {id:'fraud',name:'طلب مبلغ بطريقة احتيالية',kw:['scam','fraud','asked for extra','asked for more money','احتيال','احتياليه','طلب مبلغ','طلب فلوس'],
   steps:[{min:1,max:1,act:'الشكوى الأولى: رد العميل والاستفسار',case:'s4-01'},{min:2,act:'حظر (شكوتين أو أكثر)',case:'s11-02',ban:true}],src:'«طلب مبلغ اكثر بطريقة إحتيالية (شكوتين أو أكثر) - كابتن»'},
  {id:'contact',name:'تواصل بعد الرحلة',kw:['contacted me after','contact after','called me after','messaged me','after the trip','unwanted contact','تواصل بعد الرحله','كلمني بعد','اتصل بعد','رسايل','واتساب','سناب'],
   steps:[{min:1,max:1,act:'المرحلة الأولى: تنبيه بلا عقوبة',case:'s7-03',stage:0},{min:2,max:2,act:'المرحلة الثانية',case:'s7-03',stage:1},{min:3,max:3,act:'المرحلة الثالثة: آخر تنبيه',case:'s7-03',stage:2},{min:4,act:'الحظر بعد المرحلة الثالثة',case:'s7-03',stage:3,ban:true}],src:'مراحل الكيس s7-03 في المكتبة'},
];
export function countComplaints(text){
  const lines=String(text||'').split(/\n+/).map(norm).filter(Boolean);
  const res={};for(const c of COMPLAINTS)res[c.id]=0;
  for(const l of lines)for(const c of COMPLAINTS)if(c.kw.some(k=>l.includes(norm(k))))res[c.id]++;
  return res;
}
export function stepFor(c,n){if(!n)return null;return c.steps.find(s=>n>=s.min&&(s.max==null||n<=s.max))||null;}

// ---------- Body helpers for the editor ----------
const greetAr=s=>['حياك الله','مرحب','أهلا','اهلا'].some(p=>s.startsWith(p)), greetEn=s=>['Dear','Hello','Hi '].some(p=>s.startsWith(p));
export const arBody=t=>bodyOf(String(t||'').split('\n'),AR_TOP,AR_END,greetAr).join('\n');
export const enBody=t=>bodyOf(String(t||'').split('\n'),EN_TOP,EN_END,greetEn).join('\n').trim();
export function frameOpts(c,r,m){return {captain:r.kind==='captain',safety:isSafety(c,m||r.ready?.m||''),inbound:isInbound(r,m||r.ready?.m||'')};}
