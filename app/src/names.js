'use strict';

/*
  الأسماء: الاسم الأول للعميل، واسم الموظف اللي بيتكتب في الرد.

  قاعدة ثابتة: المكتبة ملك أحمد، ومفيش أي تعديل عليها هنا. اسم الموظف
  بيتستبدل وقت العرض بس، وجوه الصيغة المعروفة («معك … من فريق …»)،
  عشان أي اسم تاني في النص (وممكن يكون اسم عميل) ما يتلمسش.
*/

// أسماء مركّبة: «عبد الله» و«أبو بكر» لازم يفضلوا زي ما هما.
const NAME_PARTICLES = ['عبد', 'ابو', 'أبو', 'ام', 'أم', 'بن', 'بنت', 'آل'];

function firstName(value) {
  const clean = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const parts = clean.split(' ');
  if (parts.length > 1 && NAME_PARTICLES.indexOf(parts[0]) >= 0) return parts[0] + ' ' + parts[1];
  return parts[0];
}

function escapeRe(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/*
  اسم الموظف الحالي في نص المكتبة: «معك أحمد من فريق السلامة» أو
  "I'm Ahmed from the Bolt team". بنقراه من النص نفسه بدل ما نخمّنه.
*/
function detectAgentName(body) {
  const text = String(body == null ? '' : body);
  const ar = text.match(/(?:معك|معاك|أنا)\s+([\p{L}][\p{L}\s]{1,24}?)\s+من\s+فريق\s+(?:بولت|السلامة|الدعم|دعم|خدمة\s+العملاء)(?=\s|[،,.!؟]|$)/u);
  if (ar) return ar[1].trim();
  const en = text.match(/\b(?:I\s*am|I['’]m|This is|My name is)\s+([A-Z][\p{L}'-]{1,24})\s+from\s+(?:the\s+)?(?:Bolt\b|Safety\b|Support\b|Customer\s+Support\b)/iu);
  if (en) return en[1].trim();
  return '';
}

function fillAgentName(body, libraryName, agentName) {
  let out = String(body == null ? '' : body);
  const from = String(libraryName == null ? '' : libraryName).trim();
  const to = String(agentName == null ? '' : agentName).trim();
  if (!to) return out;
  if (from && from !== to) {
    const f = escapeRe(from);
    // Only a recognizable introduction in the support-team frame, never a bare
    // name followed by «من فريق» / "from" elsewhere in the reply.
    out = out.replace(new RegExp('((?:^|[^\\p{L}\\p{N}_])(?:معك|معاك|أنا)\\s+)' + f + '(?=\\s+من\\s+فريق\\s+(?:بولت|السلامة|الدعم|دعم|خدمة\\s+العملاء)(?:\\s|[،,.!؟]|$))', 'gu'), function (m, before) { return before + to; });
    out = out.replace(new RegExp("(\\b(?:I\\s*am|I['\u2019]m|This is|My name is)\\s+)" + f + '(?=\\s+from\\s+(?:the\\s+)?(?:Bolt\\b|Safety\\b|Support\\b|Customer\\s+Support\\b))', 'giu'), function (m, before) { return before + to; });
  }
  // Explicit employee-only marker; fill even when the library has no legacy name.
  // Callback keeps $& / $' in a name literal instead of replacement patterns.
  return out.replace(/\{\{\s*اسم\s+الموظف\s*\}\}/g, () => to);
}

module.exports = { firstName, detectAgentName, fillAgentName };
