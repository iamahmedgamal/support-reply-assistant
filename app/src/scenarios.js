'use strict';

/*
  جدول سيناريوهات الحالة. الحالة بتتطابق مع سيناريو قبل اختيار أي قالب،
  والسيناريو بيتبعت للموديل مع المحادثة، عشان «اتأخر» في أول المحادثة
  ما تتاخدش زي «اتأخر» بعد ما وعدته مرتين.
  كل سطر: مفتاح، اسم، كلمات دالة، شرط عدد ردود العميل، والمرحلة والخطوة التالية.
*/

const SCENARIOS = [
  {
    id: 'delay_first',
    labelAr: 'تأخير أول مرة',
    labelEn: 'First delay',
    tests: [/متأخر|اتأخر|اتأخرت|لسه مجاش|مش وصل|محدش جيه|مستني|late|delay|delayed|not arrived|still waiting/i],
    customerTurns: { min: 1, max: 1 },
    stageAr: 'أول مرة يذكر العميل أن الطلب تأخر، ولم يسبق أن وعدناه بميعاد.',
    stageEn: 'First delay complaint, no promise made yet.',
    nextStepAr: 'طمئنه بميعاد واضح، وإن كان الميعاد قد مضى فحوّل الحالة للمتابعة.',
    nextStepEn: 'Give a clear ETA; escalate if it has already passed.',
    sections: ['تأخير', 'delay', 'late']
  },
  {
    id: 'delay_repeat',
    labelAr: 'تأخير متكرر بعد وعد',
    labelEn: 'Repeated delay after a promise',
    tests: [/متأخر|اتأخر|لسه مجاش|مش وصل|وعدتني|قلتلي|قاللي|مرة تانية|تاني|late|delay|promised|again|still not/i],
    customerTurns: { min: 2, max: 99 },
    stageAr: 'العميل يعود بعد وعد سابق لم يُنفَّذ.',
    stageEn: 'Customer is back after a promise that was not kept.',
    nextStepAr: 'اعتذر صراحة عن الوعد السابق، وأعطِ ميعادًا نهائيًا، وافتح متابعة مع الفرع.',
    nextStepEn: 'Acknowledge the broken promise, give a final ETA, escalate to the branch.',
    sections: ['تأخير', 'delay', 'late']
  },
  {
    id: 'missing_item',
    labelAr: 'نقص في الطلب',
    labelEn: 'Missing item',
    tests: [/ناقص|مش موجود|نسيوا|نسي|مفيش|missing|not included|forgot/i],
    customerTurns: { min: 1, max: 99 },
    stageAr: 'العميل يقول إن أحد أصناف الطلب ناقص.',
    stageEn: 'Customer says part of the order is missing.',
    nextStepAr: 'اعتذر، واعرض استرجاع قيمة الناقص أو إرساله، وسجّل الشكوى.',
    nextStepEn: 'Apologise, offer a refund or redelivery, log the complaint.',
    sections: ['ناقص', 'missing']
  },
  {
    id: 'wrong_order',
    labelAr: 'طلب خاطئ',
    labelEn: 'Wrong order',
    tests: [/غلط|مش اللي طلبت|طلبت حاجة تانية|بدل|wrong|incorrect|different order/i],
    customerTurns: { min: 1, max: 99 },
    stageAr: 'الذي وصل ليس ما طلبه العميل.',
    stageEn: 'The delivered order is not what the customer ordered.',
    nextStepAr: 'اعتذر، وأكّد الطلب الصحيح، واعرض الاستبدال أو الاسترجاع.',
    nextStepEn: 'Apologise, confirm the correct order, offer replacement or refund.',
    sections: ['غلط', 'wrong']
  },
  {
    id: 'refund',
    labelAr: 'طلب استرجاع',
    labelEn: 'Refund request',
    tests: [/استرجاع|ارجعلي|عايز فلوسي|رجعوا|refund|money back|chargeback/i],
    customerTurns: { min: 1, max: 99 },
    stageAr: 'العميل يطلب استرجاع المبلغ.',
    stageEn: 'Customer is asking for a refund.',
    nextStepAr: 'أكّد الاسترجاع والمدة، واذكر المبلغ بالضبط.',
    nextStepEn: 'Confirm the refund, the amount and the timeline.',
    sections: ['استرجاع', 'refund']
  },
  {
    id: 'cancel',
    labelAr: 'طلب إلغاء',
    labelEn: 'Cancellation',
    tests: [/ألغي|الغي|إلغاء|مش عايزه|cancel/i],
    customerTurns: { min: 1, max: 99 },
    stageAr: 'العميل يريد إلغاء الطلب.',
    stageEn: 'Customer wants to cancel the order.',
    nextStepAr: 'نفّذ الإلغاء أو أوقفه قبل التحضير، وبيّن موقف المبلغ.',
    nextStepEn: 'Cancel if allowed, and state the money position.',
    sections: ['إلغاء', 'cancel']
  },
  {
    id: 'payment',
    labelAr: 'مشكلة في الدفع',
    labelEn: 'Payment issue',
    tests: [/دفعت مرتين|خصم مرتين|الفلوس اتخصمت|مش عارف أدفع|payment|charged twice|declined/i],
    customerTurns: { min: 1, max: 99 },
    stageAr: 'مشكلة في الدفع أو خصم مكرر.',
    stageEn: 'Payment failed or was charged twice.',
    nextStepAr: 'راجع العملية في النظام، وأبلغ المالية إن كان الخصم مكررًا.',
    nextStepEn: 'Check the transaction, escalate to finance if double charged.',
    sections: ['دفع', 'payment']
  },
  {
    id: 'contact_courier',
    labelAr: 'تعذّر الوصول إلى السائق',
    labelEn: 'Cannot reach the courier',
    tests: [/مش بيرد|بيقطع|مقفل|مش لاقي رقم|can't reach|cant reach|not answering/i],
    customerTurns: { min: 1, max: 99 },
    stageAr: 'العميل لا يستطيع التواصل مع السائق.',
    stageEn: 'Customer cannot reach the courier.',
    nextStepAr: 'اتصل بالسائق من عندك ثم عُد إلى العميل بالنتيجة.',
    nextStepEn: 'Call the courier yourself and come back with the result.',
    sections: ['سواق', 'courier', 'driver']
  },
  {
    id: 'address',
    labelAr: 'تغيير عنوان',
    labelEn: 'Address change',
    tests: [/عنوان|العنوان غلط|أغيّر العنوان|address/i],
    customerTurns: { min: 1, max: 99 },
    stageAr: 'العميل يريد تغيير العنوان.',
    stageEn: 'Customer wants to change the address.',
    nextStepAr: 'أكّد إمكانية التغيير وأثره على الميعاد.',
    nextStepEn: 'Confirm whether it is possible and how it affects the ETA.',
    sections: ['عنوان', 'address']
  },
  {
    id: 'damaged',
    labelAr: 'طلب تالف',
    labelEn: 'Damaged order',
    tests: [/مكبوب|اتكفى|تالف|بايت|بارد|damaged|spilled|cold/i],
    customerTurns: { min: 1, max: 99 },
    stageAr: 'وصل الطلب تالفًا أو غير سليم.',
    stageEn: 'Order arrived damaged or spoiled.',
    nextStepAr: 'اعتذر، واطلب صورة إن كان ذلك مفيدًا، واعرض التعويض.',
    nextStepEn: 'Apologise, ask for a photo if useful, offer compensation.',
    sections: ['تالف', 'damaged']
  },
  {
    id: 'angry',
    labelAr: 'عميل متضايق ويهدد بشكوى',
    labelEn: 'Angry customer escalating',
    tests: [/هشتكي|شكوى|هكتب|فيسبوك|تويتر|محامي|complaint|complain|lawyer|social media/i],
    customerTurns: { min: 1, max: 99 },
    stageAr: 'العميل متضايق ويهدد بشكوى أو بالنشر.',
    stageEn: 'Customer is angry and threatening to escalate publicly.',
    nextStepAr: 'اعتذر بهدوء، واعرض حلًا فوريًا، وحوّل الحالة إلى مشرف.',
    nextStepEn: 'Apologise calmly, offer an immediate fix, escalate to a supervisor.',
    sections: ['شكوى', 'complaint']
  },
  {
    id: 'thanks_close',
    labelAr: 'شكر وإغلاق',
    labelEn: 'Thanks and close',
    tests: [/شكرا|شكرًا|تمام|تسلم|thanks|thank you|great|perfect/i],
    customerTurns: { min: 1, max: 99 },
    stageAr: 'العميل راضٍ، والمحادثة تُغلق.',
    stageEn: 'Customer is satisfied and the conversation is closing.',
    nextStepAr: 'أغلق بلطف، واترك الباب مفتوحًا إن احتاج شيئًا.',
    nextStepEn: 'Close politely and leave the door open.',
    sections: ['شكر', 'thanks']
  },
  {
    id: 'general',
    labelAr: 'سؤال عام',
    labelEn: 'General question',
    tests: [/استفسار|سؤال|ممكن أعرف|لو سمحت|question|how|when|where/i],
    customerTurns: { min: 1, max: 99 },
    stageAr: 'العميل يسأل سؤالًا عامًا عن الحالة.',
    stageEn: 'Customer is asking a general question about the case.',
    nextStepAr: 'أجب من بيانات الحالة، وإن لم تكن متاحة فقل إنك ستتأكد.',
    nextStepEn: 'Answer from the panel data, or say you will check.',
    sections: []
  }
];

function scoreScenario(s, ctx) {
  let score = 0;
  const text = String(ctx.customerText || ctx.transcript || '');
  for (const re of s.tests) {
    const hits = text.match(new RegExp(re.source, 'gi'));
    if (hits) score += Math.min(hits.length, 4);
  }
  const turns = Number(ctx.customerTurns || 0);
  const range = s.customerTurns || {};
  if (turns >= (range.min || 0) && turns <= (range.max || 99)) score += 2;
  else score -= 1;
  const sectionText = String(ctx.sectionName || '');
  if (sectionText) {
    for (const key of s.sections || []) {
      if (sectionText.toLowerCase().includes(String(key).toLowerCase())) score += 3;
    }
  }
  if (s.id === 'delay_first' && turns >= 2) score -= 4;
  if (s.id === 'delay_repeat' && turns < 2) score -= 4;
  if (s.id === 'general') score -= 1;
  return score;
}

function matchScenario(ctx) {
  let best = null;
  let bestScore = -Infinity;
  for (const s of SCENARIOS) {
    const score = scoreScenario(s, ctx || {});
    if (score > bestScore) { bestScore = score; best = s; }
  }
  const fallback = SCENARIOS[SCENARIOS.length - 1];
  const picked = bestScore > 0 ? best : fallback;
  return {
    id: picked.id,
    label: picked.labelAr,
    labelEn: picked.labelEn,
    stage: picked.stageAr,
    stageEn: picked.stageEn,
    nextStep: picked.nextStepAr,
    nextStepEn: picked.nextStepEn,
    score: bestScore
  };
}

module.exports = { SCENARIOS, matchScenario };
