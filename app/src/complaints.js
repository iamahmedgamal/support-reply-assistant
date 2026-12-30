'use strict';
/*
  عدّاد شكاوى الكابتن: بيعدّ كل نوع شكوى من نص شاشة التقييمات، ويقول الخطوة اللي بتنطبق.
  الحدود منسوخة حرفيًا من عناوين ملف «ردود السلامة» ومن المكتبة — مفيش حد مخترع.
  نفس القواعد اللي في الداشبورد: dashboard-worker/v2/ui/rules.js (لازم يفضلوا متطابقين).
*/
function norm(s){return String(s||'').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();}
const COMPLAINTS=[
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
function countComplaints(text){
  const lines=String(text||'').split(/\n+/).map(norm).filter(Boolean);
  const res={};for(const c of COMPLAINTS)res[c.id]=0;
  for(const l of lines)for(const c of COMPLAINTS)if(c.kw.some(k=>l.includes(norm(k))))res[c.id]++;
  return res;
}
function stepFor(c,n){if(!n)return null;return c.steps.find(s=>n>=s.min&&(s.max==null||n<=s.max))||null;}

module.exports = { norm, COMPLAINTS, countComplaints, stepFor };
