function applyP4(L,D){
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const NA='(?<![\\u0621-\\u064A])',NZ='(?![\\u0621-\\u064A])';
const WRX=new RegExp(NA+'('+Object.keys(D.W).sort((a,b)=>b.length-a.length).map(esc).join('|')+')'+NZ,'g');
const ANRX=new RegExp(NA+'('+D.AN.join('|')+') ان'+NZ,'g');
const END=/[.؟!:،)»"”…\-–*🏆🏅]\s*$|\}\}$/u;
const rstrip=s=>s.replace(/\s+$/u,'');
function endp(t){const ls=t.split('\n');return ls.map((l,k)=>{let s=rstrip(l);
 if(k>0&&k<ls.length-2&&[...s].length>25&&!END.test(s)&&!/^\s*([0-9٠-٩]+[.)-]|[•●▪◦\-*–])/u.test(s)&&!['معك أحمد','شكرًا لتواصلك','تشرفنا','فريق بولت'].some(p=>s.startsWith(p)))s+='.';return s;}).join('\n');}
const rep=(t,o,n)=>t.split(o).join(n);
function ed(id,t){t=t.replace(WRX,m=>D.W[m]);t=t.replace(ANRX,(m,a)=>a+' أن');t=t.replace(new RegExp('([\\u0621-\\u064A])اً'+NZ,'g'),'$1ًا');
 for(const [i,o,n] of D.P) if(i==='*'||i===id) t=rep(t,o,n);
 t=endp(t); for(const [i,o,n] of D.E) if(i==='*'||i===id) t=rep(t,o,n);
 return t.replace(/(?<!\.)\.\.(?!\.)/g,'.');}
const SUBJ=new Set(D.SUBJ),A=/^[\u0621-\u064A\u064B-\u0652]/;
function fem(text,skip){const toks=text.split(/(\s+|[^\u0621-\u064A\u064B-\u0652\p{L}\p{N}_{}]+)/u);const out=[];let prev='';
 for(const t of toks){ if(!t||!A.test(t)){out.push(t??'');continue;}
  const m=t.match(/^([وف])(.+)$/u);const cand=[[t,'']].concat(m?[[m[2],m[1]]]:[]);let done=false;
  for(const [w,pre] of cand){ if(skip.has(w)||skip.has(t))break;
   if(D.V[w]){const [s,i]=D.V[w];out.push(pre+(SUBJ.has(prev)?s:i));done=true;break;}
   if(D.IMP[w]){out.push(pre+D.IMP[w]);done=true;break;}
   if(D.ADJ[w]){out.push(pre+D.ADJ[w]);done=true;break;} }
  if(!done)out.push(t); prev=t;}
 return out.join('');}
const REGEN=new Set(D.REGEN),OUT=new Set(D.OUT);
for(const c of L.cases)for(const r of c.replies){const rd=r.ready;const m0=rd.m,f0=rd.f;const m1=ed(r.id,m0);
 const same=m0.split('\n').slice(1).join('\n')===f0.split('\n').slice(1).join('\n')||REGEN.has(r.id);
 const base=same?f0.split('\n').slice(0,1).concat(m1.split('\n').slice(1)):ed(r.id,f0).split('\n');
 const skip=new Set([...D.GSKIP,...(D.SKIP[r.id]||[])]);
 rd.m=m1; rd.f=base.slice(0,1).concat(base.slice(1).map(x=>fem(x,skip))).join('\n');}
for(const c of L.cases)for(const r of c.replies){const rd=r.ready;
 if(r.id==='s3-03-captain-1'||r.id==='s3-03-captain-2'){for(const k of['m','f'])rd[k]=rd[k].replace(/الرسالة (الأولى|الثانية) \([^)]*\):\n/g,'');r.fields=r.fields.filter(x=>x!=='مدة الحظر');}
 if(r.id==='s3-03-captain-2'){r.direction='outbound';for(const k of['m','f'])rd[k]=rep(rd[k],'شكرًا لتواصلك معنا.\n','');for(const k of['en','en_f'])rd[k]=rep(rd[k],'Thank you for contacting us.\n','');}
 if(r.id==='s4-05-captain')for(const k of['m','f'])rd[k]=rep(rd[k],'للسلامة.\nشكرًا لإبلاغنا بهذا الأمر. نرجو','للسلامة.\nشكرًا لتواصلك معنا.\nنقدّر إبلاغك لنا بهذا الأمر، ونرجو');}
for(const c of L.cases)for(const r of c.replies){const rd=r.ready;
 for(const [i,o,n] of D.ENE) if(i===r.id){rd.en=rep(rd.en,o,n);rd.en_f=rep(rd.en_f,o,n);}
 if(OUT.has(r.id)){for(const k of['m','f'])rd[k]=rep(rd[k],'شكرًا لتواصلك معنا.\n','');for(const k of['en','en_f'])rd[k]=rd[k].replace(/Thank you for (contacting|reaching out to) us\.\n/g,'');r.direction='outbound';}}
return L;}
