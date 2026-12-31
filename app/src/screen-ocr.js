'use strict';
// Offline, window-image-only reader. No PowerShell, browser DOM, extension or network.
// The caller must already have permission to capture the window.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { analyzeUia } = require('./analyze');

function eligibleWindows(sources) {
  return (sources || []).filter(s => /^window:/.test(s.id || '') &&
    /\bbeehive\b|بيهايف|بيهيف/i.test(s.name || '') &&
    (/chrome|chromium|edge|brave/i.test(s.name||'') || /^beehive(?:\s*[-–—|:]\s*.+)?$/i.test(s.name||'')) &&
    !/beehivereply|مساعد الردود|ردود beehive/i.test(s.name || ''));
}
function chooseWindow(sources, selectedId="") {
  const eligible=eligibleWindows(sources);
  if(selectedId)return eligible.find(x=>x.id===selectedId)||null;
  return eligible.length === 1 ? eligible[0] : null;
}
function topWindow(sources){
  return eligibleWindows(sources).find(s=>!s.thumbnail||!s.thumbnail.isEmpty())||null;
}
/*
  منطقة التقاط المحادثة. النسب القديمة (.225–.82) كانت بتقطع رسايل العميل
  على شاشة أحمد: أول رسالة كانت بتبدأ قبل الحد الشمال. بنلتقط أوسع ونسيب
  الفلترة للمحتوى (filterToChat) بدل ما نقص النص من الأصل.
*/
function chatCapture(size, preset = 'standard') {
  const p = { standard: [.10, .10, .90, .92], wide: [.06, .10, .93, .93], compact: [.12, .10, .88, .92] }[preset] || [.10, .10, .90, .92];
  const x = Math.round(size.width * p[0]), y = Math.round(size.height * p[1]);
  return { x, y, width: Math.max(1, Math.round(size.width * p[2]) - x), height: Math.max(1, Math.round(size.height * p[3]) - y) };
}

function chatCrop(size, preset = 'standard') {
  // Beehive case layout: inbox on left, case details at right, composer below.
  // Presets cover collapsed and expanded inbox; no capture of other monitors.
  const p = {standard:[.225,.15,.82,.86],wide:[.12,.15,.84,.87],compact:[.28,.15,.77,.86]}[preset] || [.225,.15,.82,.86];
  const x=Math.round(size.width*p[0]), y=Math.round(size.height*p[1]);
  return {x,y,width:Math.max(1,Math.round(size.width*p[2])-x),height:Math.max(1,Math.round(size.height*p[3])-y)};
}
// Preserve metadata long enough to distinguish private notes from public replies.
const NOTE = /\binternal\s*note\b|ملاحظ[ةه]\s*داخلي[ةه]/i;
const FOOTER = /(?:\b(?:today|yesterday)\b|أمس|اليوم)\s*[,،]?\s*\d{1,2}[:.]\d{2}/i;
const PUBLIC_REPLY = /(?:·|\||[-–—])\s*(?:public reply|customer reply|رد عام|رد للعميل)\s*$/i;
function linesFromBlocks(blocks,size) {
  const all=[];
  for(const block of blocks || [])for(const para of block.paragraphs || [])for(const line of para.lines || []){
    const text=String(line.text||'').replace(/\s+/g,' ').trim(), b=line.bbox;
    if(!b || text.length<2 || Number(line.confidence)<25)continue;
    const w=b.x1-b.x0,h=b.y1-b.y0;
    const side=(b.x0+b.x1)/2 < (size?.width||1000)/2?'left':'right';
    const footer=FOOTER.test(text)&&(/(?:·|\||[-–—]|,)/.test(text)||/^(?:today|yesterday|أمس|اليوم)/i.test(text))||/^\d{1,2}:\d{2}(?:\s*[ap]m)?$/i.test(text);
    const note=(footer&&NOTE.test(text))||/^(?:internal\s*note|ملاحظ[ةه]\s*داخلي[ةه])$/i.test(text);
    const chrome=/^(?:reply|internal note|type your message|select issues|yesterday|today|رد|ملاحظة داخلية)\s*$/i.test(text);
    all.push({n:text,t:'ControlType.Text',l:b.x0,tp:b.y0,w,h,side,note,footer,chrome,publicReply:PUBLIC_REPLY.test(text)});
  }
  all.sort((a,b)=>a.tp-b.tp||a.l-b.l);
  for(const marker of all.filter(r=>r.note||r.footer)){
    // Footer sits under its own bubble; never attach it across the chat.
    const upstream=all.filter(r=>!r.note&&!r.footer&&!r.chrome&&r.side===marker.side&&
      r.tp+r.h<=marker.tp+4&&marker.tp-r.tp-r.h<=Math.max(45,marker.h*3));
    if(!upstream.length)continue;
    const closest=upstream.at(-1);
    const group=[closest];
    for(let i=upstream.length-2;i>=0;i--){
      const r=upstream[i], next=group[0];
      const gap=next.tp-r.tp-r.h;
      if(gap<0||gap>Math.max(8,r.h*.55)||Math.abs(r.l-next.l)>Math.max(16,r.h))break;
      group.unshift(r);
    }
    for(const row of group){
      if(marker.note)row.internalNote=true;
      else if(marker.publicReply)row.confirmedPublic=true;
      else row.footerSeen=true;
    }
  }
  const kept=all.filter(r=>!r.note&&!r.footer&&!r.chrome&&!r.aiCard);
  // صندوق ملخص Beehive (AI Copilot) مش رد من حد: بنشيل سطوره.
  for(const marker of all.filter(r=>/ai\s*copilot|only visible to you/i.test(r.n))){
    let top=marker;
    for(const r of all.filter(x=>x.side===marker.side&&x.tp<marker.tp).reverse()){
      if(top.tp-r.tp-r.h>Math.max(60,marker.h*4))break;
      r.aiCard=true; top=r;
    }
    marker.aiCard=true;
  }
  // «Mark Larch · Today, 14:50» تحت الفقاعة: اسم صاحب الرسالة، ظاهر حتى لو لوحة الحالة متغطية.
  kept.footerNames={};
  for(const r of all){
    if(!r.footer)continue;
    const m=r.n.match(/^(.{2,40}?)\s*(?:[·•|]|\s[-–—.]|,)?\s*(?:today|yesterday|أمس|اليوم)\b/i);
    const name=m&&m[1].replace(/^[A-Z]{1,3}\s+(?=\S{3,})/,'').replace(/[\s·•|,.\-–—]+$/,'').trim();
    if(name&&looksLikePersonName(name)&&!/copilot|bolt|bot|alfred|فريق/i.test(name))kept.footerNames[r.side]=name;
  }
  return kept;
}
/*
  عمود المحادثة بيتكشف من الصورة نفسها، مش بنسب ثابتة.
  السبب: على شاشة أحمد النسب الثابتة كانت بتقع على شريط الحالات الجانبي،
  فالسطور تطلع شذرات («مش»، «بس»، «التاريخ»). الرسائل بتتميز إنها سطور
  عريضة أو طويلة، وبتقع في عمودين (العميل والفريق). بنجمع السطور دي،
  بنلاقي مركزين لبداياتها، وبنشيل أي سطر بعيد عنهم.
*/
function chatColumns(lines,size){
  const content=(lines||[]).filter(l=>{
    const w=Number(l.w)||0, t=String(l.text||'');
    return w>=size.width*0.12 || t.length>=18;
  });
  if(content.length<3) return null;
  const xs=content.map(l=>Number(l.l)||0).sort((a,b)=>a-b);
  // مركزين: أول نص الشريط، وبعده التاني — بندوّر على أكبر فراغ بين بدايات السطور
  let cut=-1,bestGap=0;
  for(let i=1;i<xs.length;i++){
    const gap=xs[i]-xs[i-1];
    if(gap>bestGap){bestGap=gap;cut=i;}
  }
  if(cut<0||bestGap<size.width*0.06) return null;
  const mid=(xs[cut-1]+xs[cut])/2;
  const near=(v)=>Math.abs(v-mid)<=size.width*0.35;
  return {min:Math.min(...xs),max:Math.max(...xs),mid,tolerance:size.width*0.06};
}

// لوحة الذكاء الاصطناعي بتاعة بيهايف: سطور نقط/علامات وملخص إنجليزي — مش كلام العميل ولا رد فريقنا.
const AI_CARD=/^\s*[+✓•·-]\s|^Reports\b.*\b(concern|issue|problem)|Guide me\s*$|^AI Copilot/i;
function filterToChat(lines,size){
  const list=(lines||[]).filter(l=>String(l.text||'').trim().length>=3 && !AI_CARD.test(String(l.text||'').trim()));
  if(list.length<3) return lines;
  // عمود المحادثة: أول سطر عريض حقيقي. أي حاجة على شماله (شريط الحالات) بتتشال.
  const content=list.filter(l=>Number(l.w)>=size.width*0.12);
  const leftMost=content.length?Math.min(...content.map(l=>Number(l.l)||0)):0;
  const keep=list.filter(l=>{
    const l0=Number(l.l)||0;
    if(content.length && l0<leftMost-size.width*0.02) return false;
    if(l0>size.width*0.80) return false;   // يمين الصورة: لوحة الحالة/الملخص
    return true;
  });
  return keep.length>=3?keep:list;
}

function analyzeBlocks(blocks,size) {
  const rows=linesFromBlocks(blocks,size);
  const out=analyzeUia({ok:true,nodes:[{n:'document',t:'ControlType.Document',l:0,tp:0,w:size.width,h:size.height},...rows]}, {ocr:true,chatCrop:true});
  out.screenOnly=true;
  out.footerNames=rows.footerNames;
  // Bounding boxes may have been merged; carry only positive evidence.
  for(const b of out.lines){
    const overlaps=rows.filter(r=>r.tp<b.tp+b.h+1&&r.tp+r.h>b.tp-1&&r.l<b.l+b.w&&r.l+r.w>b.l);
    if(overlaps.some(r=>r.internalNote))b.internalNote=true;
    else if(overlaps.length&&overlaps.every(r=>r.confirmedPublic))b.confirmedPublic=true;
    b.screenOnly=true;
  }
  // نقص الشريط الجانبي ولوحة الذكاء الاصطناعي: كلام المحادثة بس
  const kept=filterToChat(out.lines,size).filter(l=>!(issueFromHeader(l.text)&&String(l.text).length<90&&l.tp<size.height*0.12));
  if(kept.length!==out.lines.length){
    out.lines=kept;
    out.chatFiltered=true;
  }
  return out;
}
function headerCrop(size,preset='standard'){
  const chat=chatCrop(size,preset);
  return {x:chat.x,y:0,width:chat.width,height:Math.max(1,chat.y)};
}
// Separate case-details crop: never use chat lines to infer a name.
// بيغطي لوحة الحالة على اليمين من فوق (الأوليات والاسم والدور) لحد ORDER DETAILS (اللغة).
function identityCrop(size,preset='standard'){
  const chat=chatCrop(size,preset);
  const x=Math.min(Math.round(size.width*.795), chat.x+chat.width);
  const top=Math.round(size.height*.02);
  return {x,y:top,width:Math.max(1,size.width-x),height:Math.max(1,Math.round(size.height*.70)-top)};
}
const ROLE_ROWS = [
  { re: /^(rider|customer|client|راكب|عميل|العميل)$/i, role: 'customer' },
  { re: /^(driver|captain|سائق|كابتن|السائق|الكابتن)$/i, role: 'driver' }
];
const PANEL_LABELS = /^(contact details|order details|persona|rider|driver|captain|customer|email|phone|id|brand|source|reputation|business user|order id|order system|city|country|language|safety level|tier|work profile order|recent support cases|compensation guide|result|open|closed|pending|yes|no)$/i;

function roleOf(value){
  const t=String(value||'').trim();
  for(const r of ROLE_ROWS) if(r.re.test(t)) return r.role;
  return '';
}

// كلام مش اسم: جملة، طلب مساعدة، أو تحية. الاسم ١–٤ كلمات ومفيهوش فعل.
const NOT_A_NAME = /(ما\s*زلت|مازلت|لا\s*زلت|أحتاج|احتاج|تحتاج|مساعد|شكرا|شكرًا|مرحبا|مرحبًا|السلام|عندي|عندى|أريد|اريد|لو\s*سمحت|من\s*فضلك|الرحلة|الطلب|\b(?:need|help|please|thanks|hello|hi|dear|support|issue|problem)\b)/iu;

function looksLikePersonName(value){
  const t=String(value||'').replace(/\s+/g,' ').trim();
  if(t.length<2||t.length>40) return false;
  if(t.split(' ').length>4) return false;
  if(NOT_A_NAME.test(t)) return false;
  if(/(^|\s)(name|rider|driver|captain|customer|persona|status|language|city|country|brand|source|email|phone|id|order|tier|safety|details|contact)(\s|$)/i.test(t)) return false;
  if(/[@\d]/.test(t)) return false;
  if(/https?:|www\./i.test(t)) return false;
  if(PANEL_LABELS.test(t)) return false;
  if(/^[A-Z]{1,3}$/.test(t)) return false;
  if(/^[^:：]{2,28}[:：]\s*\S/.test(t)) return false;
  if((t.match(/[\p{L}]/gu)||[]).length<2) return false;
  return /[\u0600-\u06FFA-Za-z]/.test(t);
}

// «اللافتة: القيمة» في سطر، أو اللافتة في سطر والقيمة اللي تحتها
function panelValue(rows,label){
  for(let i=0;i<rows.length;i++){
    const m=rows[i].match(label);
    if(!m) continue;
    const inline=String(m[1]||'').trim();
    if(inline) return inline;
    if(rows[i+1]) return rows[i+1].trim();
  }
  return '';
}

/*
  صفحة الحالة في بيهايف: الاسم فوق في اللوحة اليمين، وتحته سطر الدور (Rider/Driver)،
  و«Persona» فيه الدور كمان، و«Language» في ORDER DETAILS هي لغة العميل.
  مفيش أي تخمين: اللي مش ظاهر بيرجع فاضي.
*/
/*
  اسم من بلوك الهيدر نفسه (فوق «CONTACT DETAILS»): الأوليات مش اسم،
  واللغة بتحدد نختار السطر العربي ولا اللاتيني. لو السطر فيه الاتنين، بناخد الجزء المطلوب بس.
*/
function scriptPart(value, wantArabic){
  const t=String(value||'').replace(/\s+/g,' ').trim();
  const hasAr=/[\u0600-\u06FF]/.test(t), hasLa=/[A-Za-z]/.test(t);
  if(!hasAr||!hasLa) return t;
  const words=t.split(' ');
  const ar=words.filter(w=>/[\u0600-\u06FF]/.test(w)).join(' ');
  const la=words.filter(w=>/[A-Za-z]/.test(w)).join(' ');
  return wantArabic?ar:la;
}

function headerName(rows,language){
  const block=headerBlock(rows);
  // الاسم لازم يكون كلمة حقيقية: ٣ حروف عربية على الأقل، أو حرفين لاتينيين.
  // «با» (أوليات الأفاتار) مش اسم، زي «ل» مش اسم.
  const isName=r=>{
    if(!looksLikePersonName(r)) return false;
    const arabic=(String(r).match(/[\u0600-\u06FF]/g)||[]).length;
    const latin=(String(r).match(/[A-Za-z]/g)||[]).length;
    return arabic>=3||latin>=2;
  };
  const names=block.filter(isName);
  if(!names.length) return '';
  // السطر الملاصق لسطر الدور هو أقوى دليل على الاسم؛ بعده الأطول.
  const roleIdx=block.findIndex(r=>roleOf(r));
  const adjacent=roleIdx>0&&isName(block[roleIdx-1])?block[roleIdx-1]:'';
  const arabic=names.filter(r=>/[\u0600-\u06FF]/.test(r));
  const latin=names.filter(r=>/[A-Za-z]/.test(r));
  const wantArabic=/arabic|عربي|عربية/i.test(String(language||''));
  const wantEnglish=/english|إنجليز|انجليز/i.test(String(language||''));
  let pool=names;
  if(wantArabic) pool=arabic.length?arabic:(latin.length?latin:names);
  else if(wantEnglish) pool=latin.length?latin:(arabic.length?arabic:names);
  else pool=arabic.length?arabic:(latin.length?latin:names);
  const pick=(adjacent&&pool.includes(adjacent))?adjacent:pool.slice().sort((a,b)=>b.length-a.length)[0];
  if(!pick) return '';
  const part=scriptPart(pick,wantArabic||(!wantEnglish&&!!arabic.length));
  return isName(part)?part:'';
}

// بلوك الهيدر: كل اللي فوق أول لافتة في اللوحة (CONTACT DETAILS/ORDER DETAILS/…)
function headerBlock(rows){
  let stop=rows.findIndex(r=>/^(contact details|order details|persona|language|email|phone|id|brand|source|reputation|business user|order id|order system|city|country|safety level|tier|work profile order|app version|recent support cases)$/i.test(r));
  if(stop<0) stop=Math.min(rows.length,8);
  return rows.slice(0,stop);
}

/*
  «Language» في ORDER DETAILS: القيمة ممكن تيجي قبل اللافتة أو بعدها في ترتيب القراءة
  (الواجهة عربي). ومفيش أي تخمين: لازم تكون كلمة لغة معروفة، وإلا فاضية.
  كان بياخد السطر اللي بعد اللافتة على طول، فطلع «High» (مستوى السلامة) بدل «Arabic».
*/
// اللغة ممكن تكون «Arabic» أو «English, American» — أول كلمة لازم تكون لغة معروفة
const LANGUAGE_HEAD=/^(?:arabic|english|french|fran[cç]ais|urdu|hindi|spanish|turkish|russian|عربي|عربية|انجليزي|إنجليزي|انجليزيه|إنجليزية)(?:$|[\s,،/–-])/i;
function languageValue(v){
  const t=String(v||'').trim().replace(/\s+/g,' ');
  return LANGUAGE_HEAD.test(t)?t:'';
}
function languageFrom(rows){
  for(let i=0;i<rows.length;i++){
    const m=rows[i].match(/^language\s*[:：]?\s*(.*)$/i);
    if(!m) continue;
    const inline=languageValue(m[1]);
    if(inline) return inline;
    for(const j of [i+1,i-1,i+2,i-2]){
      const v=languageValue(rows[j]);
      if(v) return v;
    }
  }
  return '';
}

function identityFromText(text){
  const rows=String(text||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const persona=panelValue(rows,/^persona\s*[:：]?\s*(.*)$/i);
  const language=languageFrom(rows);
  let role=roleOf(persona);
  // الاسم من بلوك الهيدر الأول (بيشتغل حتى لو سطر الدور اتقرا غلط)
  let name=headerName(rows,language);
  // الدور بيتحدد لوحده من بلوك الهيدر، مش شرط الاسم يطلع منه
  if(!role){
    const block=headerBlock(rows);
    const row=block.find(r=>roleOf(r));
    if(row) role=roleOf(row);
  }
  // وبعدها: السطر اللي قبل سطر الدور
  for(let i=1;!name&&i<Math.min(rows.length,9);i++){
    const rowRole=roleOf(rows[i]);
    if(!rowRole) continue;
    const candidate=rows[i-1];
    if(looksLikePersonName(candidate)){ name=candidate; if(!role) role=rowRole; break; }
  }
  // لو الاسم والدور طلعوا في سطر واحد
  if(!name){
    for(const row of rows.slice(0,9)){
      const m=row.match(/^(.+?)\s+(rider|driver|captain|customer)$/i);
      if(m && looksLikePersonName(m[1])){ name=m[1].trim(); if(!role) role=roleOf(m[2]); break; }
    }
  }
  // احتياطي: لافتة صريحة قديمة
  if(!name){
    const label=/^(rider name|driver name|captain name|customer name|اسم الراكب|اسم العميل|اسم السائق|اسم الكابتن)\s*[:：]?\s*(.*)$/i;
    for(let i=0;i<rows.length;i++){
      const m=rows[i].match(label); if(!m) continue;
      const value=(m[2]||rows[i+1]||'').trim();
      if(!looksLikePersonName(value)) continue;
      name=value;
      if(!role) role=/driver|captain|السائق|الكابتن/i.test(m[1])?'driver':'customer';
      break;
    }
  }
  // سطر Persona الظاهر دليل كافي إن ده بانل حالة، حتى لو الاسم ماتقراش.
  // لكن سطر دور لوحده مش هوية: مفيش اسم ومفيش لغة ومفيش Persona = مفيش حاجة.
  if(!name && !language && !persona) return null;
  name=String(name||'').replace(/^[A-Z]{1,3}\s+(?=\S{3,})/,'');
  return {name, role, audience:role, language};
}
function issueFromHeader(text){
  const normalized=String(text||'').replace(/[’‘]/g,"'").replace(/\s+/g,' ');
  const rules=[
    [/my driver didn\s*'?\s*t finish the trip on time/i,"My driver didn't finish the trip on time",'الكابتن لم ينهي الرحلة'],
    [/my driver took a poor route/i,'My driver took a poor route','سائقي اتخذ مسار طريق مختلف'],
    [/rider didn\s*'?\s*t pay for their trip/i,"Rider didn't pay for their trip",'العميل لم يدفع قيمة الرحلة'],
    [/i lost a personal item/i,'I lost a personal item','غرض مفقود'],
    [/wrongly charged (?:a )?cancell?ation fee/i,'I was wrongly charged a cancellation fee','لقد تم تحصيل رسوم الإلغاء مني بشكل خاطئ']
  ];
  const matches=rules.filter(([re])=>re.test(normalized));return matches.length===1?{label:matches[0][1],query:matches[0][2]}:null;
}
let workerPromise=null;
let last=null;
let lastHeader=null;
let lastIdentity=null;
/*
  مسارات المحرك: tesseract.js بيرفع worker من ملف، والـworker ده مش بيتقري
  من جوه app.asar. فبنديله مسارات صريحة على app.asar.unpacked، وبنرجّع
  الخطأ الحقيقي بالمسار اللي ناقص بدل «تعذّر التشغيل».
*/
function engineRoots() {
  const roots = [];
  if (process.resourcesPath) {
    roots.push({
      modules: path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules'),
      tess: path.join(process.resourcesPath, 'tessdata')
    });
  }
  // مسار السورس للتطوير بس. في النسخة المثبتة مفيش fallback:
  // لو ملفات الحزمة ناقصة، لازم نفشل ونقول السبب — مش ندور على حاجة تانية.
  if (!process.resourcesPath) {
    roots.push({
      modules: path.join(__dirname, '..', 'node_modules'),
      tess: path.join(__dirname, '..', 'tessdata')
    });
  }
  return roots;
}

function enginePaths() {
  const tried = [];
  for (const root of engineRoots()) {
    const workerPath = path.join(root.modules, 'tesseract.js', 'src', 'worker-script', 'node', 'index.js');
    const corePath = path.join(root.modules, 'tesseract.js-core');
    const langPath = root.tess;
    const missing = [];
    if (!fs.existsSync(workerPath)) missing.push(workerPath);
    if (!fs.existsSync(corePath)) missing.push(corePath);
    for (const lang of ['ara', 'eng']) {
      const file = path.join(langPath, lang + '.traineddata.gz');
      if (!fs.existsSync(file)) missing.push(file);
    }
    if (!missing.length) return { ok: true, workerPath, corePath, langPath, tried };
    tried.push(missing.join(' · '));
  }
  return { ok: false, tried };
}

async function createLocalWorker(){
  const paths = enginePaths();
  if (!paths.ok) {
    throw Error('محرك القراءة المحلي مش مكتمل في التثبيت. الملفات الناقصة: ' + paths.tried.join(' | '));
  }
  const {createWorker,PSM}=require('tesseract.js');
  let w;
  try {
    w = await createWorker(['ara','eng'],1,{
      langPath: paths.langPath,
      workerPath: paths.workerPath,
      corePath: paths.corePath,
      cacheMethod: 'none',
      gzip: true
    });
  } catch (err) {
    throw Error('محرك القراءة فشل في القيام: ' + String((err && err.message) || err) +
      ' (worker: ' + paths.workerPath + ')');
  }
  await w.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT, preserve_interword_spaces:'1'});
  return w;
}

async function readWindow(desktopCapturer, preset, selectedId="") {
  const sources=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:2560,height:1440},fetchWindowIcons:false});
  const eligible=eligibleWindows(sources);
  const choices=eligible.map(s=>({id:s.id,title:String(s.name||'Beehive').slice(0,100)}));
  // أكتر من نافذة ومفيش اختيار: ناخد اللي فوق (ترتيب النوافذ من الأمام للخلف) وليها صورة.
  const selected=chooseWindow(sources,selectedId) || (selectedId?null:topWindow(sources));
  if(!selected)return {ok:false,choices,error:selectedId?'النافذة المختارة لم تعد متاحة. اختر نافذة أخرى أو الاختيار التلقائي.':'افتح تبويب Beehive واجعله ظاهرًا في المتصفح ثم أعد القراءة.'};
  if(!selected.thumbnail || selected.thumbnail.isEmpty())return {ok:false,error:'صورة النافذة غير متاحة. تأكد إن المتصفح ظاهر ومش مصغّر.'};
  const windowSize=selected.thumbnail.getSize();
  const crop=selected.thumbnail.crop(chatCapture(windowSize,preset));
  const header=selected.thumbnail.crop(headerCrop(windowSize,preset));
  const size=crop.getSize();
  if(size.width<200 || size.height<200)return {ok:false,error:'كبّر نافذة المتصفح عشان النص يبقى واضح.'};
  const png=crop.toPNG();
  const headerPng=header.toPNG();
  const identityPng=selected.thumbnail.crop(identityCrop(windowSize,preset)).toPNG();
  const identityHash=crypto.createHash("sha256").update(identityPng).digest("hex");
  const headerHash=crypto.createHash('sha256').update(headerPng).digest('hex');
  const hash=crypto.createHash('sha256').update(png).update(headerHash).update(identityHash).digest('hex');
  if(last && last.id===selected.id && last.hash===hash)return last.result;
  if(!workerPromise)workerPromise=createLocalWorker().catch(e=>{workerPromise=null;throw e});
  const worker=await workerPromise;
  const {data}=await worker.recognize(png,{}, {blocks:true,text:true});
  if(!lastHeader||lastHeader.hash!==headerHash){
    const top=await worker.recognize(headerPng,{}, {text:true});
    lastHeader={hash:headerHash,issue:issueFromHeader(top.data.text)};
  }
  if(!lastIdentity||lastIdentity.hash!==identityHash){
    const meta=await worker.recognize(identityPng,{}, {text:true});
    lastIdentity={hash:identityHash,identity:identityFromText(meta.data.text)};
  }
  // Verify the same eligible window is still present; never reuse an old tab's result.
  const current=eligibleWindows(await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:0,height:0},fetchWindowIcons:false})).find(s=>s.id===selected.id);
  if(!current || current.id!==selected.id || current.name!==selected.name)return {ok:false,error:'نافذة Beehive اتغيّرت أثناء القراءة.'};
  const analysis=analyzeBlocks(data.blocks,size);
  analysis.issue=lastHeader?.issue||issueFromHeader((data.blocks||[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>(p.lines||[]).filter(l=>l.bbox&&l.bbox.y0<size.height*0.12).map(l=>l.text))).join(' '))||null;
  analysis.identity=lastIdentity?.identity||null;
  const result={ok:analysis.ok,choices,analysis,window:{hwnd:selected.id,title:selected.name,width:size.width,height:size.height},hash,lang:'ar+en',error:analysis.ok?'':'مفيش نص واضح في منطقة المحادثة. جرّب تغيير منطقة القراءة أو البحث اليدوي.'};
  last={id:selected.id,hash,result};
  return result;
}
async function closeReader(){last=null;lastHeader=null;lastIdentity=null;const active=workerPromise;workerPromise=null;if(active){try{await (await active).terminate()}catch{}}}

/* عدّاد الشكاوى: قراءة نافذة كاملة (شاشة تقييمات الكابتن) بدل منطقة الشات بس. */
async function listWindows(desktopCapturer){
  const sources=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:0,height:0},fetchWindowIcons:false});
  return sources.filter(s=>s.name&&!/BeehiveReply|ردود Beehive/.test(s.name)).map(s=>({id:s.id,title:String(s.name).slice(0,100)}));
}
async function readWholeWindow(desktopCapturer,id){
  const sources=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:2560,height:1440},fetchWindowIcons:false});
  const src=sources.find(s=>s.id===id);
  if(!src)return {ok:false,error:'النافذة مش موجودة. اختارها تاني.'};
  if(!src.thumbnail||src.thumbnail.isEmpty())return {ok:false,error:'صورة النافذة غير متاحة. تأكد إنها ظاهرة ومش مصغّرة.'};
  if(!workerPromise)workerPromise=createLocalWorker().catch(e=>{workerPromise=null;throw e});
  const worker=await workerPromise;
  const {data}=await worker.recognize(src.thumbnail.toPNG(),{}, {text:true});
  return {ok:true,title:src.name,text:String(data.text||'')};
}
module.exports={listWindows,readWholeWindow,chooseWindow,topWindow,eligibleWindows,chatCrop,chatCapture,filterToChat,linesFromBlocks,analyzeBlocks,headerCrop,identityCrop,identityFromText,looksLikePersonName,roleOf,issueFromHeader,readWindow,closeReader,createLocalWorker,enginePaths};


