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
  return all.filter(r=>!r.note&&!r.footer&&!r.chrome);
}
function analyzeBlocks(blocks,size) {
  const rows=linesFromBlocks(blocks,size);
  const out=analyzeUia({ok:true,nodes:[{n:'document',t:'ControlType.Document',l:0,tp:0,w:size.width,h:size.height},...rows]}, {ocr:true,chatCrop:true});
  out.screenOnly=true;
  // Bounding boxes may have been merged; carry only positive evidence.
  for(const b of out.lines){
    const overlaps=rows.filter(r=>r.tp<b.tp+b.h+1&&r.tp+r.h>b.tp-1&&r.l<b.l+b.w&&r.l+r.w>b.l);
    if(overlaps.some(r=>r.internalNote))b.internalNote=true;
    else if(overlaps.length&&overlaps.every(r=>r.confirmedPublic))b.confirmedPublic=true;
    b.screenOnly=true;
  }
  return out;
}
function headerCrop(size,preset='standard'){
  const chat=chatCrop(size,preset);
  return {x:chat.x,y:0,width:chat.width,height:Math.max(1,chat.y)};
}
function issueFromHeader(text){
  // Explicitly recognized issue chip, not a guessed action or policy.
  const normalized=String(text||'').replace(/[’‘]/g,"'").replace(/\s+/g,' ');
  if(/my driver didn\s*['’]?\s*t finish the trip on time/i.test(normalized)){
    return {label:"My driver didn't finish the trip on time",query:'الكابتن لم ينهي الرحلة'};
  }
  return null;
}
let workerPromise=null;
let last=null;
let lastHeader=null;
async function createLocalWorker(){
  const langPath=process.resourcesPath && fs.existsSync(path.join(process.resourcesPath,'tessdata','ara.traineddata.gz'))
    ? path.join(process.resourcesPath,'tessdata') : path.join(__dirname,'..','tessdata');
  for(const lang of ['ara','eng'])if(!fs.existsSync(path.join(langPath,lang+'.traineddata.gz')))throw Error('ملفات القراءة المحلية غير مكتملة. أعد تثبيت البرنامج.');
  const {createWorker,PSM}=require('tesseract.js');
  const w=await createWorker(['ara','eng'],1,{langPath,cacheMethod:'none',gzip:true});
  await w.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT, preserve_interword_spaces:'1'});
  return w;
}
async function readWindow(desktopCapturer, preset, selectedId="") {
  const sources=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:2560,height:1440},fetchWindowIcons:false});
  const eligible=eligibleWindows(sources);
  const choices=eligible.map(s=>({id:s.id,title:String(s.name||'Beehive').slice(0,100)}));
  const selected=chooseWindow(sources,selectedId);
  if(!selected)return {ok:false,choices,error:eligible.length>1?'هناك أكثر من نافذة Beehive. اختر واحدة من إعدادات مصدر القراءة.':selectedId?'النافذة المختارة لم تعد متاحة. اختر نافذة أخرى أو الاختيار التلقائي.':'افتح تبويب Beehive واجعله ظاهرًا في المتصفح ثم أعد القراءة.'};
  if(!selected.thumbnail || selected.thumbnail.isEmpty())return {ok:false,error:'صورة النافذة غير متاحة. تأكد إن المتصفح ظاهر ومش مصغّر.'};
  const windowSize=selected.thumbnail.getSize();
  const crop=selected.thumbnail.crop(chatCrop(windowSize,preset));
  const header=selected.thumbnail.crop(headerCrop(windowSize,preset));
  const size=crop.getSize();
  if(size.width<200 || size.height<200)return {ok:false,error:'كبّر نافذة المتصفح عشان النص يبقى واضح.'};
  const png=crop.toPNG();
  const headerPng=header.toPNG();
  const headerHash=crypto.createHash('sha256').update(headerPng).digest('hex');
  const hash=crypto.createHash('sha256').update(png).update(headerHash).digest('hex');
  if(last && last.id===selected.id && last.hash===hash)return last.result;
  if(!workerPromise)workerPromise=createLocalWorker().catch(e=>{workerPromise=null;throw e});
  const worker=await workerPromise;
  const {data}=await worker.recognize(png,{}, {blocks:true,text:true});
  if(!lastHeader||lastHeader.hash!==headerHash){
    const top=await worker.recognize(headerPng,{}, {text:true});
    lastHeader={hash:headerHash,issue:issueFromHeader(top.data.text)};
  }
  // Verify the same eligible window is still present; never reuse an old tab's result.
  const current=chooseWindow(await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:0,height:0},fetchWindowIcons:false}),selectedId);
  if(!current || current.id!==selected.id || current.name!==selected.name)return {ok:false,error:'نافذة Beehive اتغيّرت أثناء القراءة.'};
  const analysis=analyzeBlocks(data.blocks,size);
  analysis.issue=lastHeader?.issue||null;
  const result={ok:analysis.ok,choices,analysis,window:{hwnd:selected.id,title:selected.name,width:size.width,height:size.height},hash,lang:'ar+en',error:analysis.ok?'':'مفيش نص واضح في منطقة المحادثة. جرّب تغيير منطقة القراءة أو البحث اليدوي.'};
  last={id:selected.id,hash,result};
  return result;
}
async function closeReader(){last=null;lastHeader=null;const active=workerPromise;workerPromise=null;if(active){try{await (await active).terminate()}catch{}}}
module.exports={chooseWindow,eligibleWindows,chatCrop,linesFromBlocks,analyzeBlocks,headerCrop,issueFromHeader,readWindow,closeReader,createLocalWorker};


