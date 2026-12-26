/* Support templates — case-first.
   The client name lives in this page only: it is never sent, stored or logged.
   Server-side data is limited to his edits, settings and his own templates. */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const LOST_IDS = new Set(['lost-general','p65','p710','lost-found','p645','p642','p640','lost-notfound','p644','p435','p164','p302']);
const LOST_LABELS = {
  'lost-general-rider':'استقبال البلاغ', 'p65-rider':'استقبال البلاغ — رد الويكي', 'lost-general-captain':'استفسار الكابتن والبحث',
  'p710-captain':'استفسار الكابتن والبحث — رد الويكي', 'p65-captain':'رد استقبال البلاغ — راجع الطرف الأصلي', 'lost-found-rider':'تم العثور على الغرض — إبلاغ العميل',
  'lost-found-captain':'موافقة الكابتن على مشاركة الرقم', 'p645-captain':'موافقة الكابتن بعد العثور', 'p640-captain':'موافقة الكابتن على مشاركة الرقم',
  'p642-captain':'موافقة العميل على مشاركة الرقم — راجع الطرف الأصلي',
  'lost-notfound-rider':'لم يتم العثور — إبلاغ العميل', 'lost-notfound-captain':'شكر الكابتن بعد البحث', 'p644-captain':'لم يتم العثور — شكر الكابتن',
  'p435-captain':'إجراء الحظر — فقط إذا انطبق المصدر', 'p164-captain':'إجراء الحظر — فقط إذا انطبق المصدر',
  'lost-general-notice':'تذكير عام للكابتن',
  'p302-rider':'استقبال بلاغ الجوال', 'p302-rider-s2':'طلب رقم بديل وموافقة العميل',
  'p302-rider-s3':'تم العثور — الكابتن يتواصل مع العميل', 'p302-rider-s4':'تم العثور — الكابتن وافق على مشاركة رقمه',
  'p302-rider-s5':'لم يتم العثور على الجوال', 'p302-rider-s6':'لم يرد الكابتن — المتابعة مستمرة',
  'p302-rider-s7':'لم يرد الكابتن — نتيجة المحاولات', 'p302-rider-s8':'وجود الجوال غير مؤكد — موافقة الكابتن على مشاركة الرقم', 'p302-rider-deadline':'انتهاء مدة البلاغ — تحقق من السياسة الحالية'
};
const LOST_ORDER = Object.keys(LOST_LABELS);
const curatedFamilies = [["حادث - Minor",["s2-01"]],["حادث - Major",["s2-02"]],["حادث - متابعة ودعم",["s2-03"]],["الأسئلة الشخصية والكلام غير اللائق",["s3-04","s11-03"]],["اللمس أو محاولة الإمساك بالعميل",["s3-02","s10-09"]],["سلامة المركبة",["s5-03","s10-01"]],["اعتذار للعميل — صيغ بديلة",["s8-01","s8-06","s8-07"]],["اعتذار للكابتن — صيغ بديلة",["s9-01","s9-07","s9-08"]],["تغيير رقم الهاتف",["p78","p293"]],["التحقق من الهوية",["p79","p352"]],["حذف الحساب أو التطبيق",["p72","p297"]],["حظر كثرة إلغاء الطلبات",["p73","p298","p107"]],["حظر بسبب رحلة غير مدفوعة",["p74","p299"]],["حظر كثرة استخدام الأرقام",["p75","p300"]],["بلاغ غير محدد أو بدون رحلة",["p337","p338"]],["الأكواد والعروض والخصومات",["p80","p351","p103","p105","p610","p689"]],["الاسترداد — الطريقة والمدة والمتابعة",["p346","p316","p84","p551","p318","p514"]],["الدفع النقدي لرحلة إلكترونية",["p85","p306","p101","p324","p668","p693"]],["إلغاء رحلة مدفوعة عبر Apple Pay",["p86","p332"]],["الخصم المعلق أو غير المؤكد",["p95","p331","p87","p330","p97","p98","p336","p100","p347"]],["الخصم أكثر من مرة أو أكثر من بطاقة",["p88","p312","p99"]],["دفع مبلغ أكبر وعدم إعادة الباقي",["p425","p89","p386","p90","p385","p91","p92","p598"]],["المسار الطويل أو عدم إنهاء الرحلة — الدفع الإلكتروني",["p424-2","p93","p345","p94","p305"]],["إضافة وإزالة بطاقة الدفع",["p333","p96","p335"]],["تغيير طريقة الدفع",["p334","p350"]],["رسوم الإلغاء",["p102","p307"]],["السعر والوجهات المتعددة",["p304","p104","p391"]],["الرصيد السلبي وفشل الدفع",["p348","p349","p482"]],["رفع شكوى أو تحديد سببها",["p76","p77"]],["السلوك غير اللائق للكابتن",["p70","p599-2"]],["حجز الرحلة واختيار الفئة",["p82","p355","p690","p319"]],["الالتقاط والانتظار",["p731","p709","p321","p679","p320","p603","p604"]],["المسار أو الوجهة غير الصحيحة",["p380","p325","p597","p607","p734","p678"]],["بدء الرحلة أو إنهاؤها في غير الوقت الصحيح",["p322","p605","p670","p669","p658"]],["حالة المركبة ونظافتها",["p71","p661","p663","p594","p602"]],["التكييف داخل المركبة",["p680","p606"]],["راكب إضافي أو رحلة مع عميل آخر",["p667","p677"]],["متطلبات التسجيل",["p116","p57","p118"]],["متابعة طلب التسجيل وتفعيله",["p244","p133","p61"]],["رفض التسجيل — المركبة أو الموديل",["p58","p168","p718","p59","p172","p170"]],["حساب أو رقم أو بريد مسجل سابقًا",["p62","p63","p180","p182","p186"]],["ملكية المركبة والتفويض",["p177","p176"]],["تغيير رقم الجوال",["p33","p189","p360","p191","p242","p653","p245"]],["تغيير البريد الإلكتروني — العميل والكابتن",["p197","p692","p449"]],["تغيير المدينة",["p54","p195"]],["الاسم الظاهر للعميل وتحديثه",["p389","p388"]],["كلمة المرور أو رمز التحقق",["p55","p192","p730"]],["إضافة أو تحديث الحساب البنكي",["p51","p198","p194","p648","p745","p361","p643","p626","p768","p766","p243"]],["إضافة مركبة — الطلب والمتابعة والنتيجة",["p174","p24-2","p460","p459","p175","p179","p183"]],["رفع الاستمارة أو المستندات",["p185","p187"]],["تحديث الصورة الشخصية",["p251","p252","p479","p515"]],["إضافة أو تغيير الفئة",["p157","p171","p173","p725","p724","p510","p651","p760","p579","p759","p484"]],["شركة الحساب والمستحقات",["p288","p458","p289","p290"]],["الرحلات المجدولة — التفعيل والتنبيهات والتوقف",["p649","p574","p583","p575","p584","p576"]],["سرا المطار — التشغيل والخروج",["p286","p287","p285","p506"]],["مواقف بولت بالمطار",["p375","p493"]],["رحلات نقدية أو إلكترونية — التشغيل والإيقاف",["p284","p140","p141"]],["القبول التلقائي وإيقاف تلقي الطلبات",["p253","p505","p52","p512"]],["الطلبات خارج نطاق القطر",["p53","p254","p557"]],["معدل القبول ودرجة السائق",["p22","p257","p520","p524","p448","p451","p256","p756"]],["تقييم العملاء",["p516","p366","p755"]],["تغيير الوجهة أو إضافة نقطة توقف",["p518","p523","p613"]],["نقاط الكابتن وتصنيفها",["p378","p377","p379","p384","p611","p543"]],["دوري بولت",["p685","p686","p687","p688"]],["المكافآت — الاستحقاق والمتابعة",["p260","p771","p401","p402","p403","p400","p404","p426","p427"]],["دعوة صديق وكود الإحالة",["p508","p258","p292","p387","p447","p23"]],["التدريب في التطبيق",["p495","p498"]],["بلاغ الضرر بالمركبة",["p617","p469","p341","p342"]],["رسوم غسيل المركبة",["p343","p470"]],["متابعة التواصل مع الكابتن أو العميل",["p641","p502","p504","p496","p497"]],["التواصل عبر التطبيق",["p49","p265"]],["بلاغ عميل وهمي أو سوء تصرف",["p32","p255"]],["اقتراح بشأن بولت",["p69","p282"]],["رسالة بدون مشكلة",["p50","p266"]],["قنوات التواصل وبيانات الشركة",["p48","p264","p468","p612","p263"]],["التحقق من الصورة الشخصية",["p30","p160","p578","p752","p615","p758","p757"]],["رفض الطلبات — الحظر المؤقت والنهائي",["p28","p156","p27","p158"]],["حظر انخفاض التقييم أو درجة السائق",["p754","p454"]],["حظر شكاوى العملاء",["p443","p444"]],["رحلة خارج التطبيق — الحظر",["p483","p486"]],["مدة رحلة قصيرة — الحظر",["p475","p489"]],["رحلات وهمية — الحظر",["p163","p363"]],["انتهاء أو تحديث مستندات المركبة",["p120","p556","p442","p765","p146"]],["موديل المركبة — الحظر",["p151","p152","p719"]],["طلب موافقة أبشر — النتيجة",["p149","p150"]],["حظر المستندات غير المتطابقة أو المزورة",["p636","p635","p657"]],["حالة الحظر أو رفعه",["p26","p166","p167"]],["مراجعة الرصيد وتوضيح الحساب",["p36","p121","p529","p528","p531","p530"]],["التحويل الأسبوعي ومعرفة المبالغ",["p39","p122","p40","p124","p125","p457"]],["الحوالة البنكية لم تصل — المتابعة",["p41","p42","p123","p527","p660","p695","p737","p344"]],["مشكلات الحساب البنكي والتحويل",["p571","p721","p720","p722","p723"]],["رصيد أقل من الحد الأدنى للتحويل",["p126","p441","p763"]],["سداد المديونية — الطريقة وحالة السداد",["p130","p131","p630","p44","p134","p135","p132"]],["مستندات الفواتير والملخصات",["p143","p144","p697"]],["إيراد رحلة إلكترونية غير ظاهر",["p47","p137","p139"]],["حذف الحساب — الطلب والحالة والمتابعة",["p37-2","p746","p246","p247","p634","p390","p631","p485","p488","p239","p558","p452","p236","p476","p487","p748","p747","p420","p419"]],["سعر الرحلة — الاستفسار أو المراجعة",["p17","p453","p210"]],["السعر أصبح صفرًا",["p227","p356","p357","p358"]],["رسوم المطار حسب الموقع",["p68","p573","p572","p654","p655","p726","p727"]],["نسبة بولت والرسوم",["p249","p209","p567","p200","p499"]],["رفع مراجعة على الرحلة — الطلب والمتابعة",["p513","p213","p216","p462","p208","p217","p477","p699","p220"]],["رسوم الإلغاء — الطلب وشروط الحالة والنتيجة",["p34-2","p736","p231","p522","p409","p549","p632","p410","p415","p280","p232","p229","p422","p279","p700","p620","p621","p555","p652","p646","p540"]],["عدم الدفع أو الدفع بمبلغ أقل",["p35-2","p732","p733","p218","p214","p215"]],["المسار المختلف أو السعر غير المتوقع",["p18","p202","p450","p203","p713","p201","p764","p501"]],["الرحلة لم تبدأ أو لم تنتهِ بطريقة صحيحة",["p19-2","p205","p21-2","p207","p535","p536","p538","p539","p20","p283"]],["تغيير الوجهة أو نقطة التوقف",["p548","p580","p533","p712"]],["الرحلة لم تحدث — نتيجة مراجعة السعر",["p206","p471","p472","p473","p534","p569","p568"]],["الرحلات الوهمية — التعويض",["p221","p368","p367"]],["التعويض — طريقة الإضافة والمتابعة والنتيجة",["p224","p268","p269","p359","p577","p714","p715","p716","p270","p467","p772","p463","p219"]],["اختلاف مبلغ التعويض عن المتوقع",["p222","p327","p466","p751"]],["السعر صفر — نتيجة التعويض",["p273","p272","p370","p369","p274","p383"]],["السعر غير صفر — نتيجة التعويض",["p275","p276","p372","p371","p278","p277","p382"]]];
// Related customer and driver views keep the original case IDs and conditions.
const combineFamilies=(title, anchors)=>{
  const groups=curatedFamilies.filter(([,ids])=>anchors.some(id=>ids.includes(id)));
  if(groups.length<2)return;
  const ids=[...new Set(groups.flatMap(g=>g[1]))];
  for(const g of groups)curatedFamilies.splice(curatedFamilies.indexOf(g),1);
  curatedFamilies.push([title,ids]);
};
combineFamilies("رسوم الإلغاء — العميل والكابتن",["p102","p34-2"]);
// نفس السؤال من الناحيتين في كيسين منفصلين: العميل والكابتن في كارت واحد.
combineFamilies("تغيير رقم الجوال أو الهاتف — العميل والكابتن",["p33","p78"]);
combineFamilies("حذف الحساب أو التطبيق — العميل والكابتن",["p37-2","p72"]);
combineFamilies("عدم إنهاء الرحلة أو بدء الرحلة — ظروف الدفع والتعويض",["p322","p424-2","p19-2"]);
// نفس الحالة من الناحيتين: اعتذار للعميل واعتذار للكابتن في كارت واحد (٢٢ ديسمبر ٢٠٢٦).
combineFamilies("اعتذار — العميل والكابتن",["s8-01","s9-01"]);
const relatedCases = [
  ['lost-general','p65','p710','lost-found','p645','p642','p640','lost-notfound','p644','p435','p164'],
  ['s6-04','s6-05','s6-06'], ['s6-01','s6-02','s6-03'],
  ['s7-01','s7-03'], ['s4-03','s11-02'], ['s4-04','s11-12','s11-13'],
  // نفس الحالة من الناحيتين، كل واحدة كانت كارت لوحده
  ['p637','p354'], ['p416','p521'],
  ...curatedFamilies.map(x=>x[1])
];
// Families are explicit, source-verified links; never infer disciplinary stages.
function familyKey(c) { return relatedCases.find(g => g.includes(c.id))?.[0] || c.id; }
function familyMembers(c, list = state.cases) {
  const ids=relatedCases.find(g=>g.includes(c.id)) || [c.id];
  return ids.map(id=>list.find(x=>x.id===id)).filter(x=>x && !!x.internal===!!c.internal);
}
function viewRoutes(c) {
  const rows=familyMembers(c).flatMap(x=>x.replies.map(r=>({c:x,r})));
  // Generic captain messages are referenced, never duplicated in storage/export.
  if(c.id==="p302")for(const id of ["p710-captain","draft44-p710-captain","p645-captain","p640-captain","p644-captain"]){
    const owner=state.cases.find(x=>x.replies.some(r=>r.id===id));
    const r=owner?.replies.find(r=>r.id===id&&!r.fragment);
    if(r)rows.push({c:owner,r});
  }
  return rows;
}
function groupedCases(items) {
  const seen=new Set();
  return items.filter(c=>{const key=familyKey(c);if(seen.has(key))return false;seen.add(key);return true;});
}
function displayCaseTitle(c) {
  if(familyKey(c)==="lost-general")return "غرض مفقود — جميع الحالات";
  if(c.id==="p302")return "جوال مفقود — جميع الحالات";
  const curated=curatedFamilies.find(x=>x[1].includes(c.id));
  if(curated)return curated[0];
  const members=familyMembers(c);
  return (members.length>1 ? members[0].title.replace(/\s*[-–]\s*عميل$/,"") : c.title).replace(/^\s*[0-9]+\s*[-–]\s*/,"").replace(/\s*\.\s*$/,"");
}
// المتكلم في الرد هو الموظف، مش الشركة: «تواصلك معنا» بتبقى «تواصلك معي».
// (حكم أحمد، ١٩ ديسمبر ٢٠٢٦: «لازم تبقى إن أنا اللي بتواصل معاه».)
function employeeVoice(value) {
  /* قاعدة أحمد (٢٢ ديسمبر): المكتبة كلها جمع — «معنا / نرجو / يسعدنا»، مفيش مفرد.
     «فريق بولت» واسم الموظف بيفضلوا زي ما هم. الحدود مكتوبة صريحة لأن \b مش بيعرف
     الحروف العربية في JS. */
  let out = String(value == null ? "" : value);
  const B = "(^|[\\s،.:؛!؟()\\[\\]\"'])";
  const E = "(?=$|[\\s،.:؛!؟()\\[\\]\"'])";
  const words = [
    ["أود", "نود"], ["أرجو", "نرجو"], ["أحتاج", "نحتاج"], ["أشكرك", "نشكرك"],
    ["أؤكد", "نؤكد"], ["أعتذر", "نعتذر"], ["أتمنى", "نتمنى"], ["أتابع", "نتابع"],
    ["سأتابع", "سنتابع"], ["أراجع", "نراجع"], ["سأراجع", "سنراجع"], ["أبلغك", "نبلغك"],
    ["أخبرك", "نخبرك"], ["أقدر", "نقدر"], ["آسف", "نأسف"], ["أسف", "نأسف"],
    ["أتواصل", "نتواصل"], ["أتطمن", "نتطمن"], ["أتمكن", "نتمكن"], ["أرى", "نرى"],
    ["أعرف", "نعرف"], ["أحتاج", "نحتاج"], ["أعتقد", "نعتقد"], ["أساعدك", "نساعدك"],
    ["أتأكد", "نتأكد"], ["أشكر", "نشكر"], ["أبلغ", "نبلغ"],
    ["أريد", "نريد"], ["أستطيع", "نستطيع"], ["أشعر", "نشعر"], ["أظن", "نظن"],
    ["أرغب", "نرغب"], ["أحب", "نحب"], ["أنني", "أننا"], ["أني", "أننا"], ["إني", "إننا"],
    ["لي", "لنا"], ["أنا", "نحن"],
  ];
  /* «وأود» و«فأرجو»: حرف العطف ملزوق، فالحد لازم يسمح بـو/ف قبله. */
  const P = "(^|[\\s،.:؛!؟()\\[\\]\"'])([وف]?)";
  for (const [from, to] of words) {
    out = out.replace(new RegExp(P + from + E, "g"), "$1$2" + to);
  }
  const phrases = [
    [/شكر(ًا|اً|ا) لتواصلك معي/g, "شكرًا لتواصلك معنا"],
    [/نشكرك على تواصلك معي/g, "نشكرك على تواصلك معنا"],
    [/تواصلك معي/g, "تواصلك معنا"],
    [/معي/g, "معنا"],
    [/يسعدني/g, "يسعدنا"],
    [/أسعدني/g, "أسعدنا"],
    [/تشرفت بخدمتك/g, "تشرفنا بخدمتك"],
    [/تشرفت/g, "تشرفنا"],
    [/لأتمكن/g, "لنتمكن"],
    [/تزويدي/g, "تزويدنا"],
    [/مشاركتي/g, "مشاركتنا"],
    [/مساعدتي/g, "مساعدتنا"],
    [/إبلاغي/g, "إبلاغنا"],
    [/سؤالي/g, "سؤالنا"],
    [/بلغني/g, "بلغنا"],
    [/وردني/g, "وردنا"],
    [/وصلني/g, "وصلنا"],
  ];
  for (const [re, to] of phrases) out = out.replace(re, to);
  /* الإنجليزي مالوش علاقة بقاعدة الجمع العربية: صوته بيتحدد في fixEnglish
     («This is [اسم]» = متكلم مفرد). التحويل هنا كان بيخلق الصوت المخلوط
     («This is Ahmed … we're glad you contacted us») في الكارت. */
  return out;
}
function refineCourtesy(value,kind) {
  const text=String(value||'');
  const pieces=text.split(/(\{\{[^}]+\}\}|https?:\/\/\S+)/g);
  return pieces.map((part,i)=>{
    if(i%2)return part;
    let s=part.replace(/شكرًا لتواصلك معنا[.،]?\s+سعداء بتواصلك مع فريق بولت[.،]?/g,"شكرًا لتواصلك معنا.")
      .replace(/\brecieved\b/g,"received").replace(/\binconvience\b/g,"inconvenience")
      .replace(/(^|\s)الازعاج(?=\s|[.،]|$)/g,"$1الإزعاج")
      .replace(/(^|\s)الاجراء(?=\s|[.،]|$)/g,"$1الإجراء")
      .replace(/دائمآ/g,"دائمًا").replace(/دائما علي علم/g,"دائمًا على علم")
      .replace(/تم إسترجاع/g,"تم استرجاع").replace(/نعتذر بشدة لأنك اضطررت للتعامل مع مثل هذه التجربة/g,"نأسف لأنك مررت بهذه التجربة، ونعتذر لك عمّا حدث")
      .replace(/(^|\s)لايطلب(?=\s)/g,"$1لا يطلب")
      .replace(/(^|\s)أستخدام(?=\s)/g,"$1استخدام")
      .replace(/(^|\s)اضافة(?=\s)/g,"$1إضافة")
      .replace(/(^|\s)تلقائي من النظام/g,"$1تلقائيًا من النظام")
      .replace(/(^|\s)اكمل(?=\s)/g,"$1أكمل")
      .replace(/(^|\s)ابلاغنا(?=\s|[،.])/g,"$1إبلاغنا")
      .replace(/(^|\s)وبامكانك(?=\s)/g,"$1وبإمكانك")
      .replace(/رقم هاتف أخر/g,"رقم هاتف آخر")
      .replace(/تم إتخاذ/g,"تم اتخاذ").replace(/مايرضينا زعلك/g,"يهمّنا رضاك")
      .replace(/إلالغاء/g,"الإلغاء").replace(/نرجوا منك/g,"نرجو منك")
      .replace(/تزويدنابالبيانات/g,"تزويدنا بالبيانات").replace(/بشكل تلقائيًا/g,"تلقائيًا")
      .replace(/سيتم مراجعة/g,"ستتم مراجعة").replace(/(^|\s)تم مراجعة/g,"$1تمت مراجعة")
      .replace(/نعتذر منك على/g,"نعتذر لك عن")
      .replace(/(^|\s)زودني ب/g,"$1يرجى تزويدنا ب")
      .replace(/(^|\s)بامكانك(?=\s|[،.])/g,"$1بإمكانك")
      .replace(/يتم مراجعة/g,"تجري مراجعة")
      .replace(/تم اضافة/g,"تمت إضافة")
      .replace(/تم الغاء/g,"تم إلغاء")
      .replace(/سيتم اضافة/g,"ستتم إضافة")
      .replace(/يوما سعيدا/g,"يومًا سعيدًا")
      .replace(/يوم سعيد(?=[.،]|$)/g,"يومًا سعيدًا")
      .replace(/نأسف على تصرف/g,"نأسف لتصرف")
      .replace(/(^|\s)لايمكن(?=\s)/g,"$1لا يمكن").replace(/عن ما حدث/g,"عمّا حدث");
    // مفيش أي جملة بتتضاف من الكود: تصحيح إملائي وصياغة بس، مش إضافة نص مش في المصدر.
    return s;
  }).join('');
}
  const KINDS = [
    { id: "rider", label: "رد العميل" },
    { id: "captain", label: "رد الكابتن" },
    { id: "notice", label: "التنبيه" },
    { id: "staff", label: "للموظفين" },
  ];
  const LEGACY_SECTIONS = [
    { id: "L-rider", name: "رسائل الويكي — للعملاء", desc: "الرسائل القديمة من الويكي", order: 20, hub: "hub-customers", legacy: true },
    { id: "L-captain", name: "رسائل الويكي — للسواقين", desc: "تنبيهات ومخالفات الكباتن", order: 21, hub: "hub-captains", legacy: true },
    { id: "L-both", name: "رسائل الويكي — مشتركة", desc: "نفس الحالة للعميل والكابتن", order: 22, hub: "hub-customers", legacy: true },
  ];
  /* ترتيب المداخل والأقسام (٢٢ ديسمبر): الأكثر استخدامًا الأول، والسلامة والسواق بعد مسار العميل.
     مفيش قسم بحالة أو حالتين بيفضل سطر ضايع — بيتدمج في أبوّه. */
  const HUB_ORDER = ["hub-lost", "hub-customers", "hub-safety", "hub-captains", "hub-apology"];
  const SECTION_ORDER = {
    "hub-lost": ["lost"],
    "hub-customers": ["c-account", "c-payment", "c-service", "c-trip", "s8", "custom"],
    "hub-safety": ["s2", "s3", "s5", "s4", "s7", "s6"],
    "hub-captains": ["s9", "s11", "w-register", "w-account", "w-app", "w-block", "w-balance", "w-price", "w-comp"],
    "hub-apology": ["apol"],
  };
  const CASE_SECTION_MOVE = { "s1-01": "s8", "s10-06": "s3", "s10-08": "w-block" };
  /* قسم الحوادث على Minor / Major، وتحت كل واحد العميل والسواق. */
  const CASE_TITLE = {
    "s2-01": "حادث - Minor",
    "s2-02": "حادث - Major",
    "s2-03": "حادث - متابعة ودعم",
    "s2-04": "إصابة غير ناتجة عن تصادم - عميل",
  };
  const GREET = { m: { rider: "حياك الله عزيزي", captain: "حياك الله شريكنا" },
                  f: { rider: "حياك الله عزيزتي", captain: "حياك الله شريكتنا" } };
  const INTRO = { bolt: "من فريق بولت.", safety: "من فريق السلامة." };
  const SIGNOFF = { bolt: "فريق بولت", safety: "فريق بولت للسلامة" };
  const THANKS = "شكرًا لتواصلك معنا.";
  const CLOSING = "تشرفنا بخدمتك،";
  const DEFAULT_COMP = {
    wallet: "المبلغ رجع لمحفظة بولت لاستخدامه في رحلاتك القادمة.",
    choose: "هل ترغب باسترداد المبلغ على محفظة بولت أو على طريقة الدفع الأصلية؟",
    original: "المبلغ رجع لطريقة الدفع الأصلية.",
  };

  /* جمل الخصم: نفس جمل المكتبة (كيس «اعتذار للعميل مع تعويض») والأرقام متغيّرة */
  const DISC_SENTENCE = {
    wallet: "تم إرجاع رسوم الإلغاء البالغة {{مبلغ}} {{ريال}} إلى محفظة بولت الخاصة بك.",
    original: "تم إرجاع المبلغ المحتسب إلى وسيلة الدفع الأصلية، والبنك بياخد {{مدة}} {{يوم}}.",
    choose: "هل تفضل استرجاع رسوم الإلغاء البالغة {{مبلغ}} {{ريال}} إلى محفظة بولت أو إلى حسابك البنكي، مع العلم أن التحويل البنكي يستغرق {{مدة}} {{يوم}}؟",
  };
  const DISC_METHODS = [["wallet", "محفظة بولت"], ["original", "طريقة الدفع الأصلية"], ["choose", "العميل يختار"]];
  const arCurrency = (n) => {
    const v = Number(n);
    if (!isFinite(v)) return "ريال";
    if (v >= 3 && v <= 10) return "ريالات";
    if (v >= 11 && v <= 99) return "ريالًا";
    return "ريال";
  };
  const arDays = (n) => { const v = Number(n); return (v >= 3 && v <= 10) ? "أيام عمل" : "يوم عمل"; };
  function discSentence(d) {
    const tpl = DISC_SENTENCE[d && d.method] || DISC_SENTENCE.wallet;
    const amt = String(d && d.amount != null ? d.amount : "").trim();
    const eta = String(d && d.eta != null ? d.eta : "").trim();
    return tpl.replace("{{مبلغ}}", amt).replace("{{ريال}}", arCurrency(amt))
              .replace("{{مدة}}", eta).replace("{{يوم}}", arDays(eta));
  }
  const discReady = (d) => Boolean(d && String(d.amount || "").trim() && String(d.eta || "").trim());

  const FEM = {
    "عزيزي": "عزيزتي", "شريكنا": "شريكتنا", "شريكك": "شريكتك",
    "تريد": "تريدين", "تقدر": "تقدرين", "تحتاج": "تحتاجين", "تعرف": "تعرفين",
    "تلاحظ": "تلاحظين", "تفضل": "تفضلين", "تحب": "تحبين", "تشوف": "تشوفين",
    "تود": "تودين", "تقوم": "تقومين", "تستطيع": "تستطيعين", "تتواصل": "تتواصلين",
    "تستخدم": "تستخدمين", "تستلم": "تستلمين", "تسدد": "تسددين", "تجد": "تجدين",
    "تسجل": "تسجلين", "تختار": "تختارين", "تذكر": "تذكرين", "تعمل": "تعملين",
    "ترغب": "ترغبين", "تملك": "تملكين", "تحصل": "تحصلين",
    "تأكد": "تأكدي", "تواصل": "تواصلي", "أرسل": "أرسلي", "ارسل": "أرسلي",
    "راجع": "راجعي", "اضغط": "اضغطي", "اختر": "اختاري", "أدخل": "أدخلي",
    "ادخل": "أدخلي", "سجل": "سجلي", "جرب": "جربي", "انتظر": "انتظري",
    "اتبع": "اتبعي", "احجز": "احجزي", "قم": "قومي", "أعد": "أعيدي",
    "وأكد": "وأكدي", "فأكد": "فأكدي", "زودنا": "زودينا", "أفدنا": "أفدينا",
  };
  const FEM_RE = new RegExp("(^|[\\s،.,!؟:؛()\"'])[وف]?(" + Object.keys(FEM).sort((a, b) => b.length - a.length).join("|") + ")(?=$|[\\s،,.!؟:؛()\"'])", "g");
  const MASC = {"تفضلين":"تفضل","ترغبين":"ترغب","تريدين":"تريد","تختارين":"تختار","تستطيعين":"تستطيع","تحتاجين":"تحتاج"};
  const MASC_QUESTION = /((?:هل|إذا كنتِ|إن كنتِ)\s+)(تفضلين|ترغبين|تريدين|تختارين|تستطيعين|تحتاجين)(?=$|[\s،,.!؟:؛])/g;
  const applyGender = (text, g) => String(text||"").split(/(\{\{[^}]+\}\}|https?:\/\/\S+)/g)
    .map((part,i)=>i%2?part:g==="f"?part.replace(FEM_RE,(m,pre,w)=>m.slice(0,m.length-w.length)+(FEM[w]||w)):part.replace(MASC_QUESTION,(m,pre,w)=>pre.replace("كنتِ","كنت")+MASC[w])).join("");

  const state = {
    lang: localStorage.getItem("bt-language")==="en"?"en":"ar", cases: [], archivedCases: [], sections: [], hubs: [], hub: null, section: null, kase: null, reply: null,
    kind: null, stage: null, q: "", hq: "", returnTo: "section", view: "home",
    gender: "m", team: "bolt", mode: "ready", editing: false, newMode: false,
    fieldVals: {}, comp: null, disc: null, role: "owner",
    store: { v: 1, overrides: {}, settings: {}, custom: [],
      layout: { sections: [], hidden: [], names: {}, moves: {} }, updated: null },
  };

  const SYN = {
    "سرقه": "سرق", "سرقات": "سرق", "اتسرق": "سرق", "مسروق": "سرق", "مسروقه": "سرق", "سرق": "سرق",
    "stolen": "سرق", "steal": "سرق", "theft": "سرق",
    "احتجاز": "حجز", "احتجازه": "حجز", "محجوز": "حجز", "محتجز": "حجز", "حجز": "حجز", "حاجز": "حجز",
    "تحرش": "تحرش", "تحرشي": "تحرش", "تحرشات": "تحرش", "harass": "تحرش", "harassment": "تحرش",
    "مفقود": "مفقود", "مفقودات": "مفقود", "مفقوده": "مفقود", "ضايع": "مفقود", "ضاع": "مفقود",
    "فقد": "مفقود", "فقدان": "مفقود", "نسيت": "مفقود", "lost": "مفقود",
    "حادث": "حادث", "حادثه": "حادث", "تصادم": "حادث", "accident": "حادث", "crash": "حادث",
    "ايذاء": "ايذا", "اذي": "ايذا", "اذى": "ايذا", "اصابه": "اصاب", "اصابات": "اصاب", "injury": "اصاب",
    "كابتن": "كابتن", "كابتنه": "كابتن", "سواق": "كابتن", "سائق": "كابتن", "driver": "كابتن", "captain": "كابتن",
    "عميل": "عميل", "راكب": "عميل", "زبون": "عميل", "customer": "عميل", "rider": "عميل",
    "فلوس": "مبلغ", "مبلغ": "مبلغ", "مبالغ": "مبلغ", "مبلغا": "مبلغ", "زياده": "زياد", "زيادة": "زياد",
    "استرجاع": "استرداد", "استرداد": "استرداد", "ريفاند": "استرداد", "refund": "استرداد",
    "ايقاف": "ايقاف", "موقوف": "ايقاف", "ايقافه": "ايقاف", "حظر": "حظر", "محظور": "حظر",
    "بان": "حظر", "ban": "حظر", "banned": "حظر", "suspend": "ايقاف", "suspended": "ايقاف",
    "انذار": "انذار", "انذارات": "انذار", "تحذير": "انذار", "warning": "انذار",
    "تعويض": "عوض", "تعويضات": "عوض", "compensation": "عوض", "compensate": "عوض",
    "تاكسي": "رحله", "رحله": "رحله", "رحلات": "رحله", "trip": "رحله", "ride": "رحله",
    "سلاح": "سلاح", "مسدس": "سلاح", "سكينه": "سلاح", "weapon": "سلاح", "gun": "سلاح", "knife": "سلاح",
    "مخدرات": "مخدر", "مخدر": "مخدر", "حشيش": "مخدر", "drugs": "مخدر", "drug": "مخدر",
    "تهديد": "تهديد", "يهدد": "تهديد", "هدد": "تهديد", "threat": "تهديد", "threaten": "تهديد",
    "مركبه": "مركب", "سياره": "مركب", "عربيه": "مركب", "vehicle": "مركب", "car": "مركب",
    "اعتداء": "اعتد", "اعتدى": "اعتد", "ضرب": "اعتد", "ضربني": "اعتد", "assault": "اعتد",
    "تحقيق": "تحقيق", "investigation": "تحقيق", "شكوى": "شكو", "شكوي": "شكو", "شكاوي": "شكو",
    "اعتذار": "اعتذر", "اعتذر": "اعتذر", "اسف": "اعتذر", "sorry": "اعتذر",
    "تعويضه": "عوض", "مبلغا": "مبلغ", "بيانات": "بيان", "معلومات": "بيان", "data": "بيان",
    /* (٢٢ ديسمبر) مجموعات أحمد: كل الكلمات دي بتوصل لنفس الحالة */
    "اتوبيس": "مركب", "باص": "مركب", "bus": "مركب", "vehicle": "مركب",
    "درايفر": "كابتن", "driver": "كابتن", "كابتن": "كابتن",
    "خبطه": "حادث", "خبطة": "حادث", "صدمه": "حادث", "collision": "حادث",
    "نعتذر": "اعتذر", "معذره": "اعتذر", "apologize": "اعتذر", "apology": "اعتذر",
    "تعليق": "ايقاف", "معلق": "ايقاف", "موقف": "ايقاف", "suspended": "ايقاف",
    "تحصيل": "مبلغ", "مستحق": "مبلغ", "cash": "مبلغ", "amount": "مبلغ", "money": "مبلغ",
    "عنوان": "موقع", "مكان": "موقع", "لوكيشن": "موقع", "location": "موقع", "address": "موقع",
    "ايذاء": "ايذا", "اذيه": "ايذا", "harm": "ايذا", "abuse": "ايذا",
    "ضاعت": "مفقود", "ضاع": "مفقود", "نسي": "مفقود", "فقدان": "مفقود", "missing": "مفقود",
  };

  const arNorm = (s) => (s || "")
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[^0-9a-z\u0621-\u064A\s]/g, " ")
    .replace(/\s+/g, " ").trim().toLowerCase();

  const wordTok = (w) => {
    /* «والسيارة» و«بالعربية» و«للراكب»: نشيل حرف الجر و«ال» قبل المطابقة */
    for (const pre of ["وال", "بال", "كال", "فال", "لل", "ال"]) {
      if (w.length > pre.length + 1 && w.startsWith(pre)) { w = w.slice(pre.length); break; }
    }
    return SYN[w] || w;
  };
  /* كلمات وظيفية مش بتفرق في البحث — بنشيلها قبل المطابقة */
  const STOP = new Set(("كان كانت كانوا كنا فيه فيها في من على عن مع انا انا مش ما لا اللي ده دي دا هو هي هم احنا انتم انت ايه ايه ليه ازاي عند عندي عندك عندنا بعد قبل بين حتى لو بس كده برضو كمان جدا قوي اوي نفس كل بعض اي اي حاجه حاجة شيء شي the a an is are was were to and for of in on at my me i you we they it this that with please dear hi hello".split(" ")));
  const tok = (s) => arNorm(s).split(" ").filter(Boolean).map(wordTok).filter((w) => w && !STOP.has(w));

  /* كلمات بحث مساعدة لكل رد: لهجات وكلمات إنجليزي بتوصل لنفس الحالة (بحث بس، مش نص) */
  const SEEDS = {
    "s5-04-rider": "يسرع مسرع سرعه سرعة بسرعة بيسوق يسوق سواقه سواقة متهورة جنونية speeding too fast reckless driving",
    "s2-01-rider": "حادث بسيط صدمة خفيفة خبطة collision minor accident",
    "s2-02-rider": "حادث خطير اصابة اصابات مصاب اسعاف serious accident injured injury",
    "s3-01-rider": "تحرش اتحرش اتحرشت متحرش لفظي كلام جنسي عبارات خادشة قلة ادب harassment verbal harassed",
    "s6-01-rider": "سيارة مختلفة لوحة غير اللوحة مختلف عربية تانية wrong car plate vehicle",
    "s6-04-rider": "شخص ثاني السواق غير صورته الكابتن مختلف سواق تاني wrong driver different person",
    "lost-general-rider": "نسيت جوالي موبايلي تليفوني شنطتي محفظتي ضاع ضاعت مفقود اغراضي في العربية lost left forgot phone bag wallet keys",
    "lost-general-captain": "الراكب نسي جواله لقيت غرض في العربية found item passenger left",
    "lost-found-rider": "لقيت غرض في العربية جوال محفظة شنطة found item",
    "lost-notfound-rider": "ضاع جوالي مش لاقيه الغرض مش موجود lost not found",
    "p35-captain": "الراكب مش دافع ما دفعش العميل ما دفعش مشوار كاش unpaid rider did not pay cash",
    "p306-rider": "دفعت كاش وانخصم اتخصم من بطاقتي مرتين نقدا فيزا خصم مزدوج charged twice cash card",
    "p307-rider": "انخصم اتخصم مني رسوم الغاء بالغلط الغيت الرحلة الغاء غلط اتلغت cancellation fee wrong",
    "p296-rider": "تقييمي نزل التقييم قل نجوم rating stars dropped"
  };

  function lev(a, b) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > 2) return 9;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++)
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }

const latinDigits = value => String(value).replace(/[\u0660-\u0669\u06f0-\u06f9]/g, d => String(d.charCodeAt(0) & 15));
// Keep source records, identifiers, credentials and raw exports intact.
function displayDigits(node) {
  if (node.nodeType === 3) {
    if (node.parentElement?.closest('script,style,textarea,[contenteditable=true]')) return;
    const value = latinDigits(node.data);
    if (node.data !== value) node.data = value;
  } else if (node.nodeType === 1) {
    for (const child of node.childNodes) displayDigits(child);
  }
}
if (typeof document !== 'undefined' && document.body) {
  displayDigits(document.body);
  new MutationObserver(records => {
    for (const r of records) {
      if (r.type === 'characterData') displayDigits(r.target);
      else for (const n of r.addedNodes) displayDigits(n);
    }
  }).observe(document.body,{subtree:true,childList:true,characterData:true});
  document.addEventListener('input', e => {
    const el = e.target;
    if (!el.matches('textarea,input[type=text],input[type=search],input:not([type])') || e.isComposing || el.autocomplete === 'username' || /pass|token|secret/i.test(el.id)) return;
    const next = latinDigits(el.value);
    if (next !== el.value) {
      const start = el.selectionStart, end = el.selectionEnd;
      el.value = next;
      if (start != null) el.setSelectionRange(start,end);
    }
  },true);
}
  const cleanCopy = (t) => latinDigits(t || "")
    .replace(/\u00A0/g, " ")
    .replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtNum = (n) => new Intl.NumberFormat("ar-EG-u-nu-latn").format(n);

  let toastTimer = 0;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  async function api(path, opts = {}) {
    let res;
    try {
      res = await fetch(path, { credentials: "same-origin",
        headers: opts.body ? { "content-type": "application/json" } : undefined, ...opts });
    } catch (netErr) {
      const err = new Error("network"); err.status = 0; throw err;
    }
    const ct = res.headers.get("content-type") || "";
    const payload = ct.includes("json") ? await res.json().catch(() => null) : await res.text().catch(() => "");
    if (res.status === 401) { showGate(); const err = new Error("unauthorized"); err.status = 401; throw err; }
    if (res.status === 409) { toast("المكتبة اتغيّرت. حدّث الصفحة قبل حفظ تعديلات جديدة"); const err = new Error("stale store"); err.status = 409; err.payload = payload; throw err; }
    if (!res.ok) { const err = new Error("http " + res.status); err.status = res.status; err.payload = payload; throw err; }
    return payload;
  }

  const settings = () => (state.store.settings ||= {});
  const layout = () => (state.store.layout ||= { sections: [], hidden: [], names: {}, moves: {} });
  const agentName = () => (settings().agentName || "أحمد").trim() || "أحمد";
  // نصوص التعويض القديمة اللي اتلغت (صوت شركة/وعد/مدة مخترعة) لسه متخزنة في
  // إعدادات المخزن عند بعض المستخدمين. لو النص المخزن هو نفسه القديم بالحرف،
  // بنستخدم النص الجديد — ولو المستخدم كتب نص بنفسه، بنسيبه زي ما هو.
  const RETIRED_COMP = {
    wallet: [
      "سيتم استرداد المبلغ إلى محفظتك في تطبيق بولت لاستخدامه في رحلاتك القادمة.",
      "سيتم استرداد المبلغ إلى محفظتك في تطبيق بولت لاستخدامه في رحلاتك القادمة. نحن هنا دائمًا لخدمتك.",
    ],
    original: [
      "سيتم إرجاع المبلغ إلى طريقة الدفع الأصلية.",
      "سيتم إرجاع المبلغ إلى طريقة الدفع الأصلية. نحن هنا دائمًا لخدمتك.",
      "تم إرجاع المبلغ المحتسب إلى وسيلة الدفع الأصلية، وقد يصل خلال مدة تصل إلى {{مدة}} {{يوم}} بحسب مدة معالجة البنك. نحن هنا دائمًا لخدمتك.",
    ],
    choose: [],
  };
  const compText = (k) => {
    const stored = String(((settings().comp || {})[k]) || "").replace(/\s+/g, " ").trim();
    const retired = (RETIRED_COMP[k] || []).map((x) => x.replace(/\s+/g, " ").trim());
    return (stored && !retired.includes(stored)) ? stored : DEFAULT_COMP[k];
  };

  const FONT_DEF = { ar: "IBM Plex Sans Arabic", en: "Inter", size: 17, lh: 1.9 };
  const FONT_AR = ["IBM Plex Sans Arabic", "Noto Naskh Arabic", "Cairo"];
  const FONT_EN = ["Inter", "IBM Plex Sans"];
  const SAMPLE = { "اسم العميل": "محمد", "اسم الغرض": "الجوال", "تاريخ الرحلة": "12 ديسمبر", "المبلغ": "15", "اسم الكابتن": "سعد" };
  const fontCfg = () => Object.assign({}, FONT_DEF, (settings().fonts || {}));
  function applyFonts() {
    const f = fontCfg(), r = document.documentElement.style;
    r.setProperty("--bt-ar", '"' + f.ar + '"');
    r.setProperty("--bt-en", '"' + f.en + '"');
    r.setProperty("--bt-size", f.size + "px");
    r.setProperty("--bt-lh", String(f.lh));
    try { localStorage.setItem("bt-fonts", JSON.stringify(f)); } catch (e) {}
  }
  function withSample(text) {
    return String(text || "").replace(/\{\{\s*([^}]+?)\s*\}\}/g, (m, k) => SAMPLE[k.trim()] || "");
  }
  function fontPreviewText() {
    const cs = (state.cases || []).filter((x) => x.replies && x.replies.length);
    for (const c of cs) {
      const r = c.replies.find((x) => !x.missing && ((x.body || "").trim() || (x.full === false)));
      if (!r) continue;
      let t = "";
      try { t = composeReady(r, "m"); } catch (e) { t = r.body || ""; }
      if ((t || "").trim()) return withSample(t).slice(0, 420);
    }
    return "";
  }
  function buildFontPanel() {
    applyFonts();
    const selAr = $("#fp-ar");
    if (!selAr) return;
    if (!selAr.dataset.ready) {
      selAr.dataset.ready = "1";
      const f = fontCfg();
      selAr.innerHTML = FONT_AR.map((v) => '<option' + (v === f.ar ? " selected" : "") + ">" + v + "</option>").join("");
      $("#fp-en").innerHTML = FONT_EN.map((v) => '<option' + (v === f.en ? " selected" : "") + ">" + v + "</option>").join("");
      const draw = () => {
        applyFonts();
        $("#fp-size-v").textContent = $("#fp-size").value;
        $("#fp-lh-v").textContent = $("#fp-lh").value;
        $("#font-preview").textContent = fontPreviewText();
      };
      const commit = () => { settings().fonts = fontCfg(); draw(); persist(); };
      const set = (k, v) => { const c = fontCfg(); c[k] = v; settings().fonts = c; };
      selAr.onchange = (e) => { set("ar", e.target.value); commit(); };
      $("#fp-en").onchange = (e) => { set("en", e.target.value); commit(); };
      $("#fp-size").oninput = (e) => { set("size", Number(e.target.value)); draw(); };
      $("#fp-size").onchange = commit;
      $("#fp-lh").oninput = (e) => { set("lh", Number(e.target.value)); draw(); };
      $("#fp-lh").onchange = commit;
      $("#fp-reset").onclick = () => { settings().fonts = Object.assign({}, FONT_DEF); commit(); syncFontPanel(); };
    }
    syncFontPanel();
  }
  function syncFontPanel() {
    const f = fontCfg();
    if (!$("#fp-ar")) return;
    $("#fp-ar").value = f.ar; $("#fp-en").value = f.en;
    $("#fp-size").value = f.size; $("#fp-lh").value = f.lh;
    $("#fp-size-v").textContent = f.size; $("#fp-lh-v").textContent = f.lh;
    $("#font-preview").textContent = fontPreviewText();
  }

  // Replace only empty slots, preserving literal values, source text and URLs.
  function explicitFields(value){
    let slot=0;
    return String(value||"").replace(/بمبلغ\. ريال/g,"بمبلغ ريال")
      .replace(/(?:في تاريخ|بتاريخ) الساعة المذكورة/g,"بتاريخ {{التاريخ}} الساعة {{الوقت}}")
      .replace(/في الساعة المذكورة/g,"الساعة {{وقت الرحلة}}")
      .replace(/بتاريخ تم شحن/g,"بتاريخ {{تاريخ الشحن}} تم شحن")
      .replace(/تم بتاريخ تصحيح الخطأ/g,"تم بتاريخ {{تاريخ التصحيح}} تصحيح الخطأ")
      .replace(/بتاريخ XX XX XX/g,"بتاريخ {{تاريخ الرحلة}}")
      .replace(/\bXX (?=ريال)/g,"")
      .replace(/(بقيمة|الفائض|مديونيتك:|قيمتها:|الحالي هو|بمبلغ|مبلغ|مديونيتك الآن|مدان ب|كانت|المديونية|والتعويضات|رصيد|اخذ|رصيد ب|اجمالي الرصيد|مدان|وقدره|مدان ب:|رصيدك ب|الفارق|مديونيتك|الرحلة|الرحله:|المستحقة|إلالغاء|بإجمالي|رصيدك|منك|خصم|كان|بسعر|الى) ريال(?=[،.\s]|$)/g,
      (_,prefix)=>prefix+" {{المبلغ "+(++slot)+"}} ريال");
  }

  /* نوت الـQA مربوط بنسخة النص اللي اتكتب عليها: البصمة اللي بعد # هي هاش النص.
     نوت موافقة من غير بصمة، أو ببصمة نص تاني، قديم — ومش بيغيّر حالة الرد.
     القاعدة: الحالة بتتحسب من أحدث نسخة، مش من أول كلمة في أي نوت. */
  function qaBodyHash(text) {
    let h = 0x811c9dc5;
    const s = String(text || "");
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ("0000000" + h.toString(16)).slice(-8);
  }
  const QA_APPROVALS = /^(QA_APPROVED|QA_SOURCE_CONFIRMED|QA_OWNER_APPROVED|QA_NEUTRAL_DRAFT|QA_SPLIT)$/;
  function qaNote(note, body) {
    const raw = String(note || "");
    const m = /^(QA_[A-Z_]+)(?:#([0-9a-f]{8}))?:/.exec(raw);
    if (!m) return { kind: "", fresh: false, text: raw.trim(), raw };
    const stamped = !!m[2];
    const fresh = QA_APPROVALS.test(m[1]) ? (stamped && m[2] === qaBodyHash(body)) : true;
    return { kind: m[1], fresh, text: raw.slice(m[0].length).trim(), raw };
  }
  function qaNoteStamp(kind, body, text) {
    return kind + "#" + qaBodyHash(body) + ": " + String(text || "").trim();
  }

  /* ---------- data ---------- */
  function buildIndex() {
    const data = window.CASES_DATA || { sections: [], cases: [] };
    const legacy = (window.TEMPLATE_DATA && window.TEMPLATE_DATA.templates) || [];
    state.libCounts = state.publishedCounts || data.counts || null;
    state.hubCases = data.hub_cases || null;
    state.sectionCases = data.section_cases || null;
    const cases = data.cases.map((c) => ({ ...c, replies:c.replies.map(r=>({...r})), _hay: arNorm([c.title, c.sectionName,
      ...c.replies.map((r) => r.title + " " + r.body)].join(" ")),
      _tt: tok([c.title, c.sectionName, c.caseLabel || ""].join(" ")),
      _bt: tok(c.replies.map((r) => r.title + " " + r.body + " " + (r.stage || "")).join(" ")) }));
    // legacy wiki templates become one-reply cases
    for (const t of legacy) {
      const secId = t.sec || (t.audience === "captain" ? "w-uncat" : "c-uncat");
      const replies = Object.entries(t.variants || {}).map(([aud, v]) => ({
        id: `${t.id}-${aud}`, kind: t.variants[aud].kind || (aud === "captain" ? "captain" : "rider"), stage: "",
        title: t.title, body: v.body, f: v.f || "", orig: v.orig, fields: v.fields || [], comp: t.comp ? true : null, missing: !!v.missing, prov: v.prov || "src",
        full: true, review: !!v.review, en: v.en || "", enf: v.enf || "",
      }));
      cases.push({ id: t.id, legacy: true, auto: !!t.auto, section: secId, sectionName: "", order: 30, title: t.title,
        caseLabel: t.case || "", replies,
        _hay: arNorm([t.title, t.case, t.section, ...replies.map((r) => r.body)].join(" ")),
        _tt: tok([t.title, t.case, t.section].join(" ")),
        _bt: tok(replies.map((r) => r.body).join(" ")) });
    }
    // كيس في المخزن بنفس id كيس موجود في المكتبة = نفس الكيس، مش كارت تاني.
    // من غير الفلتر ده بيتعمل كارت مكرر، ودمج العيلة بيشيل الاتنين (بالـid) فالكيس يختفي.
    const libIds = new Set(cases.map((c) => c.id));
    // ردود المكتبة نفسها: أي كيس في المخزن ردوده كلها موجودة هنا = درافت قديم ميت
    const libReplyIds = new Set();
    for (const c of cases) for (const r of c.replies || []) libReplyIds.add(r.id);
    state.archivedCases = [];
    for (const c of (state.store.custom || [])) {
      if(c.parentId)continue;
      // مؤرشف = مش في المكتبة، لكن محفوظ في المخزن وبيبان في قايمة «المؤرشف» بس
      if(c.archived){ state.archivedCases.push({ ...c, custom: true }); continue; }
      if(libIds.has(c.id))continue;
      // درافت قديم ردوده كلها في المكتبة = نسخة ميتة: مش كارت، ومش بتتصدّر، ومش بترجّع صوت قديم للايف
      if ((c.replies || []).length && c.replies.every((r) => libReplyIds.has(r.id))) continue;
      if(c.id.startsWith("draftcase-"))c.replies=c.replies.map(r=>({...r,prov:"draft",draft:true,orig:"",review:!state.store.overrides[c.id+"|"+r.id]?.draftApproved}));
      cases.push({ ...c, custom: true, _hay: arNorm([c.title, ...c.replies.map((r) => r.body)].join(" ")),
        _tt: tok(c.title), _bt: tok(c.replies.map((r) => r.body).join(" ")) });
    }
    const lay = state.store.layout || {};
    const moves = lay.moves || {};
    for (const c of cases) { if(LOST_IDS.has(c.id)) c.section="lost"; if (moves[c.id] && !LOST_IDS.has(c.id)) c.section = moves[c.id]; }

    /* ---- كارت واحد لكل حالة: دمج الكيسات اللي اسمها متطابق بعد شيل اللاحقة الوظيفية ---- */
    const SUFFIX = /\s*[-–]\s*(عميل|كابتن|سواق|سائق|إجراء|اجراء|تنبيه)\s*$/;
    const baseTitle = (t) => {
      let x = String(t || "").trim();
      for (let i = 0; i < 3; i++) { const y = x.replace(SUFFIX, "").trim(); if (y === x) break; x = y; }
      return x;
    };
    const KIND_RANK = { rider: 0, captain: 1, notice: 2, staff: 3 };
    const groups = new Map();
    for (const c of cases) {
      const k = LOST_IDS.has(c.id) ? c.id : baseTitle(c.title);
      if (!k) continue;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(c);
    }
    const merged = [];
    const drop = new Set();
    for (const [k, list] of groups) {
      if (list.length < 2) continue;
      const target = list.find((c) => (c.replies || []).some((r) => r.kind === "rider")) || list[0];
      const others = list.filter((c) => c !== target);
      target.replies = (target.replies || []).slice();
      for (const c of others) {
        for (const r of c.replies || []) target.replies.push(r);
        // الكارت الهدف مايتشالش أبدًا، حتى لو فيه نسخة بنفس الـid
        if (c.id !== target.id) drop.add(c.id);
      }
      target.replies.sort((a, b) => (KIND_RANK[a.kind] ?? 1) - (KIND_RANK[b.kind] ?? 1));
      merged.push({ title: k, target: target.id, from: others.map((c) => ({ id: c.id, section: c.section })) });
    }
    if (merged.length) {
      for (let i = cases.length - 1; i >= 0; i--) if (drop.has(cases[i].id)) cases.splice(i, 1);
    }
    // Private authored supplements are attached after the exact-title merge.
    // Their parent/source case IDs never change and they cannot replace policy replies.
    for(const draft of state.store.custom||[]){
      if(!draft.parentId)continue;
      const parent=cases.find(c=>c.id===draft.parentId) || cases.find(c=>merged.some(g=>g.target===c.id && g.from.some(f=>f.id===draft.parentId)));
      if(!parent||parent.internal)continue;
      for(const r of draft.replies||[]){
        const ov=state.store.overrides[parent.id+"|"+r.id];
        parent.replies.push(r.sourceVerified ? {...r,prov:"src",review:!!r.review} : {...r,prov:"draft",draft:true,orig:"",review:!ov?.draftApproved});
      }
    }
    const seenReply = new Set();
    for (const c of cases) {
      c.replies = (c.replies || []).filter((r) => {
        if (seenReply.has(r.id)) return false;
        seenReply.add(r.id);
        return true;
      });
    }
    window.__mergeStats = { groups: merged.length, cardsRemoved: drop.size, merged,
      movedSection: merged.reduce((n, m) => n + m.from.filter((f) => f.section !== (cases.find((c) => c.id === m.target) || {}).section).length, 0) };
    for (const c of cases) {
      const extra = [];
      if (SEEDS[c.id]) extra.push(SEEDS[c.id]);
      for (const r of c.replies || []) if (SEEDS[r.id]) extra.push(SEEDS[r.id]);
      if (extra.length) c._tt = c._tt.concat(tok(extra.join(" ")));
    }
    for (const c of cases) for (const r of c.replies || []) {
      const ov = state.store.overrides[`${c.id}|${r.id}`];
      if (ov && typeof ov.en === "string" && ov.en.trim()) r.en = ov.en;
    }
    for(const c of cases) {
      const g=relatedCases.find(ids=>ids.includes(c.id));
      if(g){
        const extra=cases.filter(x=>g.includes(x.id)).map(x=>x.title).join(" ")+" "+(curatedFamilies.find(x=>x[1].includes(c.id))?.[0]||"");
        c._hay+=" "+arNorm(extra); c._tt.push(...tok(extra));
      }
      for(const r of c.replies){
        const qov=overrideFor(c,r);
        const qnote=qov?.note||"";
        const qq=qaNote(qnote,(qov?.body??r.body)||"");
        const qn=qq.fresh?qq.kind:"";
        if(qn==="QA_FRAGMENT"){r.fragment=true;r.review=true;}
        if(qn==="QA_NEUTRAL_DRAFT"&&qov?.body&&qov?.en){r.prov="draft";r.review=false;r.missing=false;r.enNew=false;}
        if(r.id==="p302-rider-s8"&&qn==="QA_SPLIT"){r.review=false;r.enNew=false;}
        if(qn==="QA_DRAFT_EDITED"){r.prov="draft";r.review=true;}
        if(qn==="QA_SOURCE_CONFIRMED"&&r.orig&&qov?.body&&qov?.en){r.prov="src";r.sourceVerified=true;r.review=false;r.missing=false;}
        if(qn==="QA_OWNER_APPROVED"&&qov?.body&&qov?.en&&!r.missing){r.ownerApproved=true;r.review=false;r.enNew=false;}
        if(qn==="QA_HOLD"){r.qualityHold=qq.text;r.review=true;}
        if(qn==="QA_APPROVED"&&qov?.body&&qov?.en&&!r.missing){r.review=false;r.enNew=false;}
        const activeOverride=overrideFor(c,r);
        // An explicit edited body is authoritative; stale original option texts must not leak into copies.
        if(activeOverride?.body){
          r.comp=null;
          if(activeOverride.en){
            const ar=protectedValues(normName(activeOverride.body)),en=protectedValues(normName(activeOverride.en));
            r.enNew=ar!==en;
          }else if(r.en && protectedValues(normName(activeOverride.body))!==protectedValues(normName(r.en)))r.enNew=true;
        }
        if(!c.custom && !r.missing && !overrideFor(c,r)?.body && r.prov==="src"){
          if(c.legacy || /^p[0-9]/.test(r.id)){
            const prepared=explicitFields(r.body);
            if(prepared!==r.body){
              const female=explicitFields(r.f || r.body);
              if(protectedValues(prepared)!==protectedValues(female)){
                r.gap="راجع اختلاف الحقول بين الصيغتين";r.review=true;
              }
              r.body=prepared;r.f=female;r.needsInput=true;
              if(r.en && protectedValues(r.en)!==protectedValues(prepared))r.enNew=true;
            }
          }
          const core=(r.body||"").split("تشرفنا بخدمتك")[0].trim();
          const links=Array.from((r.orig||"").matchAll(/https:\/\/[^\s<>"]+/g),m=>m[0].replace(/[.،]+$/,""));
          if(/(?:الرابط|الموقع|اليوتيوب) التالي[:.، ]*$/.test(core) && !core.includes("https://")){
            if(links.length===1 && /^https:\/\/(?:www\.youtube\.com|maps\.app\.goo\.gl)\//.test(links[0])){
              for(const key of ["body","f"])if(r[key] && !r[key].includes(links[0]))r[key]=r[key].replace(/التالي[:.، ]*(?=\s*(?:تشرفنا بخدمتك|$))/,"التالي:\n"+links[0]);
            } else { r.review=true;r.gap="الرابط مش موجود في المصدر"; }
          }
          if(/بسبب[،.]|الحظر الـ\s+(?!\d)/.test(core)){
            r.review=true;r.gap="تفاصيل ناقصة في المصدر";
          }
          if(/بسبب[.،: ]*$/.test(core) || /لعدد رحلة[.،]/.test(core)){
            r.review=true;r.gap="راجع السبب أو العدد في المصدر";
          }
          if(/(?:سعداء بتواصلك مع فريق بولت|سعيدين بتواصلك معنا)[.! ]*$/.test(core)){
            r.review=true;r.gap="الرد فيه ترحيب فقط · راجع الأصل";
          }
        }
        if(r.kind==="captain" && /سيتم التواصل مع (?:الكابتن|السائق) للتأكد من وجود المفقودات/.test(r.body||"")){
          r.review=true;r.roleMismatch=true;
        }
        if((!r.stage && c.id==="s7-03") || (c.id==="s4-03" && r.kind==="captain"))r.stage=r.title;
      }
    }
    // A separate stage per same-audience alternative. Use only source excerpts.
    for (const c of cases) {
      const buckets = new Map();
      for (const r of c.replies) {
        const key=JSON.stringify([r.kind,r.stage||""]);
        if(!buckets.has(key))buckets.set(key,[]);
        buckets.get(key).push(r);
      }
      for(const alternatives of buckets.values()){
        if(alternatives.length<2)continue;
        alternatives.forEach((r,index)=>{
          const lines=String(r.body||"").split(/\n/).map(x=>x.trim()).filter(Boolean);
          const lead=lines.find(x=>! /^(حياك الله|معك |شكرًا لتواصلك|سعداء بتواصلك|سعيدين بتواصلك|تشرفنا بخدمتك|فريق بولت)/.test(x)) || "";
          const excerpt=lead.length>62 ? lead.slice(0,62).replace(/\s+\S*$/,"")+"…" : lead;
          const summary=r.gap || excerpt || r.title || r.id;
          r.stage=[r.stage,String(index+1),summary].filter(Boolean).join(" · ");
          r.alternative=true;
        });
      }
    }
    // Identical source, all language variants, and no private edits: retain the duplicate in the archive.
    const duplicateA=cases.find(c=>c.id==="p435"), duplicateB=cases.find(c=>c.id==="p164");
    if(duplicateA&&duplicateB){
      const a=duplicateA.replies[0],b=duplicateB.replies[0];
      if(a&&b){
        const aEdit=overrideFor(duplicateA,a),bEdit=overrideFor(duplicateB,b);
        const effective=(r,ov)=>[r.orig,ov?.body??r.body,ov?.body?applyGender(ov.body,"f"):r.f,
          ov?.en??r.en,ov?.en??r.enf,r.kind,r.review,r.missing,r.enNew,r.qualityHold,ov?.note||"",
          JSON.stringify(r.fields||[])].map(v=>String(v??"").replace(/\s+/g," ").trim());
        if(JSON.stringify(effective(a,aEdit))===JSON.stringify(effective(b,bEdit)))b.fragment=true;
      }
    }
    const badParty=cases.find(c=>c.id==="p642")?.replies.find(r=>r.id==="p642-captain");
    if(badParty){badParty.review=true;badParty.roleMismatch=true;}
    // Deterministic bilingual QA on every current reply; never rewrite policy or infer missing numbers.
    for(const c of cases)for(const r of c.replies){
      if(c.internal||r.kind==="staff"||r.fragment)continue;
      const ov=overrideFor(c,r),ar=String(ov?.body??r.body??""),en=String(ov?.en??r.en??"");
      const nums=numericSignature(ar),enNums=numericSignature(en);
      r.auditNumbers=!!(ar.trim()&&en.trim()&&JSON.stringify(nums)!==JSON.stringify(enNums));
      if(r.auditNumbers)r.enNew=true;
      const original=String(r.orig||""),sourceNums=numericSignature(original);
      r.auditSourceNumbers=!!(r.prov==="src"&&original.trim()&&nums.some(n=>!sourceNums.includes(n)));
      const female=String(ov?.f??(ov?.body?applyGender(ov.body,"f"):r.f||ar));
      const enf=String(ov?.enf??(ov?.en||r.enf||en));
      r.auditGenderNumbers=protectedValues(ar)!==protectedValues(female) ||
        (!!enf.trim()&&protectedValues(female)!==protectedValues(enf));
      r.auditGenderReview=!verifiedFemale(c,r,"ar") || (!!en.trim()&&!verifiedFemale(c,r,"en"));
      if(r.auditGenderNumbers)r.review=true;
    }
    // A family is one navigable case. Keep source sections on members for provenance,
    // but route the dashboard through the first existing source case's section.
    const byId=new Map(cases.map(c=>[c.id,c]));
    for(const ids of relatedCases){
      const members=ids.map(id=>byId.get(id)).filter(Boolean);
      if(members.length<2)continue;
      const primary=members[0];
      for(const c of members){
        if(!!c.internal!==!!primary.internal)continue;
        c.sourceSection=c.section;
        c.section=primary.section;
      }
    }
    for (const c of cases) {
      if (CASE_SECTION_MOVE[c.id]) c.section = CASE_SECTION_MOVE[c.id];
      if (CASE_TITLE[c.id]) c.title = CASE_TITLE[c.id];
    }
    state.cases = cases;
    let secs = data.sections.map((s) => ({ ...s }));
    for (const s of LEGACY_SECTIONS) {
      const n = cases.filter((c) => c.section === s.id).length;
      if (n) secs.push({ ...s, count: n });
    }
    const customN = cases.filter((c) => c.custom && c.section==="custom").length;
    if (customN) secs.push({ id: "custom", name: "تمبلتاتي", desc: "التمبلتات اللي أضفتها بنفسك", order: 40, hub: "hub-customers", count: customN });
    const hidden = lay.hidden || [], names = lay.names || {};
    secs = secs.filter((s) => !hidden.includes(s.id)).map((s) => ({ ...s, name: names[s.id] || s.name }));
    for (const cs of (lay.sections || [])) {
      secs.push({ id: cs.id, name: names[cs.id] || cs.name, hub: cs.hub, desc: "", order: 90, customSection: true });
    }
    for (const s of secs) s.count = groupedCases(cases.filter((c) => c.section === s.id)).length;
    for (const c of cases) {
      const s = secs.find((x) => x.id === c.section);
      if (s) c.sectionName = s.name;
    }
    for(const sc of secs)if(Object.hasOwn(lay.descriptions||{},sc.id))sc.desc=lay.descriptions[sc.id];
    const ordered=secs.sort((a,b)=>a.order-b.order);
    state.sections=[...new Set(ordered.map(x=>x.hub))].flatMap(h=>ranked(ordered.filter(x=>x.hub===h),lay.sectionOrder?.[h]||SECTION_ORDER[h],x=>x.id));
    state.sections.forEach((sc,index)=>{sc.order=index;});
    /* أسماء المداخل وترتيبها من الداتا نفسها زي اللي على اللينك المنشور
       («سيفيتي / العملاء / مفقودات / دعم الكباتن») — مفيش إعادة تسمية ولا ترتيب مختلف. */
    const hubRank = (h) => { const i = HUB_ORDER.indexOf(h.id); return i < 0 ? 99 : i; };
    state.hubs = (data.hubs || []).map(h=>({...h,name:h.name==="سيفيتي"?"السلامة":h.name})).sort((a, b) => hubRank(a) - hubRank(b) || (a.order || 0) - (b.order || 0));
    for (const c of cases) {
      const en = c.replies.map(r => [r.en,r.enf,overrideFor(c,r)?.body].filter(Boolean).join(" ")).join(" ");
      c._hay += " " + arNorm(en);
      c._bt = tok(c.replies.map(r=>[r.title,r.body,r.stage].join(" ")).join(" ")+" "+en);
    }
    buildDocFreq(cases);
    const select=$("#filter-hub"), before=select.value;
    select.replaceChildren(new Option("كل الأقسام",""),...state.hubs.map(h=>new Option(h.name,h.id)));
    select.value=state.hubs.some(h=>h.id===before)?before:"";
    const catSel = $("#ed-cat");
    if (catSel) {
      catSel.innerHTML = state.hubs.map((h) => `<optgroup label="${esc(h.name)}">` +
        state.sections.filter((x) => x.hub === h.id).map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("") +
        "</optgroup>").join("");
    }

    /* تسمية واحدة لكل رقم: عائلة / كيس / رد. أرقام المكتبة هي المرجع، وإضافات أحمد تظهر لوحدها. */
    const famN = groupedCases(cases.filter((c) => !c.custom)).length;
    const ownN = cases.filter((c) => c.custom).length;
    const libC = Number(state.libCounts?.cases) || (cases.length - ownN);
    const libR = libraryReplyTotal();
    const bc = $("#brand-count");
    bc.textContent = fmtNum(famN) + " عائلة · " + fmtNum(libC) + " كيس · " + fmtNum(libR) + " رد"
      + (ownN ? " · +" + fmtNum(ownN) + " كيس من عندك" : "");
    bc.title = "عائلة = حالة واحدة ممكن يكون لها أكتر من نسخة (راكب/كابتن) · كيس = الحالة زي ما هي في المكتبة · رد = نص رد واحد"
      + (ownN ? " · +" + fmtNum(ownN) + " كيس من عندك زيادة على المكتبة، مش محسوبين في " + fmtNum(libC) : "");
    renderProvCount();
  }


  /* فحص واحد للمراجعة: نفس الشرط بيحسب رقم الهيدر وشريحة مكتب المراجعة، عشان مايبقوش رقمين. */
  function reviewReply(c, r) {
    const ov = overrideFor(c, r);
    const q = qaNote(ov?.note || "", (ov?.body ?? r.body) || "");
    const approved = q.fresh && /^(QA_FIXED|QA_SOURCE_CONFIRMED|QA_APPROVED|QA_OWNER_APPROVED|QA_NEUTRAL_DRAFT|QA_SPLIT)$/.test(q.kind);
    /* «معدّل» يعني محتاج مراجعة — إلا لو أحدث نوت موافقة على النص الحالي بالظبط.
       enNew كمان بيتقفل بموافقة موقّعة على النص الحالي: علامة بتتقفل بالمراجعة، مش بمسح جماعي. */
    return !!(r.review || (r.enNew && !approved) || (r.prov === "edit" && !approved) || (ov?.body && !approved && !ov.draftApproved));
  }
  function libraryReplyTotal() {
    return Number(state.libCounts?.replies) || (state.cases || []).filter((c) => !c.custom).reduce((n, c) => n + (c.replies || []).length, 0);
  }
  function reviewQueueCount() {
    let n = 0;
    for (const c of state.cases || []) for (const r of c.replies || []) {
      if (r.fragment) continue;
      if (reviewReply(c, r)) n++;
    }
    return n;
  }
  /* الرد اللي علامته جاية من بيانات المكتبة نفسها (`review: true`، ردود draft-*)
     الداشبورد مش قادر يشيلها — دي محتاجة قرار صاحب المكتبة، مش مراجعة نص. */
  function needsOwnerDecision(r) { return !!(r && r.review === true); }
  function reviewQueueSplit() {
    let mine = 0, decision = 0;
    for (const c of state.cases || []) for (const r of c.replies || []) {
      if (r.fragment) continue;
      if (!reviewReply(c, r)) continue;
      if (needsOwnerDecision(r)) decision++; else mine++;
    }
    return { mine, decision };
  }
  function renderProvCount() {
    const el = $("#prov-count");
    if (!el) return;
    let src = 0, ours = 0, edit = 0, miss = 0;
    for (const c of state.cases || []) {
      if (c.custom) continue; /* إضافاتك بتتحسب لوحدها في العنوان */
      for (const r of c.replies || []) {
        if(r.fragment)continue;
        if (r.prov === "ours" || r.prov==="draft" || r.prov==="new") ours++; else if (r.prov === "edit") edit++; else src++;
        const hasText = !!String(overrideFor(c,r)?.body ?? (r.body || r.f || "")).trim();
        if (r.missing && !hasText) miss++;
      }
    }
    const rest = Math.max(libraryReplyTotal() - (src + ours + edit), 0);
    const split = reviewQueueSplit();
    el.textContent = `من ملفك ${fmtNum(src)} · من عندنا ${fmtNum(ours)} · معدّل ${fmtNum(edit)}`
      + (rest ? ` · بدون مصدر ${fmtNum(rest)}` : "")
      + ` · محتاج مراجعتك ${fmtNum(split.mine)}`
      + (split.decision ? ` · محتاجين قرار أحمد ${fmtNum(split.decision)}` : "")
      + (miss ? ` · ناقص نص ${fmtNum(miss)}` : "");
    el.title = "من ملفك = من ملف ردود السلامة · من عندنا = كتبناها · معدّل = عدّلتها · محتاج مراجعتك = ردود تقدر تقررها من الداشبورد · محتاجين قرار أحمد = ردود علامة review جاية من بيانات المكتبة نفسها، وتعديل الداشبورد مش بيشيلها — أما enNew فيتقفل بموافقة موقّعة بعد مراجعة اللغتين";
  }
  /* ---------- views ---------- */
  function showView(name) {
    state.view = name;
    for (const id of ["home", "hub", "section", "tpl", "search", "archived"]) {
      const el = $("#view-" + id);
      if (el) el.hidden = id !== name;
    }
    document.body.classList.toggle("in-case", name === "tpl"); /* صفحة الكيس: من غير شريط بحث فوق، الرد هو اللي يبان */
    if(name==="home")reviewDesk();
    renderWorkspaceNav();
    window.scrollTo({ top: 0 });
  }

  const navExpanded=new Set(),navClosed=new Set();
  let arrangingSections=false;
  function renderWorkspaceNav(){
    const nav=$("#workspace-nav");if(!nav)return;
    const panel=nav.parentElement, scroll=panel.scrollTop;nav.replaceChildren();
    const toggle=$("#nav-toggle");const folded=localStorage.getItem("bt-nav-folded")==="1";
    panel.classList.toggle("nav-folded",folded);panel.parentElement.classList.toggle("workspace-folded",folded);
    toggle.textContent=folded?"فتح القائمة":"طي القائمة";toggle.setAttribute("aria-expanded",String(!folded));
    toggle.onclick=()=>{localStorage.setItem("bt-nav-folded",folded?"0":"1");renderWorkspaceNav()};
    const home=document.createElement("button");home.className="nav-home";home.textContent="مكتبة الحالات";home.onclick=()=>{state.kase=null;state.hub=null;state.section=null;showView("home")};home.setAttribute("aria-current",state.view==="home"?"page":"false");nav.append(home);
    const actual=state.view==="tpl"?state.sections.find(s=>s.id===state.kase?.section):null;
    const currentHub=actual?.hub||state.hub,currentSec=actual?.id||state.section;
    if(state.role==="owner")nav.append(arrangeButton("ترتيب الأقسام",arrangingSections,()=>{arrangingSections=!arrangingSections;renderWorkspaceNav()}));
    const brandHome=document.querySelector("#brand-home");
    if(brandHome&&!brandHome.dataset.wired){brandHome.dataset.wired="1";brandHome.onclick=()=>{state.kase=null;state.hub=null;state.section=null;state.q="";showView("home")};}
    for(const h of state.hubs){
      const details=document.createElement("details");details.open=(!navClosed.has(h.id)&&h.id===currentHub)||navExpanded.has(h.id)||arrangingSections;
      details.ontoggle=()=>{if(details.open){navExpanded.add(h.id);navClosed.delete(h.id)}else{navExpanded.delete(h.id);navClosed.add(h.id)}};
      const summary=document.createElement("summary");summary.textContent=h.name;
      const count=document.createElement("span");count.textContent=fmtNum(hubCount(h));count.title=fmtNum(hubCount(h))+" عائلة · "+fmtNum(hubCaseCount(h))+" كيس";summary.append(count);details.append(summary);
      const secs=ranked(state.sections.filter(s=>s.hub===h.id&&(s.count>0||s.customSection)),state.store.layout?.sectionOrder?.[h.id],x=>x.id);
      for(const [index,sc] of secs.entries()){
        const b=document.createElement("button");b.className="nav-section";b.textContent=sc.name;b.title=sc.desc||sc.name;
        if(currentSec===sc.id && ["section","tpl"].includes(state.view))b.setAttribute("aria-current","page");
        b.onclick=()=>{navClosed.delete(sc.id);openSection(sc.id)};
        const row=document.createElement("div");row.className="nav-section-row";row.append(b);
        const expanded=navExpanded.has(sc.id)||currentSec===sc.id&&!navClosed.has(sc.id);
        if(arrangingSections)row.append(orderControls(secs,index,x=>x.id,"sectionOrder",h.id,()=>{renderWorkspaceNav();if(state.view==="hub")renderHub()}));
        else {
          const expand=document.createElement("button");expand.className="nav-expand";expand.textContent=expanded?"−":"+";
          expand.setAttribute("aria-label","حالات "+sc.name);expand.setAttribute("aria-expanded",String(expanded));
          expand.onclick=()=>{if(expanded){navExpanded.delete(sc.id);navClosed.add(sc.id)}else{navExpanded.add(sc.id);navClosed.delete(sc.id)}renderWorkspaceNav()};row.append(expand);
        }
        details.append(row);
        if(!arrangingSections&&expanded){
          const sub=document.createElement("div");sub.className="nav-cases";
          for(const c of ranked(groupedCases(state.cases.filter(x=>x.section===sc.id)),state.store.layout?.caseOrder?.[sc.id],familyKey)){
            const item=document.createElement("button");item.className="nav-case";item.textContent=displayCaseTitle(c);item.title=c.title;
            if(state.view==="tpl"&&state.kase&&familyKey(state.kase)===familyKey(c))item.setAttribute("aria-current","page");
            item.onclick=()=>{state.section=sc.id;state.hub=h.id;state.view="section";openCase(c.id)};sub.append(item);
          }details.append(sub)
        }
      }
      nav.append(details);
    }
    panel.scrollTop=scroll;
  }
  function libCasesOnly() { return (state.cases || []).filter((c) => !c.custom); }
  function ownCasesIn(sectionId) { return (state.cases || []).filter((c) => c.custom && (sectionId == null || c.section === sectionId)).length; }
  function hubCount(h) {
    return groupedCases(libCasesOnly().filter(c=>state.sections.some(s=>s.id===c.section && s.hub===h.id))).length;
  }
  function hubCaseCount(h) {
    if (state.hubCases && Number.isFinite(state.hubCases[h.id])) return state.hubCases[h.id];
    return libCasesOnly().filter(c=>state.sections.some(s=>s.id===c.section && s.hub===h.id)).length;
  }

  function cardEl(name, desc, count, onClick, icon, cases, own) {
    const b = document.createElement("button");
    b.className = "card";
    b.type = "button";
    const num = (cases == null ? fmtNum(count) + " عائلة" : fmtNum(count) + " عائلة · " + fmtNum(cases) + " كيس")
      + (own ? " · +" + fmtNum(own) + " من عندك" : "");
    b.innerHTML = `<span class="card-icon">${icon}</span>
      <span class="card-body"><span class="card-name">${esc(name)}</span><span class="card-desc">${esc(desc || "")}</span></span>
      <span class="card-count">${num}</span><span class="card-arrow">←</span>`;
    b.onclick = onClick;
    return b;
  }

  const ICONS = {
    "hub-safety": '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6l7-3z"/><path d="M12 8v5M12 16h.01"/></svg>',
    "hub-customers": '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c1.4-3.6 4.2-5.4 7.5-5.4S18.1 16.4 19.5 20"/></svg>',
    "hub-lost": '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 8h16v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    "hub-captains": '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5 17h14l-1.6-6.4A3 3 0 0 0 14.5 8h-5a3 3 0 0 0-2.9 2.6L5 17z"/><circle cx="8" cy="19" r="1.4"/><circle cx="16" cy="19" r="1.4"/></svg>',
    default: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  };

  // Exact, source-verified matches only. Never send template content to a model.
  function localTranslation(source, direction, kind, variant="m") {
    const normalized = value => latinDigits(String(value||"")).trim();
    const input=normalized(source), matches=new Set();
    if(!input || !["en","ar"].includes(direction))return "";
    for(const c of state.cases||[])for(const r of c.replies||[]){
      if(c.internal||r.kind!==kind||r.prov!=="src"||r.review||r.enNew||r.missing||r.fragment||r.comp||r.qualityHold||r.gap||overrideFor(c,r))continue;
      for(const [ar,en] of (variant==="f"?[[verifiedFemale(c,r,"ar"),verifiedFemale(c,r,"en")]]:[[r.body,r.en]])){
        const a=normalized(ar),e=normalized(en);
        if(!a||!e||protectedValues(a)!==protectedValues(e))continue;
        if(direction==="en"&&a===input)matches.add(e);
        if(direction==="ar"&&e===input)matches.add(a);
      }
    }
    return matches.size===1?[...matches][0]:"";
  }

  const pendingTranslations = new Map();
  const draftMemory = new Map();
  function translationDesk(rows) {
    const host=$("#translation-desk");
    host.replaceChildren();
    const eligible=rows.filter(({c,r})=>!r.review && !r.enNew && !r.comp && !r.missing && !c.custom && !r.enf &&
      r.prov==="src" && ["rider","captain"].includes(r.kind) && !overrideFor(c,r)?.body &&
      r.body?.trim() && r.body.length<=4000 && (c.id+"|"+r.id).length<=80);
    const make=(parent,tag,label,cls)=>{
      const el=document.createElement(tag);el.textContent=label;
      if(cls)el.className=cls;
      parent.append(el);return el;
    };
    host.hidden=!eligible.length; /* مفيش شرط صفري على الشاشة */
    const launch=make(host,"button","مراجعة الترجمة جنب الأصل · "+fmtNum(eligible.length),"btn btn-quiet btn-sm");
    launch.disabled=!eligible.length;
    let page=0,busy=false;
    const panel=make(host,"div","","translations");panel.hidden=true;
    const memory=draftMemory;
    function draw(){
      panel.replaceChildren();
      const slice=eligible.slice(page,page+6);
      make(panel,"p","من "+(page+1)+" إلى "+(page+slice.length)+" · الترجمة مسودة. راجع الشروط والإجراء والأرقام قبل الاعتماد.");
      const entries=slice.map(({c,r})=>{
        const box=make(panel,"article","","translate-row");
        const key=c.id+"|"+r.id,source=latinDigits(r.body.trim());
        make(box,"strong",[c.title,ROLE_LABEL[r.kind],r.stage,r.id].filter(Boolean).join(" · "));
        const pair=make(box,"div","","reply-pair");
        make(pair,"div",source,"reply");
        const area=make(pair,"textarea","","reply");
        area.setAttribute("aria-label","ترجمة "+r.id);area.dir="ltr";area.rows=6;
        area.value=memory.get(key)?.source===source?memory.get(key).text:"";
        const label=make(box,"label","راجعت المعنى والإجراء ");
        const check=document.createElement("input");check.type="checkbox";label.prepend(check);
        area.oninput=()=>{memory.set(key,{source,text:area.value});check.checked=false};
        return {key,source,area,check,kind:r.kind};
      });
      const nav=make(panel,"div","","block-actions");
      const back=make(nav,"button","السابق","btn btn-quiet btn-sm");
      const next=make(nav,"button","التالي","btn btn-quiet btn-sm");
      back.disabled=page===0;next.disabled=page+6>=eligible.length;
      back.onclick=()=>{if(!busy){page-=6;draw()}};
      next.onclick=()=>{if(!busy){page+=6;draw()}};
      const draft=make(nav,"button","اقترح من المكتبة · المطابق فقط","btn btn-quiet btn-sm");
      const save=make(nav,"button","حفظ المحدد فقط","btn btn-primary btn-sm");
      const status=make(panel,"p","");status.setAttribute("role","status");
      draft.onclick=async()=>{
        if(busy)return;
        busy=true;draft.disabled=true;
        let count=0;
        try{
          for(const {area,source,key,check,kind} of entries){
            if(!panel.isConnected || panel.hidden)break;
            if(area.value.trim())continue;
            status.textContent="جاري الترجمة…";
            const en=localTranslation(source,"en",kind);
            if(!area.value.trim() && en && protectedValues(source)===protectedValues(en)){
              area.value=en;memory.set(key,{source,text:en});check.checked=false;count++;
            }
          }
          status.textContent="مسودات من مصدر مطابق · "+count+" · الباقي يحتاج ترجمة يدوية.";
        }catch{status.textContent="تعذّر البحث المحلي. المسودات السابقة محفوظة في الصفحة."}
        finally{busy=false;draft.disabled=false}
      };
      save.onclick=async()=>{
        if(busy)return;
        const selected=entries.filter(e=>e.check.checked);
        if(!selected.length){status.textContent="حدّد الردود اللي راجعتها الأول";return}
        const updates={};
        for(const {key,area,source} of selected){
          const en=latinDigits(area.value).trim();
          if(!/[a-z]/i.test(en)||en.length>8000||protectedValues(source)!==protectedValues(en)){
            status.textContent="راجع النص والأرقام والحقول في "+key;area.focus();return;
          }
          updates[key]={...state.store.overrides[key],en,at:new Date().toISOString(),by:state.role};
        }
        busy=true;save.disabled=true;
        const before=state.store.overrides;
        try{
          const fresh=await api("/api/store");
          if((fresh.updated||null)!==(state.store.updated||null)){status.textContent="المكتبة اتغيّرت، حدّث الصفحة قبل الحفظ";return}
          state.store.overrides={...before,...updates};
          await persist();
          for(const [key,v] of Object.entries(updates)){
            if(state.store.overrides[key]?.en!==v.en)throw Error("translation not saved");
          }
          for(const e of selected)memory.delete(e.key);buildIndex();renderCards();toast("تم حفظ الترجمات · "+selected.length);
        }catch(e){state.store.overrides=before;status.textContent=saveErrorText(e)}
        finally{busy=false;save.disabled=false}
      };
    }
    launch.onclick=()=>{panel.hidden=!panel.hidden;if(!panel.hidden&&!panel.childNodes.length)draw()};
  }

  function getUsage(){try{const v=JSON.parse(localStorage.getItem("bt-usage-v1")||"{}");return v&&typeof v==="object"&&!Array.isArray(v)?v:{}}catch{return {}}}
  function renderQuickAccess(){
    const host=$("#quick-access");if(!host)return;
    const usage=getUsage(),cases=groupedCases(state.cases.filter(c=>!c.internal));
    const favorite=cases.filter(c=>usage[familyKey(c)]?.fav);
    const recent=cases.filter(c=>usage[familyKey(c)]?.lastCopy>0).sort((a,b)=>usage[familyKey(b)].lastCopy-usage[familyKey(a)].lastCopy);
    host.replaceChildren();host.hidden=!favorite.length&&!recent.length;
    for(const [title,items] of [["المفضلة",favorite],["آخر الردود المنسوخة",recent]]){
      if(!items.length)continue;
      const group=document.createElement("section"),h=document.createElement("h2");h.textContent=title;group.append(h);
      for(const c of items.slice(0,6)){const b=document.createElement("button");b.type="button";b.className="quick-case";b.textContent=displayCaseTitle(c);b.onclick=()=>openCase(c.id);group.append(b)}
      host.append(group);
    }
  }
  function setUsage(v){try{localStorage.setItem("bt-usage-v1",JSON.stringify(v))}catch{}}
  function reviewDesk() {
    renderQuickAccess();
    const groups = new Map(["محتاج مصدر","محتاج مراجعة","ناقص إنجليزي","راجع تصنيف المفقودات","من غير قسم","أجزاء مكررة من المصدر","اختلاف الأرقام بين اللغات","مراجعة صيغة المؤنث","مراجعة الأرقام مع الأصل","طرف واحد فقط","المفضلة","الأكثر استخدامًا"].map(k=>[k,[]]));
    const sections = new Set(state.sections.map(s=>s.id));
    let count=0;
    for (const c of state.cases) {
      const hub=state.sections.find(s=>s.id===c.section)?.hub;
      if(hub!=="hub-lost" && /مفقود|غرض متروك|العثور على الغرض/.test(c.title+" "+c.sectionName)) groups.get("راجع تصنيف المفقودات").push({c});
      if (!sections.has(c.section)) groups.get("من غير قسم").push({c});
      for (const r of c.replies) {
        if(r.fragment){groups.get("أجزاء مكررة من المصدر").push({c,r});continue;}
        count++;
        const ov=overrideFor(c,r);
        if (!(ov?.body ?? r.body ?? "").trim() || (r.missing && !ov?.body) || r.prov==="ours") groups.get("محتاج مصدر").push({c,r});
        if (reviewReply(c,r)) groups.get("محتاج مراجعة").push({c,r});
        if (!c.internal && r.kind!=="staff" && !(ov?.en || r.en || "").trim()) groups.get("ناقص إنجليزي").push({c,r});
        if(r.auditNumbers||r.auditGenderNumbers)groups.get("اختلاف الأرقام بين اللغات").push({c,r});
        if(r.auditGenderReview)groups.get("مراجعة صيغة المؤنث").push({c,r});
        if(r.auditSourceNumbers)groups.get("مراجعة الأرقام مع الأصل").push({c,r});
      }
    }
    const usage=getUsage();
    for(const c of groupedCases(state.cases.filter(x=>!x.internal))){
      const kinds=new Set(viewRoutes(c).filter(x=>!x.r.fragment&&!x.r.missing).map(x=>x.r.kind));
      if(kinds.has("rider")!==kinds.has("captain"))groups.get("طرف واحد فقط").push({c});
      if(usage[familyKey(c)]?.fav)groups.get("المفضلة").push({c});
      if(usage[familyKey(c)]?.copies>0)groups.get("الأكثر استخدامًا").push({c});
    }
    groups.get("الأكثر استخدامًا").sort((a,b)=>(usage[familyKey(b.c)]?.copies||0)-(usage[familyKey(a.c)]?.copies||0));
    $("#desk-total").textContent = fmtNum(libraryReplyTotal())+" رد في المكتبة · الفئات ممكن تتداخل";
    translationDesk(groups.get("ناقص إنجليزي"));
    const checks=$("#checks"), list=$("#check-list");
    checks.replaceChildren(); list.replaceChildren();
    for (const [label, rows] of groups) {
      if (!rows.length) continue; /* الشرائح الصفرية كانت بتاخد نص الشاشة */
      const b=document.createElement("button");
      b.type="button"; b.disabled=!rows.length;
      b.textContent=label+"  ·  "+fmtNum(rows.length);
      b.setAttribute("aria-pressed","false");
      b.onclick=()=>{
        const show=b.getAttribute("aria-pressed")!=="true";
        for(const item of checks.children) item.setAttribute("aria-pressed","false");
        b.setAttribute("aria-pressed",String(show));
        list.replaceChildren();
        if(!show) return;
        for(const {c,r} of rows) {
          const row=document.createElement("button");
          row.textContent=[c.sectionName,c.title,r?.title!==c.title?r?.title:"",r?.id].filter(Boolean).join("  /  ");
          row.onclick=()=>{
            if(r) state.kind=r.kind;
            openCase(c.id);
            if(r) {
              state.stage=r.stage || ""; pickReply(); renderStages(); renderFields(); renderComp(); renderReply();
              const index=replyOrder(c).indexOf(r);
              $("#reply-list").children[index]?.scrollIntoView?.({block:"nearest"});
            }
          };
          list.append(row);
        }
      };
      checks.append(b);
    }
  }

  function renderCards() {
    reviewDesk();renderWorkspaceNav();updateArchivedBadge();
    const wrap = $("#cards");
    wrap.innerHTML = "";
    for (const h of state.hubs) {
      wrap.appendChild(cardEl(h.name, h.desc, hubCount(h), () => openHub(h.id), ICONS[h.id] || ICONS.default, hubCaseCount(h), libCasesOnly().filter(c=>state.sections.some(s=>s.id===c.section && s.hub===h.id)&&c.custom).length));
    }
  }

  function openHub(id) {
    state.hub = id;
    state.q = "";
    $("#search").value = "";
    $("#search-clear").hidden = true;
    renderHub();
    showView("hub");
  }

  function renderHub() {
    const h = state.hubs.find((x) => x.id === state.hub) || { name: "—", desc: "" };
    $("#hub-title").textContent = h.name;
    $("#hub-sub").textContent = h.desc || "";
    const wrap = $("#hub-cards");
    wrap.innerHTML = "";
    if(h.id==="hub-lost"){
      const all=cardEl("المفقودات في كل الأقسام","ابحث في حالات الركاب والكباتن والسلامة كمان",0,()=>{
        $("#filter-hub").value="";$("#filter-kind").value="";$("#filter-en").checked=false;$("#filter-status").value="";
        const input=$("#global-search"); input.value="مفقودات";
        input.dispatchEvent(new Event("input",{bubbles:true}));
      }, ICONS.default);
      all.querySelector(".card-count")?.remove();
      wrap.appendChild(all);
    }
    const secs = ranked(state.sections.filter((s) => s.hub === h.id && (s.count > 0 || s.customSection)),state.store.layout?.sectionOrder?.[h.id],x=>x.id);
    for (const sc of secs) {
      const inSec = (state.sectionCases && Number.isFinite(state.sectionCases[sc.id])) ? state.sectionCases[sc.id] : libCasesOnly().filter((c) => c.section === sc.id).length;
      wrap.appendChild(cardEl(sc.name, sc.desc || "", sc.count, () => openSection(sc.id), ICONS.default, inSec, ownCasesIn(sc.id)));
    }
    if (!secs.length) wrap.innerHTML = '<div class="list-empty">مفيش سيكشنات في القسم ده. أقسام المكتبة بتيجي من ملف المكتبة نفسه، وتقدر تضيف قسم جديد بزر «+ قسم جديد» فوق على اليمين وتبني فيه كيس برد جديد.</div>';
  }

  function openSection(id) {
    state.section = id;
    const sec = state.sections.find((x) => x.id === id);
    if (sec && sec.hub) state.hub = sec.hub;
    const hub = state.hubs.find((h) => h.id === state.hub);
    $("#back-hub-name").textContent = hub ? hub.name : "رجوع";
    state.q = "";
    $("#search").value = "";
    $("#search-clear").hidden = true;
    renderSection();
    showView("section");
  }

  function renderSection() {
    const s = state.section === "all" ? { name: "كل الكيسات", desc: "كل الأقسام" }
      : state.sections.find((x) => x.id === state.section) || { name: "—" };
    $("#sec-title").textContent = s.name;
    $("#sec-sub").textContent = s.desc || "";
    const items = visibleCases();
    $("#sec-count").textContent = fmtNum(groupedCases(items.filter((c) => !c.custom)).length) + " عائلة"
      + (ownCasesIn(state.section) ? " · +" + fmtNum(ownCasesIn(state.section)) + " من عندك" : "");
    $("#sec-count").title = "عائلة = حالة واحدة · الكيسات: " + fmtNum(items.filter((c) => !c.custom).length) + " من المكتبة"
      + (ownCasesIn(state.section) ? " + " + fmtNum(ownCasesIn(state.section)) + " من عندك" : "");
    renderList(items);
  }

  let DOCFREQ = new Map(), DOCN = 0;
  function buildDocFreq(cases) {
    DOCFREQ = new Map(); DOCN = cases.length || 1;
    for (const c of cases) {
      const uniq = new Set([...(c._tt || []), ...(c._bt || [])]);
      for (const w of uniq) DOCFREQ.set(w, (DOCFREQ.get(w) || 0) + 1);
    }
  }
  /* الكلمة النادرة تفرق أكتر من الكلمة المنتشرة */
  function idfW(w) {
    const df = DOCFREQ.get(w) || 0;
    if (!df) return 1;
    const r = Math.log((DOCN + 1) / (1 + df)) / Math.log(DOCN + 1);
    return 1 + 1.4 * Math.max(0, Math.min(1, r));
  }

  function scoreCase(c, qtoks) {
    let total = 0, matched = 0;
    for (const q of qtoks) {
      let best = 0;
      for (const [words, weight] of [[c._tt, 2.4], [c._bt, 1]]) {
        for (const w of words) {
          let sc = 0;
          const short = Math.min(w.length, q.length);
          if (w === q) sc = 3;
          else if (short >= 3 && (w.startsWith(q) || q.startsWith(w))) sc = 2.2;
          else if (short >= 3 && (w.includes(q) || q.includes(w))) sc = 1.7;
          else if (q.length >= 4 && w.length >= 3 && lev(q, w) <= 1) sc = 1.3;
          if (sc * weight > best) best = sc * weight;
        }
      }
      if (!best) { if (q.length < 3) return 0; continue; }
      matched++;
      total += best * idfW(q);
    }
    /* لو نص الرسالة طويل، مش لازم كل كلمة تتطابق — الأغلبية تكفي */
    const need = qtoks.length <= 2 ? qtoks.length : Math.max(2, Math.ceil(qtoks.length * 0.4));
    return matched >= need ? total * (1 + matched / qtoks.length) : 0;
  }

  /* مفيش نتيجة؟ منرجعش «مفيش» — بنجيب أقرب ٣ حالات بمطابقة مخففة. */
  function nearestCases(items, qtoks, n = 3) {
    if (!items.length || !qtoks.length) return [];
    const relaxed = items.map((c) => {
      let s = 0;
      for (const q of qtoks) {
        for (const [words, weight] of [[c._tt, 2.4], [c._bt, 1]]) {
          for (const w of words) {
            const short = Math.min(w.length, q.length);
            if (short >= 3 && (w.includes(q) || q.includes(w) || lev(q, w) <= 2)) { s += weight; break; }
          }
        }
      }
      return { c, s };
    }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
    return relaxed.slice(0, n).map((x) => x.c);
  }

  /* بنسيب أقرب نتائج بس: اللي سكوره أقل من 35% من أحسن نتيجة ضوضاء */
  function trimScored(list) {
    if (!list.length) return list;
    const best = list[0].s;
    return list.filter((x) => x.s >= best * 0.35);
  }

  function visibleCases() {
    let items = state.section === "all" ? state.cases : state.cases.filter((c) => c.section === state.section);
    if (state.q) {
      const q = tok(state.q);
      if (q.length) {
        const hits = trimScored(items.map((c) => ({ c, s: scoreCase(c, q) }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s))
          .map((x) => x.c);
        items = hits.length ? hits : nearestCases(items, q, 3);
      }
    }
    if (!state.q) items=ranked(items,state.store.layout?.caseOrder?.[state.section],c=>familyKey(c));
    return items;
  }

  function sectionNameOf(c) {
    return c.sectionName || ((state.sections.find((s) => s.id === c.section) || {}).name || "");
  }

  function rowEl(c, withSection) {
    const members=familyMembers(c);
    const linked=viewRoutes(c).map(x=>x.r).filter(r=>!r.fragment);
    const kinds = [...new Set(linked.map((r) => r.kind))];
    const stages = [...new Set(linked.filter(r=>r.kind==="captain").map(r=>r.stage||r.title).filter(Boolean))];
    const review = linked.some((r) => r.review);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "row";
    b.innerHTML = `<span class="r-title">${withSection ? `<span class="r-sec">${esc(sectionNameOf(c))}</span> ` : ""}${esc(displayCaseTitle(c))}${members.length===1 && c.caseLabel && c.caseLabel.length<120 && !/^عودة\s*[-–]\s*القائمة الرئيسية$/.test(c.caseLabel.trim()) ? ` <span class="r-case">${esc(c.caseLabel)}</span>` : ""}</span>
      <span class="r-badges">${kinds.map((k) => `<span class="kbadge k-${k}">${esc((KINDS.find((x) => x.id === k) || {}).label || k)}</span>`).join("")}
      ${stages.length > 1 ? `<span class="kbadge k-stage">${fmtNum(stages.length)} حالات / صيغ</span>` : ""}
      ${c.auto ? `<span class="kbadge k-auto">موزع تلقائيًا</span>` : ""}${review ? `<span class="kbadge k-new">محتاج مراجعة</span>` : ""}</span>
      <span class="r-arrow">←</span>`;
    const primary = linked.find((r) => r.kind === "rider") || linked[0];
    if (primary) {
      const lines = String(primary.body || "").split("\n").map((x) => x.trim()).filter(Boolean)
        .filter((l) => !/^(حياك الله|معك (?:أحمد|\{\{اسم الموظف\}\})|شكرًا لتواصلك|تشرفت بخدمتك|فريق بولت)/.test(l));
      const text = lines.slice(0, 2).join(" ").replace(/\{\{[^}]+\}\}/g, "…").trim();
      if (text) {
        const p = document.createElement("span");
        p.className = "r-preview";
        p.textContent = text.length > 150 ? text.slice(0, 150) + "…" : text;
        b.append(p);
      }
    }
    b.onclick = () => {state.kind=(state.view==="search" && $("#filter-kind").value) || "rider";openCase(c.id);};
    return b;
  }

  let arrangingCases=false, arrangingReplies=false;
  let saveOrderBusy=false;
  function ranked(items, ids, key){
    if(!Array.isArray(ids))return items.slice();
    const rank=new Map(ids.map((id,i)=>[id,i]));
    return items.slice().sort((a,b)=>(rank.get(key(a))??1e9)-(rank.get(key(b))??1e9));
  }
  function orderControls(items,index,key,scope,bucket,refresh){
    const wrap=document.createElement("span");wrap.className="order-controls";
    for(const [delta,label,icon] of [[-1,"نقل لأعلى","↑"],[1,"نقل لأسفل","↓"]]){
      const b=document.createElement("button");b.type="button";b.className="btn btn-quiet btn-sm";b.textContent=icon;b.title=label;b.setAttribute("aria-label",label);
      b.disabled=index+delta<0||index+delta>=items.length||saveOrderBusy;
      b.onclick=async()=>{
        if(saveOrderBusy)return;
        const ids=items.map(key),other=index+delta;
        if(other<0||other>=ids.length)return;
        [ids[index],ids[other]]=[ids[other],ids[index]];
        const old=structuredClone(state.store.layout||{});
        state.store.layout=state.store.layout||{};
        state.store.layout[scope]={...(state.store.layout[scope]||{}),[bucket]:ids};
        saveOrderBusy=true;refresh();
        try{await persist();toast("تم حفظ الترتيب")}
        catch(e){state.store.layout=old;toast(saveErrorText(e))}
        finally{saveOrderBusy=false;refresh()}
      };wrap.append(b);
    }return wrap;
  }
  function arrangeButton(label,active,fn){
    const b=document.createElement("button");b.type="button";b.className="btn btn-quiet btn-sm";b.textContent=active?"إنهاء الترتيب":label;b.setAttribute("aria-pressed",String(active));b.onclick=fn;return b;
  }
  function renderList(items) {
    const list = $("#list");
    list.innerHTML = "";
    if (!items.length) { list.innerHTML = `<div class="list-empty">مفيش نتائج. جرّب كلمة تانية.</div>`; return; }
    const all=groupedCases(items);
    const allowed=state.role==="owner"&&!state.q&&state.section!=="all";
    const arrangeBtn=$("#arrange-cases");
    if(arrangeBtn){
      arrangeBtn.hidden=!allowed;
      arrangeBtn.textContent=arrangingCases?"إنهاء الترتيب":"ترتيب الحالات";
      arrangeBtn.setAttribute("aria-pressed",String(arrangingCases));
      arrangeBtn.onclick=()=>{arrangingCases=!arrangingCases;renderSection()};
    }
    for(const [index,c] of all.entries()){
      const row=rowEl(c,false);
      if(allowed&&arrangingCases){const line=document.createElement("div");line.className="order-row";line.append(row,orderControls(all,index,familyKey,"caseOrder",state.section,renderSection));list.append(line)}
      else list.append(row);
    }
  }

  /* ---------- global search: every case, every view ---------- */
  function searchMatches(eligible=state.cases) {
    const q = tok(state.hq);
    if (!q.length) return [];
    const hits = trimScored(eligible.map((c) => ({ c, s: scoreCase(c, q) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s))
      .map((x) => x.c);
    if (hits.length) { state.searchFallback = false; return hits; }
    const near = nearestCases(eligible, q, 3);
    state.searchFallback = near.length > 0;
    return near;
  }
  function searchReplyEligible(c,r,kind,english,status){
    if(r.fragment|| (kind&&r.kind!==kind))return false;
    const ov=overrideFor(c,r);
    const en=String(ov?.en||r.en||r.enf||"").trim();
    if(english&&!en)return false;
    const ready=!c.internal&&["rider","captain"].includes(r.kind)&&!r.review&&!r.missing&&r.prov!=="ours"&&!r.qualityHold&&!r.gap&&!r.roleMismatch&&
      (english?Boolean(en&&!r.enNew&&!r.auditNumbers):Boolean(String(ov?.body||r.body||r.f||"").trim()));
    return status==="ready"?ready:status==="review"?!ready:true;
  }

  function renderSearch() {
    const hub=$("#filter-hub").value, kind=$("#filter-kind").value, english=$("#filter-en").checked,status=$("#filter-status").value;
    // Apply filters before the relative score cutoff so a stronger match outside the chosen section cannot hide valid results.
    const routes=c=>viewRoutes(c).filter(({c:owner,r})=>searchReplyEligible(owner,r,kind,english,status));
    const eligible=state.cases.filter(c=>(!hub || state.sections.some(s=>s.id===c.section&&s.hub===hub))&&(!(kind||english||status)||routes(c).length));
    const items=searchMatches(eligible),matches=searchMatches();
    for(const input of $("#search-filters").querySelectorAll("select,input")) input.onchange=renderSearch;
    $("#search-count").textContent = items.length
      ? fmtNum(items.length) + " من " + fmtNum(matches.length) + " نتيجة"
      : "مفيش نتائج";
    const list = $("#search-list");
    list.innerHTML = "";
    if (!items.length) { list.innerHTML = '<div class="list-empty">مفيش نتائج. جرّب كلمة تانية.</div>'; return; }
    if (state.searchFallback) {
      const note = document.createElement("div");
      note.className = "list-note";
      note.textContent = "مفيش تطابق حرفي — دي أقرب الحالات لكلمة «" + state.hq + "».";
      list.append(note);
    }
    const frag = document.createDocumentFragment();
    for(const c of groupedCases(items)) {
      const row=rowEl(c,true);
      row.onclick=()=>{
        const route=(kind||english||status)?routes(c)[0]:null;
        const selected=route?.c||c;
        state.kind=kind || route?.r.kind || "rider";
        openCase(selected.id);
        if(english){state.lang="en";renderChips();renderReply();}
        if(route){const block=[...$("#reply-list").querySelectorAll("[data-rid]")].find(el=>el.dataset.rid===route.r.id);block?.scrollIntoView?.({block:"nearest"});}
      };
      frag.appendChild(row);
    }
    list.appendChild(frag);
    if(list.children.length!==items.length)$("#search-count").textContent=fmtNum(list.children.length)+" حالة · "+fmtNum(items.length)+" نتيجة مرتبطة";
  }

  /* ---------- case ---------- */
  function openCase(id) {
    const c = state.cases.find((x) => x.id === id);
    if (!c) return;
    state.returnTo = state.view === "search" ? "search" : state.view === "home" ? "home" : "section";
    if (!state.kase || familyKey(state.kase)!==familyKey(c)) {
      cardInputs.clear();partyInputs.clear();
      $("#client-name").value="";
      state.comp=null;
    }
    arrangingReplies=false;
    state.kase = c;
    state.section=c.section;state.hub=state.sections.find(s=>s.id===c.section)?.hub||state.hub;
    state.stage=null;
    state.editing = false;
    state.fieldVals = {};

    const kinds = KINDS.map((k) => k.id).filter((k) => c.replies.some((r) => r.kind === k));
    state.kind = kinds.includes(state.kind) && c.replies.some((r) => r.kind === state.kind) ? state.kind : kinds[0];
    pickReply();
    $("#back-sec-name").textContent = state.returnTo === "search" ? "نتائج البحث"
      : state.returnTo === "home" ? "الرئيسية"
      : ((state.sections.find((s) => s.id === c.section) || {}).name || "القسم");
    $("#t-title").textContent = c.title;
    $("#t-cat").textContent = (state.sections.find((s) => s.id === c.section) || {}).name || "";
    $("#t-case").hidden = !c.caseLabel||familyMembers(c).length>1||c.caseLabel.length>=120;
    if (!$("#t-case").hidden) $("#t-case").textContent = "· " + c.caseLabel;
    $("#new-badge").hidden = !c.replies.some((r) => r.review);
    $("#internal-badge").hidden = !c.internal;
    const proc = caseProcedure(c);
    // كيس مالوش خطوات إجراء: الزر يتخفي خالص بدل ما يفضل مكتوب عليه «الإجراء» وبعده شرطة فاضية
    const hasProc = !!(proc && proc.steps && proc.steps.length);
    $("#proc-btn").hidden = !hasProc;
    $("#proc-btn").classList.toggle("has", hasProc);
    $("#proc-btn").textContent = "الإجراء";
    $("#del-btn").hidden = !c.custom;
    $("#purge-btn").hidden = !c.custom;
    state.disc = null;
    closeEditor();
    renderKindTabs();
    renderStages();
    renderChips();
    renderFields();
    renderComp();
    renderDiscounts();
    renderReply();
    showView("tpl");
  }

  function pickReply() {
    const c = state.kase;
    const same = c.replies.filter((r) => r.kind === state.kind);
    const stages = [...new Set(same.map((r) => r.stage))];
    if (!stages.includes(state.stage)) state.stage = stages[0] || "";
    state.reply = same.find((r) => (r.stage || "") === (state.stage || "")) || same[0];
  }

  function renderKindTabs() {
    const wrap = $("#kind-tabs");
    wrap.innerHTML = "";
    const kinds = KINDS.filter((k) => state.kase.replies.some((r) => r.kind === k.id));
    wrap.hidden = kinds.length < 2;
    for (const k of kinds) {
      const b = document.createElement("button");
      b.className = "tab";
      b.type = "button";
      b.setAttribute("aria-pressed", String(state.kind === k.id));
      const st = [...new Set(state.kase.replies.filter((r) => r.kind === k.id).map((r) => r.stage).filter(Boolean))];
      b.textContent = st.length === 1 ? `${k.label} · ${st[0]}` : k.label;
      b.onclick = () => { state.kind = k.id; state.comp=null; state.fieldVals={}; state.disc=null; $("#client-name").value=""; state.stage = null; pickReply(); renderKindTabs(); renderStages(); renderChips(); renderFields(); renderComp(); renderDiscounts(); renderReply(); };
      wrap.appendChild(b);
    }
  }

  function renderStages() {
    const wrap = $("#stage-row");
    const same = state.kase.replies.filter((r) => r.kind === state.kind);
    const stages = [...new Set(same.map(r => r.stage || ""))];
    wrap.innerHTML = "";
    wrap.hidden = stages.length < 2;
    for (const s of stages) {
      const b = document.createElement("button");
      b.className = "chip";
      b.type = "button";
      b.setAttribute("aria-pressed", String(state.stage === s));
      b.textContent = s || "الرد الأساسي";
      b.onclick = () => { state.comp=null; state.fieldVals={}; state.stage = s; pickReply(); renderStages(); renderFields(); renderComp(); renderDiscounts(); renderReply(); };
      wrap.appendChild(b);
    }
  }

  /* لغة الرد: الشيب اللي جنب مذكر/مؤنث والزرار اللي فوق بيمشّوا على نفس الحالة،
     فالمتغيّر هو نسخة الرد (عربي/إنجليزي) — مش صفحة العرض. الافتراضي عربي. */
  function setLang(lang) {
    state.lang = lang === "en" ? "en" : "ar";
    try{localStorage.setItem("bt-language",state.lang)}catch{}
    if (state.lang === "en") state.mode = "ready";
    renderChips();
    renderReply();
  }

  function renderChips() {
    for (const b of $$(".chip[data-gender]")) b.setAttribute("aria-pressed", String(state.gender === b.dataset.gender));
    for (const b of $$("[data-lang]")) b.setAttribute("aria-pressed", String(state.lang === b.dataset.lang));
    for (const b of $$(".seg-btn[data-mode]")) b.setAttribute("aria-pressed", String(state.mode === b.dataset.mode));
    const legacy = state.kase && state.kase.legacy;
    $("#team-group").hidden = !legacy;
    for (const b of $$(".chip[data-team]")) b.setAttribute("aria-pressed", String(state.team === b.dataset.team));
  }

  function renderFields() {
    const wrap = $("#fields-row");
    wrap.innerHTML = "";
    const fields = (state.reply && state.reply.fields) || [];
    wrap.hidden = true;
    for (const f of fields) {
      const lab = document.createElement("label");
      lab.className = "field mini-field";
      lab.innerHTML = `<span>${esc(f)}</span><input type="text" placeholder="اختياري" maxlength="40">`;
      const inp = lab.querySelector("input");
      inp.placeholder = "اختياري · ("+fieldLabel(f,state.lang==="en")+")";
      inp.value = state.fieldVals[f] || "";
      inp.addEventListener("input", () => { state.fieldVals[f] = inp.value; renderReply(); });
      wrap.appendChild(lab);
    }
  }

  let discSaveTimer = null;
  function saveDiscChoice() {
    const c = state.kase;
    if (!c) return;
    state.store.discs = { ...(state.store.discs || {}) };
    if (state.disc) state.store.discs[c.id] = state.disc;
    else delete state.store.discs[c.id];
    clearTimeout(discSaveTimer);
    discSaveTimer = setTimeout(() => { persist().catch(() => {}); }, 250);
  }

  function renderDiscounts() {
    const row = $("#disc-row"), chips = $("#disc-chips"), prev = $("#disc-preview-live");
    if (!row || !chips) return;
    const list = state.store.discounts || [];
    chips.innerHTML = "";
    row.hidden = !list.length;
    if (!list.length) { state.disc = null; if (prev) prev.hidden = true; return; }
    if (!list.some((d) => d.id === state.disc)) state.disc = null;
    const mk = (label, id) => {
      const b = document.createElement("button");
      b.className = "chip";
      b.type = "button";
      b.textContent = label;
      b.setAttribute("aria-pressed", String(state.disc === id));
      b.onclick = () => { state.disc = id; renderDiscounts(); renderReply(); saveDiscChoice(); };
      chips.appendChild(b);
    };
    mk("بدون", null);
    for (const d of list) mk(d.name || "خصم", d.id);
    if (prev) {
      const d = list.find((x) => x.id === state.disc);
      prev.hidden = !discReady(d);
      prev.textContent = discReady(d) ? discSentence(d) : "";
    }
  }

  function renderComp() {
    const group = $("#comp-group"), chips = $("#comp-chips");
    chips.innerHTML = "";
    const r = state.reply;
    const comp = r && r.comp;
    const isNew = comp && typeof comp === "object";
    const keys = isNew ? Object.keys(comp) : [];
    group.hidden = !keys.length;
    if (!keys.includes(state.comp)) state.comp = null;
    if (keys.length) keys.unshift(null);
    for (const k of keys) {
      const b = document.createElement("button");
      b.className = "chip";
      b.type = "button";
      b.textContent = k || "بدون اختيار";
      b.setAttribute("aria-pressed", String(state.comp === k));
      b.onclick = () => { state.comp = k; renderComp(); renderReply(); };
      chips.appendChild(b);
    }
  }

  /* ---------- reply ---------- */
  const overrideFor = (c, r) => state.store.overrides[`${c.id}|${r.id}`] || null;

  function fillName(text, name) {
    const n = (name || "").trim();
    let out = String(text || "")
      .replace(/\{\{name\}\}/g, n)
      .replace(/\{\{[ \t]*اسم العميل[ \t]*\}\}/g, n);
    return out.replace(/[ \t]+([،,.!؟:])/g, "$1").replace(/[ \t]{2,}/g, " ");
  }

  // An explicit source variant or a manually reviewed variant may be used.
  // A regex suggestion is never enough for female copy/export.
  function verifiedFemale(c,r,lang){
    const ov=overrideFor(c,r);
    if(lang==="en"){
      if(ov&&(typeof ov.en==="string"||typeof ov.body==="string"))return ov.variantsReviewed===true?String(ov.enf||"").trim():"";
      return String(r.enf??"").trim();
    }
    if(ov&&(typeof ov.body==="string"||typeof ov.en==="string"))return ov.variantsReviewed===true?String(ov.f||"").trim():"";
    if(r.variantsReviewed===true)return String(r.f||"").trim();
    return r.f&&r.f!==r.body?String(r.f).trim():"";
  }
  // Published ready variants are a read-only legacy baseline, not fresh approval.
  const publishedReady = new Map();
  let publishedReadyStatus = "unavailable";
  const normalizedDirection=v=>v==="inbound"||v==="outbound"?v:"";
  function explicitDirection(c,r){return normalizedDirection(overrideFor(c,r)?.direction||r.direction);}
  function directedReviewed(c,r){
    const ov=overrideFor(c,r);
    const v=ov||r;
    return normalizedDirection(v.direction)&&v.variantsReviewed===true&&["body","f","en","enf"].every(k=>typeof v[k]==="string"&&v[k].trim())?v:null;
  }
  function legacyStamp(c,r) {
    const ov=overrideFor(c,r);
    return JSON.stringify([ov?.body??null,ov?.f??null,ov?.en??null,ov?.enf??null,ov?.at??null,ov?.variantsReviewed===true,ov?.direction??null,r.kind]);
  }
  function capturePublishedReady(lib){
    publishedReady.clear();publishedReadyStatus="unavailable";
    if(lib?.format!=="bolt-support-library"||String(lib.schema)!=="1"||!Array.isArray(lib.cases))return;
    const local=new Map(state.cases.flatMap(c=>(c.replies||[]).map(r=>[c.id+"|"+r.id,{c,r}])));
    const seen=new Set(),next=new Map();
    for(const c of lib.cases){
      if(!c?.id||!Array.isArray(c.replies))return;
      for(const r of c.replies){
        if(!r?.id||!r.ready||typeof r.ready!=="object")return;
        const key=c.id+"|"+r.id;if(seen.has(key))return;seen.add(key);
        const match=local.get(key);if(!match||match.r.kind!==r.kind)continue;
        const ov=overrideFor(match.c,match.r);
        if((ov?.at??null)!==(r.edited?.at??null)||(ov&&!ov.at))continue;
        const ready=Object.fromEntries(["m","f","en","en_f"].map(k=>[k,typeof r.ready[k]==="string"?r.ready[k]:""]));
        next.set(key,{ready,stamp:legacyStamp(match.c,match.r),review:!!r.review,en_review:!!r.ready.en_review,direction:normalizedDirection(r.direction)});
      }
    }
    for(const [key,value] of next)publishedReady.set(key,value);
    publishedReadyStatus="available";
  }
  function legacyReady(c,r){
    const ov=overrideFor(c,r);
    if(ov?.variantsReviewed===true||r.variantsReviewed===true)return null;
    const row=publishedReady.get(c.id+"|"+r.id);
    return row&&row.stamp===legacyStamp(c,r)?row:null;
  }
  function legacyVariant(c,r,lang,gender){
    return legacyReady(c,r)?.ready[lang==="en"?(gender==="f"?"en_f":"en"):(gender==="f"?"f":"m")]||"";
  }
  function publishedText(c,r,lang,gender,name){
    return fillOptionalFields(fillName(legacyVariant(c,r,lang,gender),name),lang==="en");
  }
  function bodyFor(c, r, name) {
    const ov = overrideFor(c, r);
    let body;
    if (ov && typeof ov.body === "string") body = state.gender === "f" ? (typeof ov.f==="string" && ov.f.trim()?ov.f:applyGender(ov.body, "f")) : ov.body;
    else if (r.comp && typeof r.comp === "object" && state.comp && r.comp[state.comp]) {
      const cc = r.comp[state.comp];
      body = state.gender === "f" ? (cc.f || cc.m) : cc.m;
    } else body = state.gender === "f" ? (r.f && r.f!==r.body ? r.f : applyGender(r.body||"","f")) : r.body;
    return fillName(state.gender==="m" && !ov?.variantsReviewed ? applyGender(body || "","m"):(body||""), name);
  }


  // Empty case-specific fields remain visible in copied text; they are never silently deleted.
  function fieldLabel(k, english=false) {
    const t=String(k).trim();
    if(!english)return t;
    const n=t.match(/^المبلغ\s+(\d+)$/);
    if(n)return "Amount "+n[1];
    const labels={"التاريخ":"Date","الوقت":"Time","تاريخ الرحلة":"Trip date","وقت الرحلة":"Trip time","تاريخ التحويل":"Transfer date","رقم الشكوى":"Complaint number","سبب الحظر":"Block reason","سبب المشكلة":"Issue reason","سبب زيادة السعر":"Fare increase reason","اسم المستند":"Document name","الغرض المفقود":"Lost item","عدد الرحلات":"Number of trips","عدد الرحلات المطلوبة":"Required trips","عدد الرحلات المكتملة":"Completed trips","عدد الساعات المطلوبة":"Required hours","عدد الساعات المكتملة":"Completed hours","معدل القبول المطلوب":"Required acceptance rate","معدل القبول الفعلي":"Actual acceptance rate","مدينة العرض":"Offer city","مدينة العمل":"Trip city","آخر أرقام الجوال":"Last digits of mobile number","من تاريخ":"From date","إلى تاريخ":"To date","تاريخ الطلب":"Request date","تاريخ انتهاء الفحص":"Inspection expiry date","تاريخ دورة التحويل":"Payout cycle date","المبلغ":"Amount","مبلغ":"Amount"};
    return labels[t]||t;
  }
  function fillOptionalFields(text,english=false){
    return String(text||"").replace(/\{\{([^}]+)\}\}/g,(_,raw)=>{
      const k=raw.trim(), value=String(state.fieldVals[k]||"").trim();
      return value?latinDigits(value):"("+fieldLabel(k,english)+")";
    });
  }
  function fixedValues(text) {
    return protectedValues(String(text||"").replace(/\{\{[^{}]+\}\}/g,""));
  }

  // سطر فاضي أو قيمة بلانك مش بتوصل للرد المنسوخ:
  // مسافات زيادة وأقواس فاضية بتتشال، والسطور اللي فيها ترقيم لوحده بتتشال،
  // والسطر الفاضي اللي بيفصل فقرات حقيقية بيفضل زي ما هو.
  function tidyReply(text) {
    const lines = String(text || "")
      .replace(/[ \t]+([،,.!؟:])/g, "$1")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\(\s*\)/g, "")
      .replace(/[ \t]+$/gm, "")
      .split("\n")
      .filter((line) => line.trim() === "" || !/^[\s،,.!؟:\-–—]+$/.test(line));
    return lines.join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "").trim();
  }

  // الختام الثابت («تشرفنا بخدمتك، فريق بولت») لازم يفضل آخر سطر:
  // أي جملة زيادة بتتحط قبله، عشان ميبقاش فيه ختامين أو كلام بعد الختام.
  function beforeClosing(body, extra) {
    const text = String(body || "");
    const line = String(extra || "").trim();
    if (!line) return text;
    const m = text.match(/(?:^|\n)[ \t]*تشرفنا بخدمتك[^\n]*\s*$/);
    if (!m) return text.replace(/\s+$/, "") + "\n\n" + line;
    const head = text.slice(0, m.index).replace(/\s+$/, "");
    const closing = text.slice(m.index).trim();
    return head ? head + "\n\n" + line + "\n" + closing : line + "\n" + closing;
  }

  function textFor(r, name) {
    const c = state.kase;
    if (!c || !r) return "";
    if (r.missing && !overrideFor(c, r)) return "";
    let out;
    if (state.mode === "orig" && !r.orig) return "";
    if (state.mode === "orig" && r.orig) {
      out = fillName(r.orig, name);
    } else {
      if(legacyReady(c,r))return publishedText(c,r,"ar",state.gender,name);
      const directed=directedReviewed(c,r);
      if(directed)return fillOptionalFields(fillName(directed[state.gender==="f"?"f":"body"],name),false);
      if(state.gender==="f"&&!verifiedFemale(c,r,"ar"))return "";
      const body = bodyFor(c, r, name);
      const usePolish=!overrideFor(c,r)?.body && !r.review && !r.missing && r.prov==="src" && r.kind!=="staff" && !c.internal;
      out = usePolish?refineCourtesy(body,r.kind):body;
      // جملة التعويض أو الخصم تيجي قبل الختام الثابت، مش بعده
      if (r.comp === true && state.comp) out = beforeClosing(out, compText(state.comp));
      const dd = (state.store.discounts || []).find((x) => x.id === state.disc);
      if (discReady(dd)) out = beforeClosing(out, discSentence(dd));
    }
    // اسم الموظف بيتحوّل قبل الحقول: fillOptionalFields بتحوّل أي {{…}} لحقل،
    // فلو سبنا التوكن بعدها هيطلع للعميل «(اسم الموظف)».
    out = out.replace(/معك (?:أحمد|\{\{اسم الموظف\}\}) /g, `معك ${agentName()} `);
    out = fillOptionalFields(out,false);
    out = employeeVoice(out);
    out = tidyReply(out);
    return out;
  }
  function enFor(r, name) {
    if (!r) return "";
    const ov = state.kase ? overrideFor(state.kase, r) : null;
    const edited = ov && typeof ov.en === "string" && ov.en.trim() ? ov.en : "";
    if (state.mode === "orig") return "";
    if(state.kase&&legacyReady(state.kase,r))return publishedText(state.kase,r,"en",state.gender,name);
    const directed=state.kase?directedReviewed(state.kase,r):null;
    if(directed)return fillOptionalFields(fillName(directed[state.gender==="f"?"enf":"en"],name),true);
    const raw = state.gender==="f" ? verifiedFemale(state.kase,r,"en") : (edited || r.en);
    if (!raw) return "";
    let out = String(raw);
    out = out.replace(/\{\{\s*اسم العميل\s*\}\}/g, name).replace(/\{\{\s*name\s*\}\}/g, name);
    /* الكارت كان بيعرض الإنجليزي الخام، مش نفس النص اللي بيتنشر: «Hello» بدل «Dear»،
       وتكرار «Thank you for contacting us» + «we're glad you contacted us»، والاسم العربي.
       نفس قواعد النشر بتتطبّق هنا كمان، فالكارت واللي بيتصدّر يبقوا نص واحد. */
    out = fillOptionalFields(out,true);
    out = fixEnglish(withAgentEn(out));
    if (!name) out = out.replace(/Hello\s*,/g,"Hello,").replace(/Dear\s*,/g, "Dear Customer,");
    return tidyReply(employeeVoice(out));
  }

  const ROLE_LABEL = { rider: "رد العميل", captain: "رد الكابتن", notice: "تنبيه", staff: "ملاحظة داخلية" };

  function replyOrder(c) {
    return c.replies.filter(r=>r.kind===state.kind && (r.stage || "")===(state.stage || ""));
  }

  function copyIssue(c,r) {
    const ov=overrideFor(c,r);
    if (state.lang==="en" && (state.comp || state.disc))return "الاختيار الإضافي يحتاج نص إنجليزي موثق";
    if (state.mode==="orig" && (state.lang==="en" || !r.orig)) return "الأصل غير متاح باللغة دي";
    if (r.prov==="ours" || (r.missing && !ov?.body)) return "محتاج مصدر";
    if (r.kind==="staff" || c.internal) return "داخلي · غير مخصص للعميل";
    if (r.qualityHold) return r.qualityHold;
    if (state.mode==="orig" && ov?.note?.startsWith("QA_")) return "الأصل للمقارنة فقط · استخدم الصياغة الجاهزة";
    if (r.gap) return r.gap;
    if (r.needsInput && state.mode==="orig")return "الحقول في النسخة الجاهزة";
    if (r.roleMismatch) return "راجع الطرف · النص موجّه للراكب";
    if(state.lang==="en"&&r.auditNumbers)return "راجع الأرقام بين العربي والإنجليزي";
    const legacy=state.mode==="ready"?legacyReady(c,r):null;
    if(state.mode==="ready"&&directedReviewed(c,r)&&(state.comp||state.disc))return "الاختيار الإضافي يحتاج مراجعة الصيغ";
    if(legacy){
      if(r.review||legacy.review||(state.lang==="en"&&(r.enNew||legacy.en_review)))return "مسودة محتاجة مراجعة";
      if(state.comp||state.disc)return "الاختيار الإضافي يحتاج مراجعة الصيغ";
      return legacyVariant(c,r,state.lang,state.gender).trim()?"":"الصيغة غير متاحة في النسخة المنشورة";
    }
    if(state.mode==="ready"&&ov&&ov.variantsReviewed!==true&&publishedReadyStatus==="available")return "التعديل غير منشور · راجع الصيغ الأربع";
    if(state.gender==="f"&&(state.mode==="orig"||!verifiedFemale(c,r,state.lang)))return publishedReadyStatus==="unavailable"&&state.mode==="ready"?"النسخة المنشورة غير متاحة · لا توجد صيغة مؤنث موثقة":"صيغة المؤنث غير موثقة · راجعها في التعديل";
    if (r.review || (state.lang==="en" && r.enNew)) return "مسودة محتاجة مراجعة";
    const raw=state.lang==="en" ? (ov?.en || (state.gender==="f" && r.enf) || r.en) :
      state.mode==="orig" ? r.orig : bodyFor(c,r,"");
    if(!String(raw || "").trim()) return state.lang==="en" ? "مفيش نسخة إنجليزية" : "محتاج مصدر";



    // Optional fields stay as parenthesised labels in the copied reply.
    return "";
  }
  function fillBlock(block, c, r, name) {
    const issue=copyIssue(c,r);
    const copy=block.querySelector(".copy");
    copy.disabled=!!issue;
    copy.textContent=issue || (state.lang==="en" ? "نسخ الإنجليزي" : "نسخ العربي");
    block.dataset.locked=issue;
    const legacy=state.mode==="ready"?legacyReady(c,r):null;
    const legacyBadge=block.querySelector(".legacy-ready");
    legacyBadge.hidden=!legacy;
    legacyBadge.textContent=legacy?"نسخة منشورة سابقًا · الصيغ في انتظار المراجعة":"";
    const ar = textFor(r, name), en = enFor(r, name);
    const arEl = block.querySelector(".reply");
    const enEl = block.querySelector(".reply-en");
    arEl.textContent = latinDigits(ar);
    enEl.textContent = latinDigits(en || "");
    arEl.hidden = state.lang === "en";
    enEl.hidden = !en || state.lang === "ar";
    block.querySelector(".reply-pair").classList.toggle("one", state.lang !== "both");
    block.querySelector(".reply-missing").hidden = !(r.missing && !overrideFor(c, r)) || state.mode === "orig";
    block.querySelector(".en-missing").hidden = !(state.lang !== "ar" && !en);
    block.querySelector(".en-new").hidden = !(r.enNew && state.lang !== "ar");
  }

  function blockEl(c, r, name) {
    const el = document.createElement("article");
    el.className = "reply-block";
    el.dataset.rid = r.id;
    el.dataset.party = c.internal?"staff":r.kind;
    const role = LOST_LABELS[r.id] || r.stage || r.title || ROLE_LABEL[r.kind] || "الرد";
    const sub = r.stage && r.title && r.title!==r.stage && r.title!==c.title ? r.title : "";
    el.innerHTML =
      '<div class="reply-head"><span class="reply-role">' + esc(role) + "</span>" +
      (sub ? '<span class="reply-sub">' + esc(sub) + "</span>" : "") +
      '<span class="prov-badge" hidden></span></div>' +
      '<div class="reply-fields"></div>' +
      '<div class="reply-pair"><pre class="reply" dir="rtl"></pre><pre class="reply reply-en" dir="ltr"></pre></div>' +
      '<p class="reply-missing" hidden>محتاج مصدر قبل استخدام الرد.</p>' +
      '<p class="reply-missing en-missing" hidden>مفيش إنجليزي للرد ده لسه.</p>' +
      '<p class="reply-missing en-new" hidden>الإنجليزي ده مكتوب جديد ومحتاج مراجعة.</p>' +
      '<p class="reply-missing legacy-ready" hidden></p>' +
      '<div class="block-actions"><button class="btn btn-primary btn-sm copy">نسخ الرد</button>' +
      '<button class="btn btn-quiet btn-sm edit">تعديل</button>' +
      '<span class="spacer"></span><span class="edit-meta" hidden></span><span class="edited-badge" hidden>معدّل</span></div>';

    const ref=document.createElement("small");
    ref.className="reply-ref";
    const qref=qaNote(overrideFor(c,r)?.note||"",(overrideFor(c,r)?.body??r.body)||"");
    const refLabel=state.mode==="orig"?"الأصل المحفوظ"
      :r.sourceVerified?"من ملف ردود السلامة"
      :(r.ownerApproved&&qref.fresh)?"موافقة المالك، بلا مصدر"
      :"نسخة المكتبة";
    ref.textContent=[refLabel].join(" · ");
    ref.title=r.id;
    const direction=explicitDirection(c,r);
    ref.textContent+=" · "+(direction==="inbound"?"وارد":direction==="outbound"?"صادر":"اتجاه غير محدد");
    if(state.lang==="ar" && state.mode!=="orig" && !overrideFor(c,r)?.body && r.prov==="src" && !r.review && !c.internal && r.kind!=="staff"){
      const source=bodyFor(c,r,"");
      if(source!==refineCourtesy(source,r.kind))ref.textContent+=" · صياغة محسّنة";
    }
    const partyBadge=document.createElement("span");partyBadge.className="party-badge";partyBadge.textContent=c.internal||r.kind==="staff"?"داخلي":r.kind==="captain"?"الكابتن":r.kind==="rider"?"العميل":"تنبيه";
    el.querySelector(".reply-head").prepend(partyBadge);
    el.prepend(ref);
    const fw = el.querySelector(".reply-fields");
    const activeOverride=overrideFor(c,r);
    const fields = new Set(activeOverride?.body?[]:r.fields||[]);
    const published=state.mode==="ready"?legacyReady(c,r):null;
    const templates = state.mode==="orig"?[r.orig]:published?Object.values(published.ready):activeOverride?.body?[activeOverride.body,activeOverride.f,activeOverride.en || r.en,activeOverride.enf]:[r.body,r.f,r.en,r.enf];
    for (const value of templates) for (const hit of String(value || "").matchAll(/\{\{([^}]+)\}\}/g)) {
      const token = hit[1].trim();
      // اسم الموظف مش حقل بيملاه الموظف: بيتحوّل لاسمه في الإعدادات.
      if (!/^(اسم العميل|اسم الموظف|name|customer_?name|employee_?name)$/i.test(token)) fields.add(token);
    }
    for (const f of fields) {
      const lab = document.createElement("label");
      lab.className = "field field-in";
      lab.innerHTML = "<span>" + esc(f) + "</span>";
      const inp = document.createElement("input");
      inp.type = "text";
      inp.placeholder = "اختياري · ("+fieldLabel(f,state.lang==="en")+")";
      inp.value = state.fieldVals[f] || "";
      inp.oninput = () => { cardInput(c,r).fields[f] = inp.value; withCard(c,r,n=>fillBlock(el,c,r,n)); };
      lab.appendChild(inp);
      fw.appendChild(lab);
    }
    fw.hidden = !fields.size;

    const pb = el.querySelector(".prov-badge");
    const pv = r.prov;
    if (state.mode !== "orig" && pv && pv !== "src") {
      pb.hidden = false;
      pb.className = "prov-badge " + (pv === "ours" || pv==="draft" ? "ours" : "edit");
      pb.textContent = pv==="draft" ? "صياغة مقترحة · غير واردة بالمصدر" : pv === "new" ? "نص جديد · من عندنا" : pv === "ours" ? "محتاج مصدر" : "نص معدّل عندنا · راجع الأصل";
    }
    const ov = overrideFor(c, r);
    if(r.prov==="draft" && r.review && state.role==="owner"){
      const approve=document.createElement("button");approve.className="btn btn-quiet btn-sm";approve.textContent="اعتماد الصياغة المقترحة";
      approve.onclick=async()=>{
        if(!confirm("هذه صياغة إضافية وليست سياسة رسمية. هل راجعت النص وتأكدت من عدم وجود إجراء غير موثق؟"))return;
        const key=c.id+"|"+r.id,previous=state.store.overrides[key];
        state.store.overrides[key]={...previous,body:previous?.body||r.body,en:previous?.en||r.en,draftApproved:true,at:new Date().toISOString(),by:"owner"};
        try{await persist();buildIndex();renderCards();openCase(c.id);toast("تم اعتماد الصياغة مع الاحتفاظ بمصدرها المقترح")}
        catch{if(previous)state.store.overrides[key]=previous;else delete state.store.overrides[key];toast("تعذّر الاعتماد")}
      };
      el.querySelector(".block-actions").prepend(approve);
    }
    if((r.qualityHold&&ov?.body&&ov?.en||r.sourceVerified&&r.review&&r.body&&r.en)&&state.role==="owner"){
      const approve=document.createElement("button");approve.className="btn btn-quiet btn-sm";approve.textContent="اعتماد بعد التحقق من المصدر";
      approve.onclick=async()=>{
        if(!confirm("هل تحققت من النص والإجراء والسياسة الحالية من المصدر؟ لا تعتمد العروض المنتهية أو المعلومات غير المؤكدة."))return;
        const key=c.id+"|"+r.id,previous=state.store.overrides[key];
        state.store.overrides[key]={...previous,body:previous?.body||r.body,en:previous?.en||r.en,note:qaNoteStamp("QA_APPROVED",previous?.body||r.body,"راجعه المالك"),by:"owner",at:new Date().toISOString()};
        try{await persist();buildIndex();renderCards();openCase(c.id);toast("تم الاعتماد بعد تحقق المالك")}
        catch{state.store.overrides[key]=previous;toast("تعذّر الاعتماد")}
      };
      el.querySelector(".block-actions").prepend(approve);
    }
    const meta = el.querySelector(".edit-meta");
    const badge = el.querySelector(".edited-badge");
    if (ov && state.mode !== "orig") {
      badge.hidden = false;
      const d = ov.at ? new Date(ov.at) : null;
      const when = d && !isNaN(d.getTime())
        ? d.toLocaleString("ar-EG-u-nu-latn", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "";
      meta.textContent = (when ? `آخر تعديل ${when} · ` : "آخر تعديل · ") + (ov.by === "editor" ? "المحرّر" : "المالك");
      meta.hidden = false;
    }
    el.querySelector(".copy").onclick = (e) => {const btn=e.currentTarget;return withCard(c,r,n=>copyBlock(c,r,btn,n));};
    el.querySelector("button.edit").onclick = (e) => { e.stopPropagation(); editCard(c,r); $("#editor").scrollIntoView({block:"start"}); };
    if (state.lang === "en" && !r.en && !r.enf && !ov?.en && !enFor(r,"") && !r.review && !r.enNew && !c.internal &&
        r.kind !== "staff" && r.prov !== "ours" && !r.comp && !r.missing && (ov?.body || r.body || "").trim()) {
      const draft = document.createElement("button");
      draft.className = "btn btn-primary btn-sm";
      draft.textContent = "ترجم الأصل للمراجعة";
      const src=latinDigits(ov?.body || r.body).trim();
      const cacheKey=c.id+"|"+r.id;
      const preview=el.querySelector(".en-missing");
      const showDraft=en=>{
        if(!en)return;
        preview.dir="auto";preview.textContent="مسودة للمراجعة · "+en;
        draft.textContent="راجع الترجمة مع الأصل";
      };
      const saved=draftMemory.get(cacheKey);
      if(saved?.source===src) showDraft(saved.text);
      draft.onclick = () => {
        editCard(c,r);
        $("#editor-title").textContent = "راجع الترجمة قبل حفظها";
        $("#ed-body").value = latinDigits(ov?.body || r.body);
        $("#ed-body").readOnly = true; $("#ed-f").readOnly=true;
        $("#ed-save").textContent = "اعتماد الإنجليزية فقط";
        const cached=draftMemory.get(cacheKey);
        if(cached?.source===src && cached.text){
          showTranslationDraft("en",src,$("#ed-en").value.trim(),cached.text);
        }else translateEditor();
      };
      el.querySelector(".block-actions").prepend(draft);
    }
    fillBlock(el, c, r, name);
    return el;
  }


  const cardInputs=new Map(),partyInputs=new Map();
  function party(kind){
    if(!partyInputs.has(kind))partyInputs.set(kind,{name:"",gender:""});
    return partyInputs.get(kind);
  }
  function cardInput(c,r){
    const key=c.id+"|"+r.id;
    if(!cardInputs.has(key))cardInputs.set(key,{fields:{},comp:null,disc:null});
    return cardInputs.get(key);
  }
  function withCard(c,r,fn){
    const saved={kase:state.kase,reply:state.reply,kind:state.kind,stage:state.stage,gender:state.gender,fieldVals:state.fieldVals,comp:state.comp,disc:state.disc};
    const data=cardInput(c,r),person=party(r.kind);
    Object.assign(state,{kase:c,reply:r,kind:r.kind,stage:r.stage||"",gender:person.gender||state.gender,fieldVals:data.fields,comp:data.comp,disc:data.disc});
    try{return fn(person.name)}finally{Object.assign(state,saved)}
  }
  function editCard(c,r){
    state.kase=c;state.reply=r;state.kind=r.kind;state.stage=r.stage||"";
    openEditor(false);
  }
  function renderRoute(){
    $("#case-route").hidden=true;
    $("#kind-tabs").hidden=true;
    $("#stage-row").hidden=true;
    $(".name-field").hidden=true;
    $("#fields-row").hidden=true;$("#comp-group").hidden=true;$("#disc-row").hidden=true;
    $("#t-title").textContent=displayCaseTitle(state.kase);
  }
  function renderReply(){
    const list=$("#reply-list");
    if(!list || !state.kase || state.editing)return;
    renderRoute();
    const family=familyMembers(state.kase);
    const base=viewRoutes(state.kase);
    const isLost=LOST_IDS.has(state.kase.id);
    const isFamily=family.length>1;
    if(isLost){const order=state.kase.id==="p302"?["p302-rider","p302-rider-s2","p710-captain","draft44-p710-captain","p645-captain","p640-captain","p302-rider-s3","p302-rider-s4","p644-captain","p302-rider-s5","p302-rider-s6","p302-rider-s7","p302-rider-s8","p302-rider-deadline"]:LOST_ORDER; base.sort((a,b)=>{const rank=r=>order.includes(r.id)?order.indexOf(r.id):999;return rank(a.r)-rank(b.r)});}
    const key=familyKey(state.kase),routes=ranked(base,state.store.layout?.replyOrder?.[key],x=>x.r.id);
    const active=routes.filter(x=>!x.r.fragment);
    list.replaceChildren();
    const bar=document.createElement("div");bar.className="order-toolbar";
    const summary=document.createElement("span");summary.textContent=isLost||isFamily?"اختر الرد المطابق لمرحلة الحالة أو نتيجتها. الردود بدائل، وليست إجراءات إلزامية متتابعة.":"ترتيب الردود حسب طريقة عملك.";bar.append(summary);
    if(state.role==="owner")bar.append(arrangeButton("ترتيب الردود",arrangingReplies,()=>{arrangingReplies=!arrangingReplies;renderReply()}));
    const favorite=document.createElement("button");favorite.className="btn btn-quiet btn-sm";
    const favKey=familyKey(state.kase),favState=getUsage();favorite.textContent=favState[favKey]?.fav?"إزالة من المفضلة":"إضافة للمفضلة";
    favorite.onclick=()=>{const u=getUsage();u[favKey]={...u[favKey],fav:!u[favKey]?.fav};setUsage(u);renderReply()};bar.append(favorite);
    list.append(bar);
    if(state.kase.id==="p302"){
      const hint=document.createElement("p");hint.className="route-empty";hint.textContent="ردود الكابتن المشتركة مرتبطة من حالة الغرض المفقود؛ أي تعديل ينعكس في الحالتين.";list.append(hint);
    }
    if(arrangingReplies||isLost||isFamily||state.store.layout?.replyOrder?.[key]){
      // Workflow mode: one timeline across recipients, with per-recipient inputs shared.
      const partyBar=document.createElement("div");partyBar.className="order-toolbar";
      for(const kind of ["rider","captain"]){
        if(!active.some(x=>x.r.kind===kind))continue;
        const person=party(kind),label=kind==="rider"?"العميل":"الكابتن",control=document.createElement("div");control.className="party-controls";
        const name=document.createElement("input");name.placeholder="اسم "+label+" (اختياري)";name.setAttribute("aria-label","اسم "+label);name.value=person.name;
        name.oninput=()=>{person.name=name.value;for(const {c,r} of active.filter(x=>x.r.kind===kind)){const block=[...list.querySelectorAll("[data-rid]")].find(x=>x.dataset.rid===r.id);if(block)withCard(c,r,n=>fillBlock(block,c,r,n))}};
        control.append(name);
        for(const [v,t] of [["m","مذكر"],["f","مؤنث"]]){const b=document.createElement("button");b.className="chip";b.textContent=t;b.setAttribute("aria-label",label+" "+t);b.setAttribute("aria-pressed",String((person.gender||state.gender)===v));b.onclick=()=>{person.gender=v;renderReply()};control.append(b)}
        partyBar.append(control);
      } list.append(partyBar);
    }
    const sequence=arrangingReplies||isLost||isFamily||!!state.store.layout?.replyOrder?.[key];
    const sequenceBlocks=new Map();
    for(const kind of KINDS){
      const items=routes.filter(x=>x.r.kind===kind.id && !x.r.fragment);
      if(!items.length&&(state.kase.internal||!["rider","captain"].includes(kind.id)))continue;
      const section=document.createElement("section");section.className="party-section";section.dataset.kind=kind.id;
      const head=document.createElement("header");head.className="party-heading";
      const h=document.createElement("h2");h.textContent=kind.id==="captain"?"الكابتن":kind.id==="rider"?"العميل":kind.id==="staff"?"ملاحظات داخلية":kind.label;head.append(h);
      if(items.length && ["rider","captain"].includes(kind.id)){
        const p=party(kind.id),controls=document.createElement("div");controls.className="party-controls";
        const name=document.createElement("input");name.type="text";name.placeholder="الاسم (اختياري)";name.setAttribute("aria-label","اسم "+h.textContent);name.value=p.name;name.autocomplete="off";
        name.oninput=()=>{p.name=name.value;for(const {c,r} of items){const block=[...section.querySelectorAll("[data-rid]")].find(x=>x.dataset.rid===r.id);if(block)withCard(c,r,n=>fillBlock(block,c,r,n))}};
        const gender=document.createElement("div");gender.className="party-gender";gender.setAttribute("role","group");gender.setAttribute("aria-label","صيغة "+h.textContent);
        for(const [v,t] of [["m","مذكر"],["f","مؤنث"]]){
          const choice=document.createElement("button");choice.type="button";choice.className="chip";choice.textContent=t;
          choice.setAttribute("aria-pressed",String((p.gender||state.gender)===v));choice.onclick=()=>{p.gender=v;renderReply()};gender.append(choice);
        }
        controls.append(name,gender);head.append(controls);
      }
      if(!sequence)section.append(head);
      if(!items.length){const p=document.createElement("p");p.className="route-empty";p.textContent="لا يوجد رد موثق لهذا الطرف في المصدر.";section.append(p)}
      for(const {c,r} of items){
        const el=withCard(c,r,n=>blockEl(c,r,n));
        const proc=caseProcedure(c);
        if(proc?.steps?.length){
          const btn=document.createElement("button");btn.className="btn btn-quiet btn-sm";btn.textContent="الإجراء من المصدر";
          btn.onclick=()=>withCard(c,r,()=>openProc());el.querySelector(".block-actions").append(btn);
        }
        // Compensation is a per-reply choice. Never reuse it on the other recipient.
        if(r.comp&&typeof r.comp==="object"){
          const field=document.createElement("label");field.className="field";field.textContent="طريقة التعويض";
          const select=document.createElement("select");select.add(new Option("بدون اختيار",""));
          for(const key of Object.keys(r.comp))select.add(new Option(key,key));
          select.value=cardInput(c,r).comp||"";select.onchange=()=>{cardInput(c,r).comp=select.value||null;withCard(c,r,n=>fillBlock(el,c,r,n))};
          field.append(select);el.querySelector(".reply-fields").append(field);el.querySelector(".reply-fields").hidden=false;
        }
        if(kind.id==="rider" && (state.store.discounts||[]).length && !c.internal && !r.review){
          const field=document.createElement("label");field.className="field";field.textContent="خصم (اختياري)";
          const select=document.createElement("select");select.add(new Option("بدون",""));
          for(const d of state.store.discounts)select.add(new Option(d.name,d.id));
          select.value=cardInput(c,r).disc||"";select.onchange=()=>{cardInput(c,r).disc=select.value||null;withCard(c,r,n=>fillBlock(el,c,r,n))};
          field.append(select);el.querySelector(".reply-fields").append(field);el.querySelector(".reply-fields").hidden=false;
        }
        if(sequence){
          const outer=document.createElement("section");outer.className="sequence-step";
          const header=document.createElement("div");header.className="order-toolbar";
          const label=document.createElement("strong");label.textContent=kind.id==="rider"?"العميل":kind.id==="captain"?"الكابتن":kind.label;header.append(label);
          if(isFamily&&!isLost){const condition=document.createElement("span");condition.className="sequence-condition";condition.textContent=c.title;header.append(condition)}
          if(arrangingReplies&&state.role==="owner")header.append(orderControls(active,active.indexOf(active.find(x=>x.r.id===r.id)),x=>x.r.id,"replyOrder",key,renderReply));
          outer.append(header,el);sequenceBlocks.set(r.id,outer);
        }else section.append(el);
      }
      if(!sequence)list.append(section);
    }
    if(sequence)for(const x of active){const block=sequenceBlocks.get(x.r.id);if(block)list.append(block)}
    const fragments=routes.filter(x=>x.r.fragment);
    if(fragments.length){
      const d=document.createElement("details");d.className="source-fragments";
      const h=document.createElement("summary");h.textContent="أجزاء المصدر المكررة ("+fragments.length+")";d.append(h);
      for(const {r} of fragments){const pre=document.createElement("pre");pre.textContent=r.orig||r.body||r.id;d.append(pre);}
      list.append(d);
    }
  }

  /* ---------- procedure ---------- */
  function caseProcedure(c) {
    const P = window.PROCEDURES || {};
    return P[c && c.id] || null;
  }

  function openProc() {
    const c = state.kase;
    if (!c) return;
    const p = caseProcedure(c);
    const body = $("#proc-body");
    const url = p && p.link ? (String(p.link).match(/https?:\/\/[^\s)]+/) || [""])[0] : "";
    if (!p) {
      body.innerHTML = '<p class="proc-empty">مفيش إجراء مسجّل للكيس ده في الويكي. مش بنكتب خطوات من عندنا.</p>';
    } else if (!p.steps || !p.steps.length) {
      body.innerHTML = '<p class="proc-empty">الصفحة الأصلية فيها لينك للإجراء بس، من غير خطوات مكتوبة.</p>' +
        (url ? `<a class="proc-link" href="${esc(url)}" target="_blank" rel="noreferrer">افتح مستند الإجراء</a>` : "");
    } else {
      body.innerHTML = `<ol class="proc-steps">${p.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` +
        (url ? `<a class="proc-link" href="${esc(url)}" target="_blank" rel="noreferrer">شرح الإجراء في مستند جوجل</a>` : "");
    }
    $("#proc-drawer").hidden = false;
    $("#proc-backdrop").hidden = false;
  }

  function closeProc() {
    $("#proc-drawer").hidden = true;
    $("#proc-backdrop").hidden = true;
  }

  /* ---------- editor ---------- */
  function openEditor(isNew) {
    state.mode = "ready";
    $("#ed-body").readOnly = false;
    state.editing = true;
    state.newMode = !!isNew;
    const c = state.kase, r = state.reply;
    $("#editor-title").textContent = isNew ? "كيس جديد" : "تعديل الرد";
    $("#ed-title-wrap").hidden = !isNew;
    $("#ed-cat-wrap").hidden = !isNew;
    $("#ed-title").value = isNew ? "" : c.title;
    $("#ed-cat").value = isNew ? (state.sections.some((s) => s.id === state.section) ? state.section : (($("#ed-cat").options[0] || {}).value || "")) : c.section;
    for (const el of $$(".locked-line")) el.hidden = true;
    $("#ed-reset").hidden = isNew || !overrideFor(c, r);
    $("#ed-save").textContent = isNew ? "إضافة الكيس" : "حفظ التعديل";
    $("#ed-body").value = isNew ? "" : latinDigits(overrideFor(c,r)?.body ?? r.body ?? "");
    const ovEn = (!isNew && overrideFor(c, r) && overrideFor(c, r).en) || (r && r.en) || "";
    $("#ed-en").value = isNew ? "" : latinDigits(ovEn);
    const ov = !isNew?overrideFor(c,r):null;
    const legacy=!isNew?legacyReady(c,r):null;
    if(legacy){
      $("#ed-body").value=latinDigits(legacy.ready.m);
      $("#ed-en").value=latinDigits(legacy.ready.en);
    }
    $("#ed-f").value=isNew?"":latinDigits(legacy?legacy.ready.f:ov?.f??r.f??"");
    $("#ed-enf").value=isNew?"":latinDigits(legacy?legacy.ready.en_f:ov?.enf??r.enf??"");
    $("#ed-f").readOnly=false;
    $("#ed-variants-reviewed").checked=false;
    $("#ed-direction").value=isNew?"":explicitDirection(c,r);
    $("#ed-envelope-status").textContent="لن يتغير أي نص تلقائيًا.";
    initialDirection=$("#ed-direction").value;
    initialVariants=editorVariants();
    $("#ed-provenance").textContent=legacy?"نسخة منشورة سابقًا · راجع الصيغ الأربع قبل اعتمادها":isNew?"صياغة جديدة · ليست من المصدر":["المصدر",r.prov==="src"?"موثق في المكتبة":r.prov||"غير محدد",r.sourceRef||""].filter(Boolean).join(" · ");
    stopDeviceMode();clearTranslationDraft();
    /* الأوتوماتيك بيبدأ من هنا: العربي اللي في الصندوق هو اللي الإنجليزي متساوي معاه،
       ومفيش تعديل يدوي على الإنجليزي لسه. */
    clearTimeout(enTimer);
    enSession++; enRequest++; enDraft = ""; enBusy = null; enManual = false; enSrc = $("#ed-body").value.trim(); syncedEn=$("#ed-en").value.trim(); syncDirection="en";
    enHint("التطابق الموثق أولًا؛ ترجمة جديدة اختيارية على الجهاز فقط. راجع الصيغ الأربع.");
    $("#reply-list").hidden = true;
    $("#editor").hidden = false;
    $("#controls").hidden = true;
    const ed = $("#ed-body");
    ed.focus({ preventScroll: true });
    ed.setSelectionRange(0, 0);
    ed.scrollTop = 0;
  }

  function closeEditor() {
    clearTimeout(enTimer); enSession++; enRequest++; stopDeviceMode(); clearTranslationDraft();
    state.editing = false;
    state.newMode = false;
    $("#reply-list").hidden = false;
    $("#editor").hidden = true;
    $("#controls").hidden = false;
  }

  /* ---------- الترجمة المتبادلة، مع خيار التحرير المستقل ---------- */
  let enSession = 0, enRequest = 0, enDraft = "";
  function numericSignature(value){
    let t=latinDigits(String(value||"")).replace(/\{\{[^}]*\}\}|https?:\/\/[^\s]+/g," ").replace(/٫/g,".").replace(/٬/g,",");
    t=t.replace(/(?<=\d),\s*(?=\d{3}\b)/g,"");
    return [...new Set((t.match(/\d+(?:[.:]\d+)*(?:\s*[%٪])?/g)||[]).map(x=>x.replace(/\s/g,"").replace(/٪/g,"%")))].sort();
  }
  function protectedValues(text) {
    return JSON.stringify((latinDigits(text).replace(/[٠-٩]/g, d => String(d.charCodeAt(0)-1632))
      .replace(/٫/g, ".").match(/\{\{[^{}]+\}\}|https?:\/\/[^\s]+|\d+(?:[.,:]\d+)*(?:%|٪)?/g) || [])
      .map(v => v.replace(/٪/g, "%")).sort());
  }
  let enManual=false,enBusy=null,enTimer=null,enSrc="",syncedEn="",syncDirection="en";
  let initialVariants=null,initialDirection="",pendingEditorTranslation=null;
  // Browser owns language packs; no fetch or remote translation fallback.
  const deviceTranslators={en:null,ar:null},deviceLoads={en:null,ar:null};
  let deviceJob=null;
  function deviceStatus(message){const el=$("#ed-device-status");if(el)el.textContent=message;}
  function refreshDeviceButtons(){
    for(const dir of ["en","ar"]){
      const el=$("#ed-device-"+dir);if(!el)continue;
      el.disabled=!!deviceLoads[dir]||!!deviceTranslators[dir];
      el.textContent=deviceTranslators[dir]?"جاهزة محليًا · "+(dir==="en"?"AR → EN":"EN → AR"):deviceLoads[dir]?"جاري التهيئة…":"تفعيل "+(dir==="en"?"AR → EN":"EN → AR");
    }
    const stop=$("#ed-device-stop");if(stop)stop.disabled=!deviceJob&&!Object.values(deviceLoads).some(Boolean)&&!Object.values(deviceTranslators).some(Boolean);
  }
  function cancelDeviceJob(){if(deviceJob){deviceJob.abort();deviceJob=null;}refreshDeviceButtons();}
  function stopDeviceMode(){
    cancelDeviceJob();
    for(const dir of ["en","ar"]){
      deviceLoads[dir]?.abort();deviceLoads[dir]=null;
      try{deviceTranslators[dir]?.destroy();}catch{}
      deviceTranslators[dir]=null;
    }
    refreshDeviceButtons();
    deviceStatus("اختياري · اضغط تفعيل لتنزيل حزمة اللغة محليًا إن لزم. التفعيل ينتهي عند إغلاق المحرر.");
  }
  async function enableDeviceTranslator(direction){
    if(!state.editing||!["en","ar"].includes(direction)||deviceLoads[direction]||deviceTranslators[direction])return false;
    if(typeof globalThis.Translator?.availability!=="function"||typeof globalThis.Translator?.create!=="function"){
      deviceStatus("المتصفح لا يدعم الترجمة على الجهاز. استخدم المكتبة أو التحرير اليدوي.");return false;
    }
    const controller=new AbortController(),session=enSession;
    deviceLoads[direction]=controller;refreshDeviceButtons();
    const options={sourceLanguage:direction==="en"?"ar":"en",targetLanguage:direction};
    const active=()=>state.editing&&session===enSession&&deviceLoads[direction]===controller&&!controller.signal.aborted;
    try{
      const availability=await globalThis.Translator.availability(options);
      if(!active())return false;
      if(!["available","downloadable","downloading"].includes(availability)){
        deviceStatus("الترجمة المحلية غير متاحة (المتصفح أو اللغة أو سياسة جهة العمل). لا يوجد بديل سحابي.");return false;
      }
      deviceStatus(availability==="available"?"جاري تهيئة محرك الترجمة المحلي…":"جاري تجهيز حزمة اللغة داخل المتصفح…");
      // This function is called only by an explicit user click.
      const translator=await globalThis.Translator.create({...options,signal:controller.signal,monitor(m){
        m.addEventListener("downloadprogress",e=>{if(active()&&Number.isFinite(e.loaded))deviceStatus("تنزيل حزمة اللغة · "+Math.round(Math.max(0,Math.min(1,e.loaded))*100)+"%");});
      }});
      if(!active()){try{translator.destroy()}catch{}return false;}
      deviceTranslators[direction]=translator;deviceStatus("الترجمة المحلية جاهزة. المسودة تحتاج مراجعة.");return true;
    }catch(e){if(active())deviceStatus("تعذّر التفعيل. راجع دعم المتصفح وسياسة جهة العمل والمساحة، أو حرّر النص يدويًا.");return false;}
    finally{if(deviceLoads[direction]===controller)deviceLoads[direction]=null;refreshDeviceButtons();}
  }
  // Mask exact protected values. Reject missing, added, changed, duplicate or reordered tokens.
  const DEVICE_TOKEN=/\{\{[^{}]+\}\}|https?:\/\/[^\s]+|[-+]?[0-9٠-٩۰-۹]+(?:[.,:٫٬/-][0-9٠-٩۰-۹]+)*(?:\s*[%٪])?/gu;
  const DEVICE_MARKER=/BEEHIVEPH[0-9]{4}END/g;
  function maskDeviceTokens(source){
    if(/BEEHIVEPH/i.test(source)||/\{\{|\}\}/.test(String(source).replace(/\{\{[^{}]+\}\}/g,"")))return null;
    const tokens=[];
    const text=String(source).replace(DEVICE_TOKEN,value=>{const i=tokens.length;tokens.push(value);return "BEEHIVEPH"+String(i).padStart(4,"0")+"END";});
    return tokens.length>9999?null:{text,tokens};
  }
  function restoreDeviceTokens(output,masked){
    const raw=String(output||"").trim();if(!raw)return null;
    const expected=masked.tokens.map((_,i)=>"BEEHIVEPH"+String(i).padStart(4,"0")+"END");
    if(JSON.stringify(raw.match(DEVICE_MARKER)||[])!==JSON.stringify(expected))return null;
    let index=0;const restored=raw.replace(DEVICE_MARKER,()=>masked.tokens[index++]);
    if(/BEEHIVEPH/i.test(restored)||JSON.stringify(restored.match(DEVICE_TOKEN)||[])!==JSON.stringify(masked.tokens))return null;
    if(/\{\{|\}\}/.test(restored.replace(/\{\{[^{}]+\}\}/g,"")))return null;
    return restored;
  }
  async function deviceTranslation(source,direction,active){
    const translator=deviceTranslators[direction];if(!translator)return null;
    cancelDeviceJob();const controller=new AbortController();deviceJob=controller;refreshDeviceButtons();
    const live=()=>active()&&deviceJob===controller&&!controller.signal.aborted;
    try{
      const masked=maskDeviceTokens(source);if(!masked)throw Error("invalid protected values");
      if(typeof translator.measureInputUsage==="function"){
        const usage=await translator.measureInputUsage(masked.text,{signal:controller.signal});
        if(!live())return null;if(Number.isFinite(translator.inputQuota)&&usage>translator.inputQuota)throw Error("quota");
      }
      if(!live())return null;deviceStatus("جاري إعداد مسودة على الجهاز…");
      const output=await translator.translate(masked.text,{signal:controller.signal});
      if(!live())return null;
      const result=restoreDeviceTokens(output,masked);
      if(!result){deviceStatus("المسودة غيّرت الحقول أو الروابط أو الأرقام أو ترتيبها. اكتب الترجمة يدويًا.");return null;}
      deviceStatus("مسودة من محرك المتصفح · راجع المعنى والجنس والشروط.");return result;
    }catch(e){if(live())deviceStatus("تعذّر إعداد المسودة المحلية أو النص أطول من الحد. عدّلها يدويًا.");return null;}
    finally{if(deviceJob===controller)deviceJob=null;refreshDeviceButtons();}
  }
  function editorVariants(){
    return Object.fromEntries([["body","#ed-body"],["f","#ed-f"],["en","#ed-en"],["enf","#ed-enf"]].map(([k,id])=>[k,$(id).value.trim()]));
  }
  function autoSyncEnabled(){return $("#ed-auto-sync").checked;}
  function clearTranslationDraft(){
    pendingEditorTranslation=null;
    $("#ed-suggestion").hidden=true;
    $("#ed-suggestion-text").textContent="";
  }
  function toggleAutoSync(){
    clearTimeout(enTimer);enRequest++;enBusy=null;enDraft="";cancelDeviceJob();clearTranslationDraft();
    enHint(autoSyncEnabled()?"التطابق الموثق أولًا؛ ترجمة الجهاز إن فعّلتها.":"تم إيقاف الاقتراح التلقائي. عدّل النصين يدويًا.");
  }
  function enHint(txt){const h=$("#ed-en-hint");if(h)h.textContent=txt||"";}
  function showTranslationDraft(direction,source,prior,text,variant="m",origin="memory"){
    pendingEditorTranslation={direction,source,prior,text,variant,session:enSession,origin};
    $("#ed-suggestion-text").textContent=text;
    $("#ed-suggestion-text").dir=direction==="en"?"ltr":"rtl";
    $("#ed-suggestion").hidden=false;
    enHint(origin==="device"?"مسودة آلية على الجهاز؛ راجع المعنى والجنس والإجراء قبل استخدامها.":"مسودة من تطابق كامل في المصدر؛ لم تتغير النسخة الحالية.");
  }
  function editorPair(direction,variant="m"){
    const ar=variant==="f"?"#ed-f":"#ed-body",en=variant==="f"?"#ed-enf":"#ed-en";
    return direction==="en"?[ar,en]:[en,ar];
  }
  async function translatePair(direction,force=false,variant="m"){
    const [src,dst]=editorPair(direction,variant);
    if(!state.editing||$(dst).readOnly)return false;
    cancelDeviceJob();clearTranslationDraft();
    const request=++enRequest,session=enSession;
    const source=$(src).value.trim(),prior=$(dst).value.trim();
    const active=()=>state.editing&&session===enSession&&request===enRequest&&$(src).value.trim()===source&&$(dst).value.trim()===prior&&!$(dst).readOnly;
    if(!source){enHint("اكتب النص أولًا.");return false;}
    if(!force&&variant==="m"&&$("#ed-body").value.trim()===enSrc&&$("#ed-en").value.trim()===syncedEn)return false;
    let candidate=localTranslation(source,direction,state.newMode?"rider":state.reply?.kind||"rider",variant),origin="memory";
    if(!candidate&&deviceTranslators[direction]){
      origin="device";candidate=await deviceTranslation(source,direction,active);if(!active())return false;
    }
    if(!candidate){enHint("لا يوجد اقتراح آمن. اكتب النص المقابل يدويًا أو فعّل ترجمة الجهاز إن كانت مدعومة.");return false;}
    if(protectedValues(candidate)!==protectedValues(source)){enHint("الحقول أو الأرقام مختلفة؛ راجع النصين.");return false;}
    if(candidate===prior){enHint("النص المقابل مطابق للمصدر الموجود.");return false;}
    if(!active())return false;showTranslationDraft(direction,source,prior,candidate,variant,origin);return true;
  }
  function applyTranslationDraft(){
    const d=pendingEditorTranslation;if(!d||d.session!==enSession||!state.editing)return false;
    const [src,dst]=editorPair(d.direction,d.variant);
    if($(src).value.trim()!==d.source||$(dst).value.trim()!==d.prior||$(dst).readOnly){clearTranslationDraft();return false;}
    $(dst).value=d.text;enDraft=d.text;$("#ed-variants-reviewed").checked=false;clearTranslationDraft();enHint("تم استخدام المسودة؛ راجع كل الصيغ قبل الحفظ.");return true;
  }
  async function translateToEn(force){return translatePair("en",force)}
  function scheduleTranslate(direction="en",variant="m"){
    if(!state.editing)return;
    $("#ed-variants-reviewed").checked=false;
    clearTimeout(enTimer);enRequest++;cancelDeviceJob();clearTranslationDraft();
    if($(editorPair(direction,variant)[1]).readOnly)return;
    syncDirection=direction;
    if(!autoSyncEnabled()){enHint("الاقتراح التلقائي متوقف.");return;}
    enTimer=setTimeout(()=>translatePair(direction,false,variant),650);
  }
  async function translateEditor(direction="en",variant="m"){clearTimeout(enTimer);return translatePair(direction,true,variant);}
  function variantsValid(v){
    return !!(v.body&&v.f&&v.en&&v.enf) &&
      [v.f,v.en,v.enf].every(text=>protectedValues(text)===protectedValues(v.body));
  }
  // Safe optional envelope draft: match complete standalone lines only. No body rewrite.
  function envelopeDraft(text,lang,gender,role,team,direction){
    if(!normalizedDirection(direction)||!["rider","captain"].includes(role)||!["normal","safety"].includes(team))return null;
    const lines=String(text).match(/[^\r\n]*(?:\r\n|\r|\n|$)/g).filter(Boolean);
    const value=i=>lines[i]?.replace(/\r\n$|[\r\n]$/,"").trim()||"";
    const eol=i=>lines[i]?.match(/\r\n$|[\r\n]$/)?.[0]||"";
    const visible=lines.map((_,i)=>i).filter(i=>value(i));
    if(visible.length<4)return null;
    const [g,intro]=visible,last=visible.at(-1),candidateThanks=visible[2];
    const nameToken="(\\{\\{(?:name|اسم العميل|اسم السائق|اسم الكابتن)\\}\\})";
    const ar=lang==="ar";
    const greet=ar?new RegExp("^حياك الله (?:عزيزي|عزيزتي|شريكنا|شريكتنا) "+nameToken+"[،,.]?$").exec(value(g)):new RegExp("^(?:Dear|Hello|Hi) "+nameToken+"[,]?$","i").exec(value(g));
    if(!greet)return null;
    const introOk=ar?/^(?:معك|معاك) (?:أحمد|\{\{اسم الموظف\}\}) من فريق (?:بولت|السلامة|بولت للسلامة)[.،]?$/.test(value(intro)):/^This is (?:Ahmed|\{\{اسم الموظف\}\}) from (?:the )?Bolt(?: Safety)?(?: team)?[.,]?$/i.test(value(intro));
    const signOk=ar?/^فريق بولت(?: للسلامة)?[.،]?$/.test(value(last)):/^(?:Bolt(?: Safety)?(?: Team)?|The Bolt(?: Safety)? Team)[.,]?$/i.test(value(last));
    if(!introOk||!signOk)return null;
    const thanksOk=ar?/^شكر(?:ًا|ا|اً) لتواصلك (?:معنا|معي)[.،]?$/.test(value(candidateThanks)):/^Thank you for contacting (?:us|me)[.]?$/i.test(value(candidateThanks));
    if(candidateThanks===last)return null;
    const firstBody=visible[thanksOk?3:2];
    if(firstBody===last||firstBody==null)return null;
    // Unknown or multi-purpose thank-you lines are not silently stripped or duplicated.
    if(!thanksOk&&(ar?/^شكر/.test(value(candidateThanks)):/^(?:Thank|Thanks) /i.test(value(candidateThanks))))return null;
    // Extra standalone thank-you lines elsewhere are ambiguous; no partial correction.
    if(visible.some(i=>i>candidateThanks&&i<last&&(ar?/^شكر(?:ًا|ا|اً) لتواصلك (?:معنا|معي)[.،]?$/.test(value(i)):/^Thank you for contacting (?:us|me)[.]?$/i.test(value(i)))))return null;
    const replace=(i,v)=>{lines[i]=v+eol(i)};
    const genderWord=role==="rider"?(gender==="f"?"عزيزتي":"عزيزي"):(gender==="f"?"شريكتنا":"شريكنا");
    replace(g,ar?"حياك الله "+genderWord+" "+greet[1]+"،":"Dear "+greet[1]+",");
    // Preserve known agent placeholder rather than substituting fixed data.
    const agent=value(intro).includes("{{اسم الموظف}}")?"{{اسم الموظف}}":ar?"أحمد":"Ahmed";
    replace(intro,ar?"معاك "+agent+" من فريق "+(team==="safety"?"السلامة":"بولت")+".":"This is "+agent+" from the Bolt "+(team==="safety"?"Safety ":"")+"team.");
    replace(last,ar?(team==="safety"?"فريق بولت للسلامة":"فريق بولت"):(team==="safety"?"Bolt Safety Team":"Bolt Team"));
    const thanks=ar?"شكرًا لتواصلك معنا.":"Thank you for contacting us.";
    if(thanksOk){
      if(direction==="inbound")replace(candidateThanks,thanks);
      else lines[candidateThanks]="";
    }else if(direction==="inbound"){
      lines.splice(intro+1,0,thanks+(eol(intro)||"\n"));
    }
    const result=lines.join("");
    if(protectedValues(result)!==protectedValues(text))return null;
    return result;
  }
  function proposeEnvelope(){
    const direction=normalizedDirection($("#ed-direction").value),c=state.kase,r=state.reply;
    const role=state.newMode?"rider":r?.kind;
    const section=state.newMode?$("#ed-cat").value:c?.section;
    const hub=state.sections.find(s=>s.id===section)?.hub;
    const team=hub==="hub-safety"?"safety":["hub-customers","hub-captains","hub-lost","hub-apology"].includes(hub)?"normal":"";
    const status=$("#ed-envelope-status");
    const fields=[["#ed-body","ar","m"],["#ed-f","ar","f"],["#ed-en","en","m"],["#ed-enf","en","f"]];
    const proposed=fields.map(([id,lang,g])=>$(id).readOnly?null:envelopeDraft($(id).value,lang,g,role,team,direction));
    if(proposed.some(v=>v===null)){status.textContent="الإطار غير معروف في صيغة واحدة أو أكثر. لم يتغير أي نص؛ راجعها يدويًا.";return false;}
    if(!window.confirm("تعديل إطار التحية والإنترو والشكر والتوقيع فقط في الصيغ الأربع، دون تغيير متن الرد؟"))return false;
    clearTimeout(enTimer);enRequest++;cancelDeviceJob();clearTranslationDraft();
    fields.forEach(([id],i)=>{$(id).value=proposed[i]});
    $("#ed-variants-reviewed").checked=false;status.textContent="تم اقتراح الإطار فقط؛ راجع النصوص الأربعة قبل الحفظ.";
    return true;
  }
  async function saveEdit(){
    clearTimeout(enTimer);enRequest++;cancelDeviceJob();
    if(pendingEditorTranslation)return toast("اعتمد المسودة أو تجاهلها قبل الحفظ.");
    const v=editorVariants(), c=state.kase,r=state.reply;
    if(!variantsValid(v))return toast("أكمل الصيغ الأربع وراجع تطابق الأرقام والحقول والروابط.");
    const direction=normalizedDirection($("#ed-direction").value);
    const changed=state.newMode||direction!==initialDirection||JSON.stringify(v)!==JSON.stringify(initialVariants);
    if((changed||!initialVariants||!state.kase||!state.reply||!overrideFor(state.kase,state.reply)?.variantsReviewed)&&!$("#ed-variants-reviewed").checked)return toast("أكد مراجعة الصيغ الأربع قبل الحفظ.");
    if(changed&&!window.confirm("راجعت الصيغ الأربع والإجراء والأعداد والمدة ومطابقتها للمصدر؟"))return;
    const priorOverrides=state.store.overrides,priorCustom=state.store.custom;
    $("#ed-save").disabled=true;
    try{
      if(state.newMode){
        const title=$("#ed-title").value.trim()||"كيس جديد",sec=$("#ed-cat").value,id="c"+Date.now().toString(36);
        const secName=(state.sections.find(s=>s.id===sec)||{}).name||"ردود عامة";
        state.store.custom=[...(priorCustom||[]),{id,title,caseLabel:"",section:sec,sectionName:secName,order:40,replies:[{id:id+"-r1",kind:"rider",stage:"",title,...v,direction,orig:"",fields:[],comp:null,full:true,review:true,variantsReviewed:true}]}];
        await persist();closeEditor();buildIndex();renderCards();state.section=sec;renderSection();openCase(id);toast("تمت إضافة الكيس للمراجعة");
      }else{
        const key=c.id+"|"+r.id,prior=priorOverrides[key]||{};
        const note=changed&&/^QA_NEUTRAL_DRAFT:/.test(prior.note||"")?"QA_DRAFT_EDITED: صياغة إضافية معدلة تحتاج مراجعة":changed&&/^(QA_FIXED|QA_APPROVED|QA_SPLIT):/.test(prior.note||"")?"QA_EDITED: تعديل جديد بعد المراجعة":prior.note;
        const readonly=$("#ed-body").readOnly;
        const next={...prior,direction,note,draftApproved:changed?false:prior.draftApproved,en:v.en,enf:v.enf,variantsReviewed:$("#ed-variants-reviewed").checked||(!changed&&prior.variantsReviewed===true),at:new Date().toISOString(),by:state.role==="editor"?"editor":"owner"};
        if(!readonly)Object.assign(next,{body:v.body,f:v.f});
        state.store.overrides={...priorOverrides,[key]:next};
        await persist();
        const saved=state.store.overrides[key];
        if(saved?.en!==v.en||saved?.enf!==v.enf||(!readonly&&(saved.body!==v.body||saved.f!==v.f)))throw Error("not saved");
        closeEditor();buildIndex();renderCards();openCase(c.id);toast("تم حفظ الصيغ المراجعة");
      }
    }catch(e){state.store.overrides=priorOverrides;state.store.custom=priorCustom;toast(saveErrorText(e));}
    finally{$("#ed-save").disabled=false;}
  }

  async function resetEdit() {
    const c = state.kase, r = state.reply;
    if (!c || !r) return;
    const id = c.id;
    delete state.store.overrides[`${c.id}|${r.id}`];
    try {
      buildIndex();                 /* يرجّع النص الإنجليزي الأصلي كمان، مش العربي بس */
      await persist();
      closeEditor();
      openCase(id);
      toast("رجعت للنسخة الأصلية");
    } catch (e) { toast(saveErrorText(e)); }
  }

  // الحذف في الداشبورد = أرشفة: الكيس يخرج من المكتبة المنشورة ويفضل في المخزن بتاريخه.
  async function archiveCase() {
    const c = state.kase;
    if (!c || !c.custom) return;
    const entry = (state.store.custom || []).find((x) => x.id === c.id);
    if (!entry) return;
    const before = { archived: entry.archived, archivedAt: entry.archivedAt };
    entry.archived = true;
    entry.archivedAt = new Date().toISOString();
    try {
      await persist(); buildIndex(); renderCards();
      openSection(c.section);
      toast("اتأرشف الكيس في الداشبورد — المكتبة المنشورة لم تتغير");
    } catch (e) {
      Object.assign(entry, before);
      toast(saveErrorText(e));
    }
  }

  // حذف نهائي: للكيس اللي عمره ما اتنشر، أو بتأكيد بكتابة الاسم بالظبط.
  async function purgeCase() {
    const c = state.kase;
    if (!c || !c.custom) return;
    const published = await publishedReplyIds();
    const wasPublished = published.has(c.id) || (c.replies || []).some((r) => published.has(r.id));
    if (wasPublished) {
      const typed = window.prompt("الكيس ده اتنشر قبل كده. لو عايز تشيله نهائي اكتب اسمه بالظبط:\n" + c.title, "");
      if (String(typed == null ? "" : typed).trim() !== String(c.title || "").trim()) {
        toast("اتلغى — الكيس ما اتشالش");
        return;
      }
    } else if (!window.confirm("حذف نهائي للكيس «" + c.title + "»؟ الكيس ده عمره ما اتنشر، ومش هيتشال من أي نسخة منشورة.")) {
      return;
    }
    const removed = (state.store.custom || []).find((x) => x.id === c.id);
    state.store.custom = (state.store.custom || []).filter((x) => x.id !== c.id);
    try {
      await persist(); buildIndex(); renderCards();
      openSection(c.section);
      toast("اتحذف الكيس من المخزن — المكتبة المنشورة لم تتغير");
    } catch (e) {
      if (removed) state.store.custom = [...(state.store.custom || []), removed];
      toast(saveErrorText(e));
    }
  }

  /* ---------- المؤرشف: الكيس المؤرشف بيتشاف ويرجع/يتشال من هنا ---------- */
  // سجل الحذف: مين حذف إيه وامتى. بيفضل آخر ٢٠٠ حركة، وبيتحفظ مع المخزن.
  function auditEntry(log, entry) {
    const list = Array.isArray(log) ? log.slice() : [];
    list.unshift(entry);
    return list.slice(0, 200);
  }

  function archivedWhen(iso) {
    const d = new Date(String(iso || ""));
    if (isNaN(d.getTime())) return "—";
    try { return d.toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" }); }
    catch (e) { return d.toISOString().slice(0, 16).replace("T", " "); }
  }

  function updateArchivedBadge() {
    const badge = $("#archived-count");
    if (!badge) return;
    const n = (state.archivedCases || []).length;
    badge.textContent = fmtNum(n);
    badge.hidden = !n;
  }

  // رجّع الكيس للمكتبة: نشيل علامة الأرشفة، والمزامنة بتنشره تاني
  async function restoreCase(id) {
    const entry = (state.store.custom || []).find((x) => x.id === id);
    if (!entry || !entry.archived) return;
    const before = { archived: entry.archived, archivedAt: entry.archivedAt };
    delete entry.archived;
    delete entry.archivedAt;
    try {
      await persist();
      buildIndex(); renderCards(); renderArchived();
      toast("رجعت الكيس في الداشبورد — المكتبة المنشورة لم تتغير");
    } catch (e) {
      Object.assign(entry, before);
      toast(saveErrorText(e));
    }
  }

  // حذف نهائي لكيس مؤرشف: بيتأكد الأول، وبيتسجل في سجل الحذف
  async function purgeArchivedCase(id) {
    const entry = (state.store.custom || []).find((x) => x.id === id);
    if (!entry) return;
    if (!window.confirm("حذف نهائي للكيس «" + (entry.title || "") + "»؟ مش هينفع ترجعه، وهيتشال من المخزن خالص.")) return;
    state.store.custom = (state.store.custom || []).filter((x) => x.id !== id);
    state.store.audit = auditEntry(state.store.audit, {
      at: new Date().toISOString(),
      by: state.role === "editor" ? "editor" : "owner",
      action: "purge-archived",
      id: entry.id, title: entry.title || "", section: entry.section || "",
    });
    try {
      await persist();
      buildIndex(); renderCards(); renderArchived();
      // السجل لازم يتحفظ فعلًا: لو السيرفر رجّع المخزن من غير السطر، نقولها بصراحة
      const logged = (state.store.audit || []).some((a) => a && a.action === "purge-archived" && a.id === entry.id);
      toast(logged ? "اتحذف نهائي — واتسجل في سجل الحذف"
        : "اتحذف نهائي — لكن سجل الحذف مش اتحفظ على السيرفر (الـWorker محتاج ينشر)");
    } catch (e) {
      state.store.custom = [...(state.store.custom || []), entry];
      toast(saveErrorText(e));
    }
  }

  function renderArchived() {
    const list = $("#archived-list");
    if (!list) return;
    updateArchivedBadge();
    const box = $("#archived-search");
    const q = arNorm(box ? box.value : "");
    const all = (state.archivedCases || []).slice().sort((a, b) => String(b.archivedAt || "").localeCompare(String(a.archivedAt || "")));
    const items = q ? all.filter((c) => arNorm([c.title, c.sectionName || "", c.section || ""].join(" ")).includes(q)) : all;
    list.innerHTML = "";
    if (!items.length) {
      list.innerHTML = `<div class="list-empty">${all.length ? "مفيش نتائج في المؤرشف." : "مفيش كيسات مؤرشفة. اللي بتحذفه من الداشبورد بييجي هنا."}</div>`;
      return;
    }
    for (const c of items) {
      const row = document.createElement("div");
      row.className = "arch-row";
      const main = document.createElement("span");
      main.className = "arch-main";
      main.innerHTML = `<strong>${esc(c.title || "كيس")}</strong><small>${esc(c.sectionName || sectionNameOf(c) || c.section || "")} · اترشف ${esc(archivedWhen(c.archivedAt))}</small>`;
      const actions = document.createElement("span");
      actions.className = "arch-actions";
      const back = document.createElement("button");
      back.type = "button"; back.className = "mini-btn"; back.textContent = "رجّع للمكتبة";
      back.onclick = () => restoreCase(c.id);
      const kill = document.createElement("button");
      kill.type = "button"; kill.className = "link-btn danger"; kill.textContent = "احذف نهائي";
      kill.onclick = () => purgeArchivedCase(c.id);
      actions.append(back, kill);
      row.append(main, actions);
      list.append(row);
    }
  }

  // الردود اللي في النسخة المنشورة، عشان نعرف الكيس ده اتنشر ولا لأ
  let publishedIdsCache = null;
  async function publishedReplyIds() {
    if (publishedIdsCache) return publishedIdsCache;
    const lib = await api("/api/library.json");
    const ids = new Set();
    for (const c of (lib && lib.cases) || []) {
      ids.add(c.id);
      for (const r of c.replies || []) ids.add(r.id);
    }
    publishedIdsCache = ids;
    return ids;
  }

  // الردود اللي بتختفي بسبب أرشفة مقصودة — الحماية تسمح بيها، وتمنع أي اختفاء تاني
  function archivedReplyIds(store) {
    const out = new Set();
    for (const c of (store && store.custom) || []) {
      if (!c || !c.archived) continue;
      for (const r of c.replies || []) if (r && r.id) out.add(r.id);
    }
    return out;
  }

  function saveErrorText(e) {
    const st = e && e.status;
    const body = (e && e.payload) || {};
    const kb = (n) => fmtNum(Math.round(Number(n || 0) / 1024));
    if (st === 413) {
      return body.size && body.limit
        ? "المكتبة أكبر من المسموح (" + kb(body.size) + " كيلو من " + kb(body.limit) + ") — لم يتم الحفظ"
        : "المكتبة أكبر من المسموح — لم يتم الحفظ";
    }
    if (st === 401) return "انتهت الجلسة — سجّل الدخول من جديد ثم أعد المحاولة";
    if (st === 409) return body.error === "store unreadable"
      ? "المخزن على السيرفر غير مقروء — لم يتم الحفظ، أبلغ الدعم"
      : "المكتبة اتغيّرت من مكان تاني — حدّث الصفحة (F5) وجرّب تاني";
    if (st === 500) return "السيرفر رفض الحفظ (خطأ داخلي " + (body.error || "") + ") — جرّب تاني بعد لحظة";
    if (st === 400) return "البيانات اترفضت من السيرفر (" + (body.error || "طلب غير صالح") + ") — لم يتم الحفظ";
    if (st === 0 || st === undefined) return "تعذّر الاتصال بالسيرفر — راجع النت وجرّب تاني (لم يتم الحفظ)";
    return "تعذّر الحفظ (كود " + st + ")";
  }
  async function persist() {
    const payload = { v: 1, baseUpdated: state.store.updated || null, overrides: state.store.overrides, settings: state.store.settings || {},
      custom: state.store.custom || [], layout: state.store.layout || {},
      discounts: state.store.discounts || [], discs: state.store.discs || {},
      audit: state.store.audit || [] };
    const body = JSON.stringify(payload);
    // الخطأ بيمر زي ما هو: api() بيرفع status + payload، و saveErrorText بتحوّلهم لرسالة واضحة
    const out = await api("/api/store", { method: "PUT", body });
    state.store = { ...state.store, ...out };
    const status=$("#sync-status");if(status)status.textContent="اتحفظت التعديلات في الداشبورد فقط. مزامنة مكتبة ويندوز تحتاج مراجعة المالك.";
  }

  /* ---------- sections: add / rename / delete ---------- */
  function openSecDialog(mode) {
    const dlg = $("#sec-dialog");
    const sec = mode === "edit" ? state.sections.find((x) => x.id === state.section) : null;
    $("#sec-msg").textContent = "";
    $("#sec-move-wrap").hidden = true;
    $("#sec-dialog-title").textContent = mode === "edit" ? "تعديل القسم" : "قسم جديد";
    $("#sec-name").value = sec ? sec.name : "";
    $("#sec-name").dataset.secId = sec ? sec.id : "";
    $("#sec-desc").value=sec?.desc||"";
    $("#sec-del").hidden = mode !== "edit";
    $("#sec-del").textContent = "حذف القسم";
    dlg.returnValue = "";
    dlg.showModal();
    setTimeout(() => $("#sec-name").focus(), 40);
  }

  async function deleteSection() {
    const sec = state.sections.find((x) => x.id === state.section);
    if (!sec) return;
    const inside = state.cases.filter((c) => c.section === sec.id);
    const lay = layout();
    if (inside.length && $("#sec-move-wrap").hidden) {
      const targets = state.sections.filter((x) => x.id !== sec.id);
      if (!targets.length) { $("#sec-msg").textContent = "مفيش سيكشن تاني ينقلوا عليه."; return; }
      $("#sec-move-wrap").hidden = false;
      $("#sec-move-note").textContent = `القسم فيه ${fmtNum(inside.length)} كيس. اختار يروحوا فين، وبعدها اضغط «تأكيد الحذف».`;
      $("#sec-move-to").innerHTML = targets.map((x) => `<option value="${esc(x.id)}">${esc(x.name)} (${fmtNum(x.count)})</option>`).join("");
      $("#sec-del").textContent = "تأكيد الحذف";
      return;
    }
    if (inside.length) {
      const to = $("#sec-move-to").value;
      if (!to) { $("#sec-msg").textContent = "اختار سيكشن ينقلوا عليه."; return; }
      for (const c of inside) lay.moves[c.id] = to;
    }
    if (sec.customSection) lay.sections = (lay.sections || []).filter((x) => x.id !== sec.id);
    else lay.hidden = [...(lay.hidden || []), sec.id];
    if (lay.names) delete lay.names[sec.id];
    const hub = sec.hub;
    try {
      await persist();
      buildIndex(); renderCards();
      $("#sec-dialog").close();
      state.hub = hub;
      renderHub(); showView("hub");
      toast("تم حذف القسم");
    } catch (e) { $("#sec-msg").textContent = saveErrorText(e); }
  }

  function openMoveDialog() {
    const c = state.kase;
    if (!c) return;
    $("#move-target").innerHTML = state.hubs.map((h) => `<optgroup label="${esc(h.name)}">` +
      state.sections.filter((x) => x.hub === h.id).map((x) =>
        `<option value="${esc(x.id)}"${x.id === c.section ? " selected" : ""}>${esc(x.name)}</option>`).join("") +
      "</optgroup>").join("");
    $("#move-dialog").returnValue = "";
    $("#move-dialog").showModal();
  }

  /* ---------- copy / export ---------- */
  function emptyFieldLabel(r) {
    if (!r) return null;
    const raw = (r.body || "") + " " + (r.f || "") + " " + (r.orig || "");
    const toks = [...new Set((raw.match(/\{\{([^}]+)\}\}/g) || []).map((t) => t.replace(/[{}]/g, "").trim()))];
    for (const t of toks) {
      if (!t || t === "اسم العميل" || t === "name") continue;
      if (!(state.fieldVals[t] || "").trim()) return t.replace(/^اسم\s+/, "");
    }
    return null;
  }

  async function copyBlock(c, r, btn, name=party(r.kind).name) {
    const issue=copyIssue(c,r); if(issue){toast(issue);return;}
    const src = state.lang === "en" ? enFor(r, name) : textFor(r, name);
    const text = cleanCopy(src);
    if (!text) { toast(state.lang === "en" ? "مفيش إنجليزي للرد ده" : "مفيش نص في المرحلة دي"); return; }
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      let copied=false;
      try{document.body.appendChild(ta);ta.select();copied=document.execCommand("copy");}catch{}finally{ta.remove();}
      if(!copied){toast("تعذّر النسخ. جرّب مرة أخرى.");return;}
    }
    const label = btn.querySelector("span") || btn, old = label.textContent;
    label.textContent = "تم النسخ ✓";
    btn.classList.add("copied");
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { label.textContent = old; btn.classList.remove("copied"); }, 2000);
    const usage=getUsage(),key=familyKey(state.kase||c);usage[key]={...usage[key],copies:(Number(usage[key]?.copies)||0)+1,lastCopy:Date.now()};setUsage(usage);
    toast("تم نسخ الرد");
  }

  function exportJson() {
    const data = { v: 1, app: "bolt-support-templates", exported_at: new Date().toISOString(),
      overrides: state.store.overrides, settings: state.store.settings || {}, custom: state.store.custom || [], layout: state.store.layout || {} };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `bolt-cases-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast("تم تصدير التعديلات");
  }

  async function importJson(file) {
    const before=structuredClone(state.store);
    try {
      const data = JSON.parse(await file.text());
      if(Array.isArray(data.translations)||Array.isArray(data.supplements)||Array.isArray(data.repairs)||Array.isArray(data.sourceReview)||Array.isArray(data.newDraftCases)||Array.isArray(data.splitPhone)){
        const fresh=await api("/api/store");
        if((fresh.updated||null)!==(state.store.updated||null))throw Error("stale store");
        let applied=0,skipped=0,added=0;
        for(const v of data.translations||[]){
          const c=state.cases.find(x=>x.id===v.caseId),r=c?.replies.find(x=>x.id===v.replyId);
          const key=c&&r?c.id+"|"+r.id:"",old=key?state.store.overrides[key]:null;
          const source=latinDigits(old?.body||r?.body||"").trim(),en=latinDigits(v.en||"").trim();
          if(!r||r.review||r.missing||c.internal||r.comp||r.prov!=="src"||r.en||r.enf||old?.en||!en||source!==latinDigits(v.source||"").trim()||protectedValues(source)!==protectedValues(en)){skipped++;continue}
          state.store.overrides[key]={...old,en,at:new Date().toISOString(),by:"owner"};applied++;
        }
        let repaired=0,held=0;
        for(const v of data.repairs||[]){
          const c=state.cases.find(x=>x.id===v.caseId)||state.cases.find(x=>x.replies.some(r=>r.id===v.replyId));
          const r=c?.replies.find(x=>x.id===v.replyId);
          const key=c&&r?c.id+"|"+r.id:"",old=key?state.store.overrides[key]:null;
          const source=latinDigits(old?.body||r?.body||"").trim(), supplied=latinDigits(v.source||"").trim();
          const body=latinDigits(v.body||"").trim(), en=latinDigits(v.en||"").trim(),hold=String(v.hold||"").trim().slice(0,180);
          if(state.role!=="owner"||!r||r.missing||c.internal||r.comp||r.prov!=="src"||r.en||r.enf||old?.en||old?.body||!supplied||!body||!en||
             (source!==supplied && source!==explicitFields(supplied))||fixedValues(supplied)!==fixedValues(body)||protectedValues(body)!==protectedValues(en)){
            skipped++;continue;
          }
          const note=(hold||r.review)?"QA_HOLD: "+(hold||"النص الأصلي معلّم للمراجعة"):"QA_FIXED: حقول اختيارية وترجمة مقابلة للمصدر";
          state.store.overrides[key]={body,en,note,at:new Date().toISOString(),by:"owner"};
          applied++;repaired++;if(note.startsWith("QA_HOLD:"))held++;
        }
        let archived=0,moved=0,sourceAdded=0;
        if(Array.isArray(data.sourceReview)&&state.role==="owner"){
          for(const v of data.sourceReview){
            const c=state.cases.find(x=>x.id===v.caseId)||state.cases.find(x=>x.replies.some(r=>r.id===v.replyId));
            if(!c||c.internal)continue;
            if(v.moveTo && state.sections.some(sc=>sc.id===v.moveTo) && c.section===v.expectedSection){
              state.store.layout=state.store.layout||{};state.store.layout.moves=state.store.layout.moves||{};state.store.layout.moves[c.id]=v.moveTo;moved++;continue;
            }
            const r=c.replies.find(x=>x.id===v.replyId),key=r?c.id+"|"+r.id:"",old=state.store.overrides[key];
            if(!r||r.fragment)continue;
            if(v.archive===true && v.caseId==="p301" && v.replyId==="p301-rider" && r.missing && r.prov==="ours" && !old?.body && !old?.en && c.replies.some(x=>x.id==="p301-rider-s2"&&!x.missing&&x.prov==="src"&&String(overrideFor(c,x)?.body||x.body||"").trim())){
              state.store.overrides[key]={body:"",note:"QA_FRAGMENT: صفحة متعددة الفروع؛ العنوان الفارغ ليس ردًا",at:new Date().toISOString(),by:"owner"};archived++;continue;
            }
            const sourceNorm=x=>String(x||"").normalize("NFKC").replace(/[\s\p{P}\p{M}]+/gu,"");
            if(sourceNorm(r.orig)!==sourceNorm(v.expectedOriginal))continue;
            const matchesExpectedActive=String(old?.body??r.body??"").trim()===String(v.expectedActiveBody??v.expectedBody??"").trim()&&String(old?.en||"").trim()===String(v.expectedOverrideEn||"").trim()&&String(old?.at||"")===String(v.expectedOverrideAt||"");
            // Archive a combined reply only when the original and active version match,
            // and all three independent source branches remain available.
            if(v.archiveComposite===true && r.id==="p310-rider" && c.id==="p310" && matchesExpectedActive &&
               ["p310-rider-s3","p310-rider-s5","p310-rider-s6"].every(id=>c.replies.some(x=>x.id===id&&!x.fragment&&!x.missing&&x.prov==="src"&&x.body?.trim()&&x.en?.trim()))){
              state.store.overrides[key]={...old,note:"QA_FRAGMENT: تجميع 3 ردود منفصلة؛ كل رد محفوظ في فرعه الأصلي",at:new Date().toISOString(),by:"owner"};archived++;continue;
            }
            if(v.reviewDraft===true && r.prov==="draft" && r.review && !r.qualityHold && matchesExpectedActive &&
               String(old?.en??r.en??"").trim()===String(v.expectedEnglish||"").trim() &&
               String(old?.body??r.body??"").trim() && String(old?.en??r.en??"").trim() &&
               protectedValues(old?.body??r.body)===protectedValues(old?.en??r.en)){
              state.store.overrides[key]={body:old?.body??r.body,en:old?.en??r.en,draftApproved:true,note:"QA_NEUTRAL_DRAFT: صياغة استفسار أو تعاطف، راجعت اللغتين دون إجراء أو وعد",at:new Date().toISOString(),by:"owner"};applied++;repaired++;continue;
            }
            if(v.neutralDraft===true && r.prov==="ours" && matchesExpectedActive && v.body?.trim()&&v.en?.trim() &&
               protectedValues(v.body)===protectedValues(v.en)){
              state.store.overrides[key]={body:latinDigits(v.body),en:latinDigits(v.en),note:"QA_NEUTRAL_DRAFT: صياغة إضافية غير واردة في المصدر؛ دون إجراء أو وعد",at:new Date().toISOString(),by:"owner"};applied++;repaired++;continue;
            }
            const duplicateSources={"lost-found-captain":"p645-captain","lost-general-captain":"p710-captain","lost-notfound-captain":"p644-captain"};
            if(v.archiveDuplicate===true && r.prov==="ours" && matchesExpectedActive&&
               duplicateSources[r.id]===v.sourceReplyId && state.cases.some(x=>x.replies.some(a=>a.id===v.sourceReplyId&&a.prov==="src"&&!a.fragment&&!a.missing&&a.kind===r.kind))){
              state.store.overrides[key]={body:old?.body??r.body??"",en:old?.en??r.en??"",note:"QA_FRAGMENT: صيغة إضافية مكررة؛ الرد الموثق محفوظ في نفس مجموعة المفقودات",at:new Date().toISOString(),by:"owner"};archived++;continue;
            }
            if(v.confirmSource===true && r.prov==="ours" && String(old?.body??r.body??"").trim()===String(v.expectedActiveBody??v.expectedBody??"").trim() && String(old?.en||"").trim()===String(v.expectedOverrideEn||"").trim() && v.body?.trim() && v.en?.trim() && protectedValues(v.body)===protectedValues(v.en)){
              state.store.overrides[key]={body:latinDigits(v.body),en:latinDigits(v.en),note:qaNoteStamp("QA_OWNER_APPROVED",latinDigits(v.body),"موافقة المالك؛ مفيش مرجع مصدر مسجّل"),at:new Date().toISOString(),by:"owner"};
              applied++;repaired++;continue;
            }
            if(v.archive===true && r.prov==="ours" && r.missing && !old?.body && !old?.en && !String(r.body||"").trim() && c.replies.some(x=>x!==r&&!x.missing&&String(overrideFor(c,x)?.body||x.body||"").trim())){
              state.store.overrides[key]={body:"",note:"QA_FRAGMENT: صفحة متعددة الفروع؛ العنوان الفارغ ليس ردًا",at:new Date().toISOString(),by:"owner"};archived++;continue;
            }
            if(r.prov!=="src")continue;
            if(v.enOnly?.trim() && old?.body && !old?.en && String(old.body).replace(/\s+/g," ").trim()===String(v.expectedBody||"").replace(/\s+/g," ").trim() && protectedValues(normName(old.body))===protectedValues(normName(v.enOnly))){
              state.store.overrides[key]={...old,en:latinDigits(v.enOnly),at:new Date().toISOString(),by:"owner"};applied++;continue;
            }
            if(old?.body||old?.en)continue;
            if(v.body?.trim()&&v.en?.trim()&&protectedValues(v.body)===protectedValues(v.en)&&String(r.body||"").trim()===String(v.expectedBody||"").trim()){
              state.store.overrides[key]={body:latinDigits(v.body),en:latinDigits(v.en),note:"QA_HOLD: تصحيح مطابق للنص المرفق؛ تحقق من الإجراء قبل الاستخدام",at:new Date().toISOString(),by:"owner"};applied++;repaired++;held++;continue;
            }
            if(v.archive===true && (r.missing||r.gap?.includes("ترحيب فقط")) && c.replies.some(x=>x!==r&&!x.missing&&String(overrideFor(c,x)?.body||x.body||"").trim())){
              state.store.overrides[key]={body:r.body||"",note:"QA_FRAGMENT: جزء مكرر أو ترحيب مفصول عن الرد في الاستخراج السابق",at:new Date().toISOString(),by:"owner"};archived++;
            }
          }
        }
        const ids=new Set((state.store.custom||[]).map(c=>c.id));
        if(state.role==="owner")for(const v of data.splitPhone||[]){
          const c=state.cases.find(x=>x.id==="p302"),r=c?.replies.find(x=>x.id==="p302-rider-s8"),key="p302|p302-rider-s8",old=state.store.overrides[key];
          const extra=v.extra;
          if(!r||!old||ids.has("split-p302-deadline")||old.at!==v.expectedAt||old.body!==v.expectedBody||old.en!==v.expectedEn||
            !v.body?.trim()||!v.en?.trim()||!extra?.body?.trim()||!extra?.en?.trim()||!extra?.orig?.trim()||
            protectedValues(v.body)!==protectedValues(v.en)||protectedValues(extra.body)!==protectedValues(extra.en)||
            !/^http:\/\/wiki\.boltksa\.team\//.test(extra.sourceRef||"")){skipped++;continue;}
          state.store.overrides[key]={...old,body:latinDigits(v.body),en:latinDigits(v.en),note:"QA_SPLIT: تم فصل رد الموافقة عن انتهاء مدة البلاغ وفق المصدر",at:new Date().toISOString(),by:"owner"};
          state.store.custom.push({id:"split-p302-deadline",parentId:c.id,title:c.title,section:c.section,sectionName:c.sectionName,replies:[{...extra,id:"p302-rider-deadline",kind:"rider",prov:"src",sourceVerified:true,review:true}]});
          ids.add("split-p302-deadline");applied++;repaired++;sourceAdded++;
        }
        if(state.role==="owner")for(const v of data.newDraftCases||[]){
          if(!/^draftcase-[a-z0-9-]{1,30}$/.test(v.id)||ids.has(v.id)||!v.title?.trim()||!state.sections.some(x=>x.id===v.section)||!Array.isArray(v.replies))continue;
          const replies=v.replies.filter(r=>["rider","captain"].includes(r.kind)&&r.body?.trim()&&r.en?.trim()&&protectedValues(r.body)===protectedValues(r.en)).map(r=>({...r,prov:"draft",review:true,orig:""}));
          if(replies.length!==v.replies.length||!replies.length)continue;
          state.store.custom.push({id:v.id,title:v.title,section:v.section,replies});ids.add(v.id);added+=replies.length;
          if(v.reviewedNeutral===true)for(const r of replies)state.store.overrides[v.id+"|"+r.id]={body:r.body,en:r.en,note:"QA_NEUTRAL_DRAFT: استفسار أو تعاطف دون إجراء غير موثق",draftApproved:true,by:"owner",at:new Date().toISOString()};
        }
        if(Array.isArray(data.verifiedSupplements)&&state.role==="owner"){
          for(const v of data.verifiedSupplements){
            const c=state.cases.find(x=>x.id===v.parentId);
            if(!c||c.internal||ids.has(v.id)||!Array.isArray(v.replies))continue;
            const replies=v.replies.filter(r=>["rider","captain"].includes(r.kind)&&r.body?.trim()&&r.en?.trim()&&r.orig?.trim()&&/^http:\/\/wiki\.boltksa\.team\//.test(r.sourceRef||"")&&protectedValues(r.body)===protectedValues(r.en)).map(r=>({...r,prov:"src",sourceVerified:true,review:true}));
            if(!replies.length)continue;
            state.store.custom.push({id:v.id,parentId:c.id,title:c.title,section:c.section,sectionName:c.sectionName,replies});ids.add(v.id);sourceAdded+=replies.length;
          }
        }
        for(const v of data.supplements||[]){
          const c=state.cases.find(x=>x.id===v.parentId)||state.cases.find(x=>x.replies.some(r=>r.id.startsWith(v.parentId+"-")));
          if(!c||c.internal||ids.has(v.id)||!Array.isArray(v.replies)||!v.replies.length)continue;
          const replies=v.replies.filter(r=>["rider","captain"].includes(r.kind)&&r.body?.trim()&&r.en?.trim()&&protectedValues(r.body)===protectedValues(r.en)).map(r=>({...r,prov:"draft",review:true,orig:""}));
          if(!replies.length)continue;
          state.store.custom.push({id:v.id,parentId:c.id,title:c.title,section:c.section,sectionName:c.sectionName,replies});ids.add(v.id);added+=replies.length;
          if(state.role==="owner"&&v.reviewedNeutral===true)for(const r of replies)state.store.overrides[c.id+"|"+r.id]={body:r.body,en:r.en,note:"QA_NEUTRAL_DRAFT: استفسار أو تعاطف دون إجراء غير موثق",draftApproved:true,by:"owner",at:new Date().toISOString()};
        }
        if(!applied&&!added&&!archived&&!moved&&!sourceAdded){toast("لا توجد إضافات جديدة مطابقة للمصدر");return}
        await persist();buildIndex();renderCards();showView("home");
        const status=$("#sync-status");status.textContent="تم حفظ "+applied+" ترجمة مراجعة و"+added+" صياغة مقترحة · إصلاح "+repaired+" قالب · موقوف للمراجعة "+held+" · تم تجاوز "+skipped+" رد موجود أو مختلف المصدر · أجزاء مكررة "+archived+" · نقل "+moved+" · ردود من الويكي "+sourceAdded;
        toast(status.textContent);return;
      }
      const ov = data.overrides || {};
      const clean = {};
      for (const [k, v] of Object.entries(ov)) if(v && (typeof v.body==="string" || typeof v.en==="string" && v.en.trim())) {
        clean[k]={...(typeof v.body==="string"?{body:v.body}:{}),...(typeof v.en==="string"?{en:v.en}:{}),...(typeof v.f==="string"?{f:v.f}:{}),...(typeof v.enf==="string"?{enf:v.enf}:{}),...(v.variantsReviewed===true&&["body","f","en","enf"].every(k=>typeof v[k]==="string"&&v[k].trim())?{variantsReviewed:true,direction:normalizedDirection(v.direction)}:{variantsReviewed:false,direction:""}),at:v.at||new Date().toISOString(),by:v.by};
      }
      const fresh=await api("/api/store");
      if((fresh.updated||null)!==(state.store.updated||null))throw Error("stale store");
      for(const [k,v] of Object.entries(clean))state.store.overrides[k]={...state.store.overrides[k],...v};
      if(data.layout && typeof data.layout==="object")state.store.layout={...state.store.layout,...data.layout};
      if (data.settings && typeof data.settings === "object") state.store.settings = {...state.store.settings,...data.settings};
      if (Array.isArray(data.custom)) {
        const cases=new Map((state.store.custom||[]).map(c=>[c.id,c]));
        for(const c of data.custom)if(c && c.id && !cases.has(c.id))cases.set(c.id,c);
        state.store.custom=[...cases.values()];
      }
      await persist(); buildIndex(); renderCards();
      if (state.view === "section") renderSection();
      toast("تم الاستيراد");
    } catch (e) { state.store=before;toast("تعذّر الاستيراد — " + saveErrorText(e)); }
  }

  /* ---------- theme / gate ---------- */
  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("bt-theme", t); } catch (e) {}
  }
  function initTheme() {
    let t = "dark";
    try { t = localStorage.getItem("bt-theme") || "dark"; } catch (e) {}
    setTheme(t);
  }
  function showGate() { $("#app").hidden = true; $("#gate").hidden = false; setTimeout(() => $("#gate-pass").focus(), 50); }
  function showApp() { $("#gate").hidden = true; $("#app").hidden = false; }

  async function login(password) {
    const res = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) });
    if (!res.ok) throw new Error(res.status === 429 ? "429" : "bad");
  }

  async function boot() {
    initTheme();
    buildIndex();
    renderCards();
    try {
      const sess = await api("/api/session");
      state.role = (sess && sess.role) === "editor" ? "editor" : "owner";
      if (state.role !== "owner") {
        const pb = $("#pass-btn"), ib = $("#import-btn"), inf = $("#import-file");
        $("#sync-library").hidden=true;
        if (pb) pb.hidden = true;
        if (ib) ib.hidden = true;
        if (inf) inf.remove();
      }
      await loadStore();
      showApp();
    } catch (e) { showGate(); }
    showView("home");
  }

  async function loadStore() {
    const s = await api("/api/store");
    state.store = { v: 1, overrides: (s && s.overrides) || {}, settings: (s && s.settings) || {},
      custom: (s && s.custom) || [],
      discounts: (s && Array.isArray(s.discounts)) ? s.discounts : [],
      discs: (s && s.discs && typeof s.discs === "object") ? s.discs : {},
      layout: (s && s.layout) || { sections: [], hidden: [], names: {}, moves: {} },
      audit: (s && Array.isArray(s.audit)) ? s.audit : [], updated: s && s.updated };
    buildIndex(); renderCards();
    buildFontPanel();
    /* العدّاد لازم يقرا من النسخة المنشورة نفسها: الملفات المولّدة ممكن تكون أقدم من library.json */
    capturePublishedReady(null);
    try {
      const lib = await api("/api/library.json",{cache:"no-store"});
      if (lib && Array.isArray(lib.cases)) {
        capturePublishedReady(lib);
        state.publishedCounts = { cases: lib.cases.length, replies: lib.cases.reduce((n, c) => n + ((c.replies || []).length), 0) };
        buildIndex(); renderCards();
      }
    } catch (e) {}
    /* لا نرفع المكتبة عند مجرد الفتح: النسخة المنشورة على /api/library.json
       ممكن تكون أحدث من اللي في الملفات الجوّه، وفتح الصفحة مايصحّ يكتب عليها.
       الرفع بيحصل فقط بعد مزامنة صريحة للمالك وتحقق السيرفر من النسخة الحالية. */
  }


  /* ---------- library export ----------
     One fixed-shape JSON for the desktop app: hubs, sections, cases, replies
     (ready + original, masculine + feminine). Nothing internal goes in:
     no store, no settings beyond the agent name, no staff-only replies. */
  const NAME_TOKEN = "{{اسم العميل}}";
  const normName = (t) => String(t || "").replace(/\{\{\s*name\s*\}\}/g, NAME_TOKEN);
  const withAgent = (t) => String(t || "").replace(/معك (?:أحمد|\{\{اسم الموظف\}\}) /g, `معك ${agentName()} `);
  /* الإنجليزي بنفس الميكانيزم: «This is {{اسم الموظف}}» بيتحوّل لاسم الموظف وقت النشر.
     الاسم في النص الإنجليزي لازم يكون إنجليزي: agentName() عربي، فكان بيحطّ «أحمد» جوه ٧٦٤ رد إنجليزي. */
  const agentNameEn = () => (settings().agentNameEn || "").trim() || "Ahmed";
  const withAgentEn = (t) => String(t || "")
    .replace(/This is (?:Ahmed|أحمد|\{\{\s*اسم الموظف\s*\}\})/g, `This is ${agentNameEn()}`)
    .replace(/أحمد/g, agentNameEn());

  /* الإنترو والتوقيع بيتظبطوا على نوع الكيس (حكم أحمد، ٢٢ ديسمبر ٢٠٢٦):
     سيفتي/حوادث → «معك أحمد من فريق بولت للسلامة» … «فريق بولت للسلامة»
     غير سيفتي → «معك أحمد من فريق بولت» … «فريق بولت».
     مفيش نص تاني بيتغير: التوقيع بيتكتب بالصيغة الصح، والإنترو بيتغير فيه اسم الفريق بس.
     addSign بيتستخدم للاعتذارات اللي مالهاش توقيع خالص: بيتضاف سطر التوقيع، والاعتذار نفسه ما بيتلمسش. */
  const SIGN_BOLT = "فريق بولت";
  const SIGN_SAFETY = "فريق بولت للسلامة";
  const TEAM_BOLT = "من فريق بولت";
  const TEAM_SAFETY = "من فريق بولت للسلامة";
  /* سطر الشكر جزء من إطار الرد (قرار أحمد، ٢٢ ديسمبر): بيتضاف بس للردود اللي فيها
     تحية + إنترو وناقصها سطر الشكر. الاعتذارات القصيرة والإشعارات اللي بتبدأ بالاعتذار
     على طول ما بتتلمسش، ومفيش كلام زيادة بيتحط فوق إشعار. */
  const GREET_RE = /^(حياك الله|مرحبا|مرحبًا|أهلا|أهلاً|السلام عليكم|هلا)/;
  const INTRO_LINE_RE = /^(معك\s|هذا\s|هذه\s|أتواصل معك\s)/;
  const THANKS_RE = /شكر(?:ًا|اً|ا)[^\n]{0,25}(?:تواصل|التواصل|تقديم|مرورك)/;
  const THANKS_LINE = "شكرًا لتواصلك معي.";
  /* الإنجليزي (قرار أحمد، ٢٢ ديسمبر): Dear مش Hello · Best regards مش Kind regards. */
  function fixEnglish(text) {
    let t = String(text == null ? "" : text)
      /* الاسم العربي جوه نص إنجليزي: يتحوّل لاسم إنجليزي (withAgentEn بيظبطه على اسم الموظف). */
      .replace(/This is (?:أحمد|\{\{\s*اسم الموظف\s*\}\})/g, "This is Ahmed")
      .replace(/أحمد/g, "Ahmed")
      .replace(/،/g, ",")
      .replace(/^\s*Hello\b/i, "Dear")
      .replace(/^\s*Hi\b/i, "Dear")
      .replace(/Kind regards/gi, "Best regards")
      .replace(/Best wishes/gi, "Best regards")
      /* الموظف بيتكلم عن نفسه، بس سياسات الشركة تفضل للشركة: my policies → Bolt's policies. */
      .replace(/my community guidelines/gi, "Bolt's community guidelines")
      .replace(/my guidelines/gi, "Bolt's guidelines")
      .replace(/my policies/gi, "Bolt's policies")
      .replace(/my policy/gi, "Bolt's policy")
      .replace(/I expect all/gi, "Bolt expects all")
      .replace(/I require all/gi, "Bolt requires all")
      .replace(/my team/gi, "the team");
    /* (١) سطر الشكر ميتكررش: «Thank you for contacting me.» وبعدها «I'm glad you contacted me.»
       نفس المعنى مرتين ورا بعض. */
    if (/Thank you for contacting (us|me)/i.test(t)) {
      t = t.replace(/(I'm|I am|We're|We are)\s+glad\s+(you contacted|to hear from)\s+(us|me)\.\s*/gi, "");
    }
    /* (٢) صوت واحد في الرد: «This is [اسم]» = متكلم مفرد، فممنوع we/our/us معاه. */
    if (/This is\s+\S+/.test(t)) {
      t = t.replace(/\bwe're\b/gi, "I'm").replace(/\bwe are\b/gi, "I am").replace(/\bwe were\b/gi, "I was")
        .replace(/\bwe've\b/gi, "I've").replace(/\bwe have\b/gi, "I have").replace(/\bwe'll\b/gi, "I will")
        .replace(/\bwe'd\b/gi, "I would").replace(/\bourselves\b/gi, "myself")
        .replace(/\bour\b/gi, "my").replace(/\bours\b/gi, "mine").replace(/\bus\b/g, "me")
        .replace(/\bwe\b/gi, "I");
    }
    /* (٣) أول حرف في أي جملة كبير — بعد نقطة أو في أول سطر. */
    t = t.replace(/(^|[.!?]\s+|\n\s*)([a-z])/g, (m, a, b) => a + b.toUpperCase());
    /* (٤) مفيش مسافة قبل علامة ترقيم. */
    t = t.replace(/[ \t]+([.,;:!?])/g, "$1");
    /* (٥) عبارة عربية بين علامتي تنصيص ومعاها ترجمتها الإنگليزية: الإنجليزية بس تفضل. */
    t = t.replace(/[“"]([^”"]*[\u0600-\u06FF][^”"]*)[”"]\s*\(([^)]*)\)/g, (m, ar, eng) => (/[A-Za-z]/.test(eng) ? `“${eng}”` : m));
    /* (٦) تحية مكرّرة أو سطر «Return» جوه نص إنگليزي. */
    if ((t.match(/^\s*Dear\b/gim) || []).length > 1) {
      let seen = false;
      t = t.split("\n").filter((l) => {
        if (/^\s*Dear\b/i.test(l)) { if (seen) return false; seen = true; }
        return true;
      }).join("\n");
    }
    t = t.split("\n").filter((l) => !/^\s*Return\s*$/.test(l)).join("\n");
    return t;
  }
  /* الصادرة: إحنا اللي بدأنا التواصل — ممنوع فيها «شكرًا لتواصلك». */
  function dropThanks(text) {
    return String(text == null ? "" : text)
      .split("\n")
      .filter((l) => !THANKS_RE.test(l))
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }
  /* إملاء ونحو ثابتين (٢٢ ديسمبر): أي نشر بيعيد تطبيقهم، فمش بيرجعوا بمرور الوقت. */
  const STYLE_FIXES = [
    [/نحن\s+نتواصل\s+معك/g, "نتواصل معك"],
    [/نحن\s+تواصل\s+معك/g, "نتواصل معك"],
    [/لايوجد/g, "لا يوجد"], [/لايمكن/g, "لا يمكن"],
    [/اكثر/g, "أكثر"], [/اقل/g, "أقل"], [/اجراء/g, "إجراء"], [/ابلاغ/g, "إبلاغ"],
    [/ارسال/g, "إرسال"], [/الى\s/g, "إلى "], [/اذا\s/g, "إذا "],
    [/بأنني/g, "بأننا"], [/في حالة\s+تلقيت/g, "في حالة تلقينا"],
    [/لا\s+أعمل\s+في/g, "لا نعمل في"],
    [/يؤسفني/g, "يؤسفنا"], [/يؤسفي/g, "يؤسفنا"], [/(^|[\s،.])أفهم(?=$|[\s،.:؛!؟()])/g, "$1نفهم"],
    [/(^|[\s،.])أعتقد(?=$|[\s،.:؛!؟()])/g, "$1نعتقد"], [/(^|[\s،.])أظن(?=$|[\s،.:؛!؟()])/g, "$1نظن"],
    [/(^|[\s،.])أرى(?=$|[\s،.:؛!؟()])/g, "$1نرى"], [/(^|[\s،.])أقدر(?=$|[\s،.:؛!؟()])/g, "$1نقدر"],
  ];
  const PAST_VERBS = 'تلقيت|رصدت|لاحظت|تأكدت|أرسلت|تواصلت|تحققت|وجدت|قررت|اتخذت|بلغت|استلمت|أغلقت|حولت|راجعت|سجلت|أضفت|ألغيت|أكدت|نصحت';
  /* أي رد ناقص الإطار بيتكمّل: تحية + إنترو + ختام. مفيش إضافة إجراء — الإطار بس. */
  const FRAME_GREET = /^(حياك الله|مرحبا|مرحبًا|أهلا|أهلاً|السلام عليكم|هلا|عزيزي|عزيزتي|Dear)/;
  const FRAME_CLOSE = /^(تشرفت|تشرفنا|مع أطيب|مع التحية|شاكرين|نشكر|فريق بولت|Bolt Safety|Regards|Best regards|Thank you)/;
  function ensureFrame(text, opts) {
    const o = opts || {};
    let lines = String(text == null ? "" : text).split("\n").map((x) => x.trim()).filter(Boolean);
    if (!lines.length) return text;
    if (!FRAME_GREET.test(lines[0])) lines.unshift(o.captain ? "حياك الله شريكنا {{اسم العميل}}،" : "حياك الله عزيزي {{اسم العميل}}،");
    if (!/^معك\s/.test(lines[1] || "")) lines.splice(1, 0, o.safety ? "معك أحمد من فريق بولت للسلامة." : "معك أحمد من فريق بولت.");
    if (!lines.some((l) => /^تشرفت|^تشرفنا/.test(l))) {
      lines.push("تشرفنا بخدمتك،");
      lines.push(o.safety ? "فريق بولت للسلامة" : "فريق بولت");
    }
    return lines.join("\n");
  }
  function fixArabicStyle(text) {
    let out = String(text == null ? "" : text);
    const afterLaqad = new RegExp('(لقد|قد)(\\s+)(' + PAST_VERBS + ')(?=$|[\\s،.:؛!؟()])', 'g');
    out = out.replace(afterLaqad, (m, p, sp, w) => p + sp + (w.endsWith('ت') ? w.slice(0, -1) + 'نا' : w));
    out = out.replace(/(^|[\s،.])(و?أفيدك)/g, (m, pre, w) => pre + (w.charAt(0) === 'و' ? 'ونفيدك' : 'نفيدك'));
    for (const [re, to] of STYLE_FIXES) out = out.replace(re, to);
    return out;
  }
  /* بلاسهولدرز مكسورة وتواريخ وهمية: بتتصلّح لبلاسهولدر حقيقي بيتعبّى، مش نص ثابت.
     (مراجعة جيمناي، ٢٢ ديسمبر) */
  function fixBrokenPlaceholders(text) {
    return String(text == null ? "" : text)
      .replace(/لمدة\s*\(\s*\)/g, "لمدة {{المدة}}")
      .replace(/لمدة\s*\(\s*\)/g, "لمدة {{المدة}}")
      .replace(/\b00\/00\/2025\b/g, "{{التاريخ}}")
      .replace(/\(اذكر التاريخ\)/g, "{{التاريخ}}")
      .replace(/\[اذكر التاريخ\]/g, "{{التاريخ}}")
      .replace(/(\[اسم الطرف المتهم\])\s*\1/g, "$1")
      .replace(/\{\{اسم العميل\}\}\s*(\[اسم الطرف المتهم\])/g, "{{اسم العميل}}");
  }
  /* المفقودات (قرار أحمد، ٢٢ ديسمبر): مفيش بلاسهولدر لاسم الغرض — العميل هو اللي قاله. */
  function fixLostPlaceholders(text) {
    return String(text == null ? "" : text)
      .replace(/\{\{\s*اسم الغرض\s*\}\}/g, "غرضك")
      .replace(/\{\{\s*الغرض المفقود\s*\}\}/g, "الغرض المفقود");
  }

  const OUTBOUND_TITLE_RE = /(اشعار|إشعار|تنبيه|تم ارسال|تم إرسال|تم تغيير حالتك|رسالة بدون مشكلة|ابلاغ|إبلاغ الكابتن|إيقاف الحساب|ايقاف الحساب|إيقاف حسابك|تعليق حساب)/;
  /* الحوادث: رد الكابتن هو رسالة بنبدأها إحنا (مش رد على تواصل منه)، فممنوع فيها سطر الشكر. */
  const OUTBOUND_BODY_RE = /(تم تعليق حسابك|تم إيقاف حسابك|تم حظر حسابك|سيتم حظر حسابك|نحن\s+نتواصل\s+معك|نتواصل\s+معك|تواصل\s+معك\s+بخصوص|نراسلك|نود\s+إبلاغك|نحيطك\s+علم)/;
  /* الصادرة = إحنا اللي بدأنا. مش كل رد فيه «تم تعليق حسابك» صادر: في «حسابي محظور»
     العميل هو اللي سأل. الإشارة الصح: رد كابتن في حالة سلامة بيبلّغه بإجراء على حسابه. */
  function isOutboundReply(c, r, safetyCase) {
    if (OUTBOUND_TITLE_RE.test(String(c.title || "") + " " + String(r.title || ""))) return true;
    const kind = String(r.kind || "");
    if (kind !== "captain") return false;
    if (/حادث|إصابة/.test(String(c.title || ""))) return true;
    /* أي رد بيقول جوه نصه إن إحنا اللي بدأنا التواصل = صادر، مش بس حالات السلامة. */
    return OUTBOUND_BODY_RE.test(String(r.body || ""));
  }
  function ensureThanks(text, outbound) {
    if (text == null) return text;
    if (outbound) return text;
    const lines = String(text).split("\n");
    const body = lines.filter((l) => l.trim());
    if (!body.length) return text;
    if (THANKS_RE.test(text)) return text;
    if (!GREET_RE.test(body[0].trim())) return text;
    const idx = lines.findIndex((l) => INTRO_LINE_RE.test(l.trim()));
    if (idx < 0) return text;
    lines.splice(idx + 1, 0, THANKS_LINE);
    return lines.join("\n");
  }

  const TEAM_RE = /من فريق\s+(?:السلامة|بولت\s+للسلامة|بولت)(?:\s+في\s+(?:بولت|Bolt))?/;
  function normalizeSign(text, safety, addSign) {
    if (text == null) return text;
    const lines = String(text).split("\n");
    const team = safety ? TEAM_SAFETY : TEAM_BOLT;
    const sign = safety ? SIGN_SAFETY : SIGN_BOLT;
    /* سطر الإنترو بيتعرف بشكله مش بموضعه: «معك أحمد من فريق …» أو «هذا أحمد من فريق …» أو
       «أتواصل معك من فريق …» — وأي سطر تاني فيه «من فريق» وجملة قصيرة. اسم الفريق بس هو اللي بيتغير. */
    for (let j = 0; j < lines.length; j++) {
      let t = lines[j].trim();
      if (!t || t.indexOf("من فريق") === -1) continue;
      /* (١) اسم فريق السلامة بيتكتب كامل في أي جملة، طالت أو قصرت: «من فريق السلامة» → «من فريق بولت للسلامة». */
      if (t.indexOf("من فريق السلامة") !== -1) {
        const fixed = t.replace(/من فريق السلامة(?:\s+في\s+(?:بولت|Bolt))?/g, TEAM_SAFETY);
        if (fixed !== t) { lines[j] = fixed; t = fixed; }
      }
      /* (٢) سطر الإنترو القصير بس هو اللي بيتظبط على نوع الكيس — الجمل الطويلة ما بتتلمسش. */
      if (t.length > 60) continue;
      const dot = t.endsWith(".") ? "." : "";
      const base = dot ? t.slice(0, -1) : t;
      if (!TEAM_RE.test(base)) continue;
      const want = base.replace(TEAM_RE, team) + dot;
      if (want !== t) lines[j] = want;
    }
    let i = lines.length - 1;
    while (i >= 0 && !lines[i].trim()) i--;
    if (i < 0) return text;
    const last = lines[i].trim();
    const isSign = last.length <= 40 && last.indexOf("فريق") !== -1 && last.indexOf("من فريق") === -1;
    if (isSign) {
      if (last !== sign) lines[i] = sign;
    } else if (addSign) {
      lines.splice(i + 1, 0, sign);
    }
    return lines.join("\n");
  }

  function composeReady(r, gender, extra, safety, addSign, outbound) {
    const isF = gender === "f", hasF = !!r.f && (r.explicitVariants || r.variantsReviewed || r.f!==r.body);
    let out = isF && hasF ? r.f : r.body;
    if (isF && !hasF) out = applyGender(out || "", "f");
    if(!isF&&!r.explicitVariants)out=applyGender(out||"","m");
    if (extra) out = `${out}\n\n${extra}`;
    let ready = withAgent(normName(out || "")).trim();
    if (outbound) ready = dropThanks(ready); else ready = ensureThanks(ready, false);
    ready = fixLostPlaceholders(ready);
    ready = fixBrokenPlaceholders(ready);
    ready = employeeVoice(ready);
    ready = fixArabicStyle(ready);
    ready = ensureFrame(ready, { safety: !!safety, captain: false });
    return normalizeSign(ready, !!safety, !!addSign).trim();
  }

  function compFor(r) {
    const c = r.comp;
    if (!c) return null;
    if (typeof c === "object") {
      const o = {};
      for (const [k, v] of Object.entries(c)) {
        o[k] = { m: withAgent(normName((v && v.m) || "")), f: withAgent(normName((v && (v.f || v.m)) || "")) };
      }
      return Object.keys(o).length ? o : null;
    }
    return null; // Only explicit source variants can be exported.
  }

  /* الخصم المختار لكيس بيتحوّل لنسخة إضافية في compensation عشان التطبيق يشوفها */
  function compWithDiscount(c, ready) {
    const base = state.store.discounts || [];
    const id = (state.store.discs || {})[c.id];
    const d = id ? base.find((x) => x.id === id) : null;
    if (!discReady(d)) return undefined;
    const sentence = discSentence(d);
    const m = ((ready && ready.m) ? ready.m + "\n\n" : "") + sentence;
    const f = ((ready && ready.f) ? ready.f + "\n\n" : "") + sentence;
    return { name: d.name, m, f };
  }

  /* بصمة الكود اللي الصفحة شغالة بيه: السكربتات بتتحمّل بـ?v=<hash> من السيرفر،
     والنشر مرفوض لو البصمة دي أقدم من المنشور (تاب قديم ميفضلش ينشر بقواعد قديمة). */
  const BUILD_ORDER = ["app.js", "procedures.js", "cases.js", "templates.js"];
  const LOADED_BUILD = (() => {
    const map = {};
    try {
      for (const el of document.querySelectorAll("script[src]")) {
        const m = String(el.getAttribute("src") || "").match(/([a-z]+\.js)(?:\?v=([^&]*))?$/);
        if (m && BUILD_ORDER.includes(m[1])) map[m[1]] = m[2] || "";
      }
    } catch (e) {}
    return map;
  })();
  function buildKey(map) { return BUILD_ORDER.map((n) => (map && map[n]) || "").join("-"); }
  async function currentBuildKey() {
    try {
      const r = await fetch("/api/build", { credentials: "same-origin", cache: "no-store" });
      if (!r.ok) return null;
      return buildKey(await r.json());
    } catch (e) { return null; }
  }
  const STALE_CODE = "حدّث الصفحة الأول — الكود اللي في الصفحة أقدم من المنشور، والنشر اتوقف";
  /* null = مقدرناش نتأكد (مفيش نشر) · "" = تمام · غير كده = بصمة الصفحة أقدم */
  async function staleCodeReason() {
    const live = await currentBuildKey();
    if (!live) return null;
    return live === buildKey(LOADED_BUILD) ? "" : STALE_CODE;
  }

  function buildLibraryExport() {
    const procs = window.PROCEDURES || {};
    const workflowRanks=new Map(),caseRanks=new Map();
    for(const sec of state.sections){
      const rows=ranked(groupedCases(state.cases.filter(c=>c.section===sec.id)),state.store.layout?.caseOrder?.[sec.id],familyKey);
      for(const [i,c] of rows.entries()){
        const family=familyMembers(c),key=familyKey(c);
        let routes=family.flatMap(x=>x.replies.map(r=>({c:x,r})));
        if(LOST_IDS.has(c.id))routes=routes.sort((a,b)=>(LOST_ORDER.includes(a.r.id)?LOST_ORDER.indexOf(a.r.id):999)-(LOST_ORDER.includes(b.r.id)?LOST_ORDER.indexOf(b.r.id):999));
        routes=ranked(routes,state.store.layout?.replyOrder?.[key],x=>x.r.id);
        for(const x of family)caseRanks.set(x.id,i);
        for(const [j,x] of routes.entries())workflowRanks.set(x.r.id,j);
      }
    }
    const secHub = {};
    const sections = state.sections.map((s) => {
      secHub[s.id] = s.hub;
      return { id: s.id, name: s.name, hub: s.hub, order: s.order };
    }).sort((a, b) => a.order - b.order);
    const secOrder = {};
    sections.forEach((s) => { secOrder[s.id] = s.order; });
    const cases = [];
    for (const c of state.cases) {
      if (c.internal) continue;
      if (!(c.section in secHub)) continue;
      const replies = [];
      for (const r of c.replies || []) {
        if (r.kind === "staff" || r.fragment) continue;
        if (r.missing && !(r.body || "").trim()) {
          replies.push({ id: r.id, kind: r.kind || "rider", stage: r.stage || "", title: r.title || "",
            review: true, missing: true, fields: [],
            ready: { m: "", f: "", en: null, en_f: null, en_review: false },
            original: null, compensation: null });
          continue;
        }
        const ovr = state.store.overrides[`${c.id}|${r.id}`];
        const rEff = ovr && typeof ovr.body === "string" ? { ...r, body: ovr.body, f: ovr.f||"", explicitVariants:!!ovr.f } : r;
        const hub = secHub[c.section];
        const safetyCase = hub === "hub-safety";
        const signIfMissing = hub === "hub-apology";
        const outbound = isOutboundReply(c, r, safetyCase);
        const directed=directedReviewed(c,r);
        const ready = { m: composeReady(rEff, "m", null, safetyCase, signIfMissing, outbound), f: verifiedFemale(c,r,"ar")?composeReady(rEff, "f", null, safetyCase, signIfMissing, outbound):"" };
        if(!ovr?.body && !r.review && r.prov==="src" && !r.missing){
          ready.m=refineCourtesy(ready.m,r.kind);if(ready.f)ready.f=refineCourtesy(ready.f,r.kind);
        }
        const priorPublished=legacyReady(c,r);
        if(priorPublished){ready.m=priorPublished.ready.m;ready.f=priorPublished.ready.f;}
        if(directed){ready.m=directed.body;ready.f=directed.f;}
        if (!ready.m) continue;
        replies.push({
          id: r.id,
          kind: r.kind || "rider",
          stage: r.stage || "",
          title: r.prov==="draft" ? "صياغة مقترحة · "+(r.title||"") : r.alternative ? r.stage : r.title || "",
          review: !!(r.review || r.qualityHold || r.roleMismatch || r.gap) || r.prov === "ours", prov:r.prov || "",
          workflow_rank: workflowRanks.get(r.id) ?? 999,
          ...((directed?.direction || priorPublished?.direction) ? {direction:directed?.direction || priorPublished?.direction} : {}),
          fields: [...new Set([...(r.fields||[]),...Array.from((ready.m+" "+ready.f+" "+(ovr?.en||r.en||"")+" "+(ovr?.enf||r.enf||"")).matchAll(/\{\{([^}]+)\}\}/g),m=>m[1].trim()).filter(k=>! /^(اسم العميل|name|customer_?name)$/i.test(k))])],
          ready: priorPublished ? {...priorPublished.ready,en_review:priorPublished.en_review} : directed?{...ready,en:directed.en,en_f:directed.enf,en_review:!!r.enNew}: { ...ready, en: withAgentEn((ovr && typeof ovr.en === "string" && ovr.en.trim()) ? fixEnglish(normName(ovr.en)) : (r.en ? fixEnglish(normName(r.en)) : "")), en_f: withAgentEn(fixEnglish(normName(verifiedFemale(c,r,"en")))) || null, en_review: !!r.enNew },
          edited: ovr ? { at: ovr.at || null, by: ovr.by === "editor" ? "editor" : "owner", note: ovr.note || null } : null,
          original: r.orig ? { m: normName(r.orig), f: applyGender(normName(r.orig), "f") } : null,
          compensation: (() => {
            const base = compFor(r);
            const extra = compWithDiscount(c, ready);
            if (!extra) return base;
            return { ...(base || {}), [extra.name]: { m: extra.m, f: extra.f } };
          })(),
        });
      }
      if (!replies.length) continue;
      const p = procs[c.id];
      const steps = p && Array.isArray(p.steps) ? p.steps.slice() : [];
      const link = p && p.link ? String(p.link) : null;
      cases.push({
        id: c.id,
        title: LOST_IDS.has(c.id) && (c.id==="p302" || c.id==="lost-general") ? displayCaseTitle(c) : c.title || "",
        section: c.section,
        source_section: c.sourceSection || c.section,
        family_id: familyKey(c),
        family_title: displayCaseTitle(c),
        hub: secHub[c.section],
        order: Number(c.order) || 0,
        family_rank: caseRanks.get(c.id) ?? 999,
        source: c.custom ? "custom" : (c.legacy ? "wiki" : "word"),
        review: replies.some((r) => r.review),
        auto_sorted: !!c.auto,
        procedure: steps.length || link ? { steps, link } : null,
        replies,
      });
    }
    cases.sort((a, b) => (secOrder[a.section] - secOrder[b.section]) || (a.family_rank-b.family_rank) || (a.order - b.order) ||
      (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));
    const count = {};
    for (const c of cases) count[c.section] = (count[c.section] || 0) + 1;
    for (const s of sections) s.cases = count[s.id] || 0;
    const hubs = state.hubs.map((h) => ({
      id: h.id, name: h.name, desc: h.desc || "", order: h.order,
      cases: sections.filter((s) => s.hub === h.id).reduce((n, s) => n + s.cases, 0),
    }));
    return {
      format: "bolt-support-library",
      schema: 1,
      generated_at: new Date().toISOString(),
      agent_name: agentName(),
      name_token: NAME_TOKEN,
      counts: {
        hubs: hubs.length, sections: sections.length, cases: cases.length,
        replies: cases.reduce((n, c) => n + c.replies.length, 0),
      },
      hubs, sections, cases,
    };
  }

  /* مفيش نشر لمكتبة ويندوز لو الردود اللي في النسخة المنشورة مش موجودة هنا:
     الحفظ في الداشبورد كان بيبني المكتبة من الكروت اللي شايفها، فأي رد مش ظاهر
     كان بيتشال من النسخة المنشورة من غير ما حد ياخد باله. */
  function libraryDropsReplies(prevLib, nextLib) {
    const ids = (lib) => new Set(((lib && lib.cases) || []).flatMap((c) => ((c && c.replies) || []).map((r) => r.id)));
    /* الردود اللي التصدير بيستثنيها بالتصميم: ملاحظات داخلية (staff)، وأجزاء مؤرشفة، ورد فاضي.
       مش خسارة — دي مش بتتنشر أصلًا. */
    const byDesign = new Set(((prevLib && prevLib.cases) || []).flatMap((c) => ((c && c.replies) || [])
      .filter((r) => r.kind === "staff" || r.fragment || !String(((r.ready || {}).m) || "").trim())
      .map((r) => r.id)));
    const prev = ids(prevLib), next = ids(nextLib);
    return { dropped: [...prev].filter((id) => !next.has(id) && !byDesign.has(id)), total: prev.size };
  }

  // Explicit owner sync, never automatically triggered by load, editing or settings.
  async function readLibraryForSync(){
    const response=await fetch("/api/library.json",{credentials:"same-origin",cache:"no-store"});
    const revision=response.headers.get("x-bolt-library-revision");
    if(!response.ok||!/^[a-f0-9]{64}$/.test(revision||""))throw Error("library unreadable");
    const doc=await response.json();
    if(doc?.format!=="bolt-support-library"||String(doc.schema)!=="1"||!Array.isArray(doc.cases)||!doc.cases.length)throw Error("library unreadable");
    return {doc,revision};
  }
  /* ---------- wiring ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    $("#gate-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("#gate-btn"), err = $("#gate-error");
      err.textContent = ""; btn.disabled = true; btn.textContent = "…";
      try { await login($("#gate-pass").value); $("#gate-pass").value = ""; location.reload(); return; }
      catch (ex) { err.textContent = ex.message === "429" ? "محاولات كثيرة — استنى شوية وجرب تاني." : "كلمة المرور غير صحيحة."; }
      finally { btn.disabled = false; btn.textContent = "دخول"; }
    });

    $("#back-home").onclick = () => { renderHub(); showView("hub"); };
    $("#back-hubs").onclick = () => { renderCards(); showView("home"); };
    $("#proc-btn").onclick = openProc;
    $("#new-sec-btn").onclick = () => openSecDialog("new");
    $("#sec-edit-btn").onclick = () => openSecDialog("edit");
    $("#sec-del").onclick = deleteSection;
    $("#move-btn").onclick = openMoveDialog;

    $("#sec-dialog").addEventListener("close", async () => {
      if ($("#sec-dialog").returnValue !== "save") return;
      const name = $("#sec-name").value.trim();
      if (!name) { toast("اسم القسم فاضي"); return; }
      const lay = layout();
      const id = $("#sec-name").dataset.secId;
      const previous=structuredClone(lay);
      const sectionId=id||"sec"+Date.now().toString(36);
      if (id) lay.names[id] = name;
      else lay.sections = [...(lay.sections || []), { id: sectionId, name, hub: state.hub }];
      lay.descriptions={...(lay.descriptions||{}),[sectionId]:$("#sec-desc").value.trim()};
      try {
        await persist();
        buildIndex(); renderCards();
        if (state.view === "hub") renderHub();
        if (state.view === "section") renderSection();
        toast(id ? "تم حفظ بيانات القسم" : "تمت إضافة القسم");
      } catch (e) { state.store.layout=previous;buildIndex();renderCards();toast(saveErrorText(e)); }
    });

    $("#move-dialog").addEventListener("close", async () => {
      if ($("#move-dialog").returnValue !== "save") return;
      const c = state.kase, to = $("#move-target").value;
      if (!c || !to || to === c.section) return;
      if(LOST_IDS.has(c.id)){toast("حالات المفقودات تبقى في قسم المفقودات");return;}
      const previous=structuredClone(layout());
      for(const linked of familyMembers(c))if(!LOST_IDS.has(linked.id))layout().moves[linked.id]=to;
      try {
        await persist();
        buildIndex(); renderCards();
        state.section = to;
        renderSection();
        openCase(c.id);
        toast("تم نقل الكيس");
      } catch (e) { state.store.layout=previous;buildIndex();renderCards();toast(saveErrorText(e)); }
    });
    $("#proc-close").onclick = closeProc;
    $("#proc-backdrop").onclick = closeProc;
    $("#back-sec").onclick = () => {
      if (state.returnTo === "search") { renderSearch(); showView("search"); return; }
      if (state.returnTo === "home") { showView("home"); return; }
      renderSection(); showView("section");
    };

    const gs = $("#global-search");
    gs.addEventListener("input", () => {
      state.hq = gs.value.trim();
      $("#global-search-clear").hidden = !state.hq;
      if (!state.hq) {
        $("#filter-hub").value="";$("#filter-kind").value="";$("#filter-en").checked=false;$("#filter-status").value="";
        const back = state.prevView || "home";
        if (back === "section") renderSection();
        if (back === "hub") renderHub();
        showView(back);
        return;
      }
      if (state.view !== "search") state.prevView = state.view;
      renderSearch();
      showView("search");
    });
    $("#global-search-clear").onclick = () => {
      $("#filter-hub").value="";$("#filter-kind").value="";$("#filter-en").checked=false;$("#filter-status").value="";
      state.hq = "";
      gs.value = "";
      $("#global-search-clear").hidden = true;
      const back = state.prevView || "home";
      if (back === "section") renderSection();
      if (back === "hub") renderHub();
      showView(back);
      gs.focus();
    };
    $("#search").addEventListener("input", (e) => { state.q = e.target.value.trim(); $("#search-clear").hidden = !state.q; renderSection(); });
    $("#search-clear").onclick = () => { state.q = ""; $("#search").value = ""; $("#search-clear").hidden = true; renderSection(); };

    $("#client-name").addEventListener("input", () => { renderReply(); if (state.editing) $("#ed-greet").textContent = `${GREET[state.gender][state.reply && state.reply.kind === "captain" ? "captain" : "rider"]}${$("#client-name").value.trim() ? " " + $("#client-name").value.trim() : " {{اسم العميل}}"}،`; });
    for (const b of $$(".chip[data-gender]")) b.onclick = () => { if (state.editing) return; state.gender = b.dataset.gender; renderChips(); renderReply(); };
    for (const b of $$(".chip[data-team]")) b.onclick = () => { if (state.editing) return; state.team = b.dataset.team; renderChips(); renderReply(); };
    for (const b of $$(".seg-btn[data-mode]")) b.onclick = () => { state.mode = b.dataset.mode; if (state.editing) closeEditor(); renderChips(); renderReply(); };
    for (const b of $$("[data-lang]")) b.onclick = () => setLang(b.dataset.lang);

    $("#new-btn").onclick = () => { showView("tpl"); openEditor(true); };
    $("#del-btn").onclick = archiveCase;
    $("#purge-btn").onclick = purgeCase;
    $("#ed-save").onclick = saveEdit;
    $("#ed-direction").onchange=()=>{$("#ed-variants-reviewed").checked=false;$("#ed-envelope-status").textContent="اتجاه محدد للمراجعة فقط. لم يتغير النص.";};
    $("#ed-envelope").onclick=proposeEnvelope;
    $("#ed-translate").onclick = ()=>translateEditor("en");
    $("#ed-translate-ar").onclick = ()=>translateEditor("ar");
    $("#ed-auto-sync").onchange=toggleAutoSync;
    $("#ed-suggestion-apply").onclick=applyTranslationDraft;
    $("#ed-suggestion-dismiss").onclick=()=>{clearTranslationDraft();enHint("تم تجاهل المسودة.");};
    $("#ed-device-en").onclick=()=>enableDeviceTranslator("en");
    $("#ed-device-ar").onclick=()=>enableDeviceTranslator("ar");
    $("#ed-device-stop").onclick=()=>{clearTimeout(enTimer);enRequest++;stopDeviceMode();clearTranslationDraft();enHint("تم إيقاف ترجمة الجهاز؛ الاقتراح من المكتبة أو التحرير اليدوي.");};
    $("#ed-f").addEventListener("input",()=>scheduleTranslate("en","f"));
    $("#ed-enf").addEventListener("input",()=>scheduleTranslate("ar","f"));
    $("#ed-translate-f-en").onclick=()=>translateEditor("en","f");
    $("#ed-translate-f-ar").onclick=()=>translateEditor("ar","f");
    $("#ed-body").addEventListener("input", ()=>scheduleTranslate("en"));
    $("#ed-en").addEventListener("input", ()=>scheduleTranslate("ar"));
    $("#ed-cancel").onclick = ()=>{closeEditor();renderReply()};
    $("#ed-reset").onclick = resetEdit;
    $("#theme-btn").onclick = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    $("#archived-btn").onclick = () => { renderArchived(); showView("archived"); };
    $("#back-archived-home").onclick = () => showView("home");
    $("#archived-search").addEventListener("input", renderArchived);
    $("#sync-library").onclick=async()=>{
      const btn=$("#sync-library"),msg=$("#sync-status");
      btn.disabled=true;msg.textContent="جاري التحقق من النسخة المنشورة…";
      try{
        if(state.role!=="owner"){msg.textContent="المزامنة تحتاج المالك.";return;}
        const staleCode=await staleCodeReason();
        if(staleCode===null){msg.textContent="النشر متوقف: مش قادر أتأكد إن الصفحة شغالة بأحدث كود.";return;}
        if(staleCode){msg.textContent=staleCode;return;}
        const fresh=await api("/api/store");
        if(!fresh.updated||fresh.updated!==(state.store.updated||null))throw Error("stale");
        const old=await readLibraryForSync(),data=buildLibraryExport(),drop=libraryDropsReplies(old.doc,data);
        if(!drop.total||drop.dropped.length){msg.textContent="اتوقفت المزامنة: في ردود منشورة مفقودة. المكتبة الحية كما هي.";return;}
        if(!window.confirm("مزامنة الصيغ التي راجعتها فقط؟ سيتم رفض أي حالة أو تغيير غير موثّق، والاحتفاظ بنسخة سابقة قبل الكتابة.")){msg.textContent="تم إلغاء المزامنة.";return;}
        const pubRes=await fetch("/api/library",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json","x-bolt-build":buildKey(LOADED_BUILD),"x-bolt-library-base":old.revision,"x-bolt-store-base":fresh.updated},body:JSON.stringify(data)});
        const result=await pubRes.json().catch(()=>null);
        if(pubRes.status===409){msg.textContent=result?.error==="stale-code"?STALE_CODE:"اتوقفت المزامنة: النسخة اتغيّرت أو في ردود/تعديلات غير موثقة. المكتبة الحية كما هي.";return;}
        if(!pubRes.ok||!result?.ok){msg.textContent="لم تتم المزامنة (كود "+pubRes.status+") — المكتبة الحية كما هي.";return;}
        publishedIdsCache=null;
        msg.textContent=result.changed?"اتزامنت الصيغ المراجعة فقط · "+fmtNum(result.changed)+" رد":"لا توجد تغييرات موثقة للمزامنة.";
      }catch(e){msg.textContent="تعذّرت قراءة النسخة المنشورة أو حفظها بأمان. لم يتم النشر."; }
      finally{btn.disabled=false}
    };
    $("#export-btn").onclick = exportJson;
    $("#import-btn").onclick = () => $("#import-file").click();
    $("#import-file").onchange = (e) => { const f = e.target.files[0]; if (f) importJson(f); e.target.value = ""; };
    $("#logout-btn").onclick = async () => { stopDeviceMode();try { await fetch("/api/logout", { method: "POST" }); } catch (e) {} showGate(); };

    $("#set-btn").onclick = () => {
      $("#set-name").value = agentName();
      $("#set-wallet").value = compText("wallet");
      $("#set-choose").value = compText("choose");
      $("#set-original").value = compText("original");
      renderDiscList();
      $("#set-dialog").showModal();
    };
    $("#set-dialog").addEventListener("close", async () => {
      if ($("#set-dialog").returnValue !== "save") return;
      state.store.settings = { ...(state.store.settings || {}),
        agentName: $("#set-name").value.trim() || "أحمد",
        comp: { wallet: $("#set-wallet").value.trim(), choose: $("#set-choose").value.trim(), original: $("#set-original").value.trim() } };
      try { await persist(); renderReply(); toast("تم حفظ الإعدادات"); } catch (e) { toast(saveErrorText(e)); }
    });

    /* ---------- الخصومات: إضافة / حذف ---------- */
    function renderDiscList() {
      const box = $("#disc-list");
      if (!box) return;
      box.innerHTML = "";
      const list = state.store.discounts || [];
      if (!list.length) {
        const e = document.createElement("div");
        e.className = "disc-empty";
        e.textContent = "مفيش خصومات مضافة";
        box.appendChild(e);
        return;
      }
      for (const d of list) {
        const row = document.createElement("div");
        row.className = "disc-item";
        const t = document.createElement("span");
        t.textContent = (d.name || "خصم") + " · " + (d.amount || "?") + " " + arCurrency(d.amount) + " · " + (d.eta || "?") + " " + arDays(d.eta);
        const del = document.createElement("button");
        del.type = "button";
        del.className = "btn btn-ghost";
        del.textContent = "حذف";
        del.onclick = async () => {
          state.store.discounts = (state.store.discounts || []).filter((x) => x.id !== d.id);
          try { await persist(); renderDiscList(); renderDiscounts(); toast("تم حذف الخصم"); }
          catch (e) { toast(saveErrorText(e)); }
        };
        row.appendChild(t);
        row.appendChild(del);
        box.appendChild(row);
      }
    }

    let discMethod = "wallet";
    const discDraft = () => ({
      name: $("#disc-name").value.trim(),
      amount: $("#disc-amount").value.trim(),
      eta: $("#disc-eta").value.trim(),
      method: discMethod,
    });
    function renderDiscPreview() {
      const el = $("#disc-preview");
      if (!el) return;
      const d = discDraft();
      const ok = discReady(d);
      el.textContent = ok ? discSentence(d) : "املا المبلغ والمدة تشوف الجملة";
      el.classList.toggle("muted", !ok);
    }
    function renderDiscMethod() {
      const box = $("#disc-method");
      if (!box) return;
      box.innerHTML = "";
      for (const [k, label] of DISC_METHODS) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "chip";
        b.textContent = label;
        b.setAttribute("aria-pressed", String(discMethod === k));
        b.onclick = () => { discMethod = k; renderDiscMethod(); renderDiscPreview(); };
        box.appendChild(b);
      }
    }
    const discAdd = $("#disc-add");
    if (discAdd) discAdd.onclick = () => {
      discMethod = "wallet";
      $("#disc-name").value = "";
      $("#disc-amount").value = "";
      $("#disc-eta").value = "";
      renderDiscMethod();
      renderDiscPreview();
      $("#disc-dialog").showModal();
    };
    for (const id of ["#disc-name", "#disc-amount", "#disc-eta"]) {
      const el = $(id);
      if (el) el.addEventListener("input", renderDiscPreview);
    }
    const discDialog = $("#disc-dialog");
    async function saveDiscount() {
      const d = discDraft();
      if (!discReady(d)) { toast("املا المبلغ والمدة"); return; }
      if (!d.name) d.name = "خصم " + d.amount + " " + arCurrency(d.amount);
      state.store.discounts = [...(state.store.discounts || []),
        { id: "d" + Date.now().toString(36), name: d.name, amount: d.amount, eta: d.eta, method: d.method }];
      try { await persist(); renderDiscList(); renderDiscounts(); toast("تم حفظ الخصم"); if (discDialog && discDialog.open) discDialog.close(); }
      catch (e) { toast(saveErrorText(e)); }
    }
    const discSaveBtn = $("#disc-save");
    if (discSaveBtn) discSaveBtn.addEventListener("click", (e) => { e.preventDefault(); saveDiscount(); });

    $("#pass-btn").onclick = () => { $("#pass-msg").textContent = ""; $("#pass-form").reset(); $("#pass-dialog").showModal(); };
    $("#pass-dialog").addEventListener("close", async () => {
      if ($("#pass-dialog").returnValue !== "save") return;
      const cur = $("#pass-cur").value, nw = $("#pass-new").value;
      if (nw.length < 8) { toast("كلمة المرور الجديدة قصيرة"); return; }
      try { await api("/api/password", { method: "POST", body: JSON.stringify({ current: cur, next: nw }) }); toast("تم تغيير كلمة المرور"); }
      catch (e) { toast("كلمة المرور الحالية غير صحيحة"); }
    });

    document.addEventListener("copy", (e) => {
      const el = $("#reply-list");
      const sel = window.getSelection();
      if (!el || !e.clipboardData || !sel || sel.isCollapsed) return;
      const node = sel.anchorNode;
      if (!node || !sel.containsNode(el,true)) return;
      for (const block of el.querySelectorAll(".reply-block")) {
        if (block.dataset.locked && sel.containsNode(block,true)) { e.preventDefault();toast(block.dataset.locked);return; }
      }
      e.clipboardData.setData("text/plain", cleanCopy(sel.toString()));
      e.preventDefault();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !$("#proc-drawer").hidden) closeProc();
      if (e.key === "Escape" && state.editing) closeEditor();
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && state.view === "tpl") {
        const b = document.querySelector("#reply-list .reply-block .copy");
        if (b && $$("#reply-list .reply-block .copy").length === 1 && !state.editing) b.click();
      }
    });

    boot();
  });
})();


