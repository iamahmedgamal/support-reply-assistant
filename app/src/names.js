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
  const ar = text.match(/معك\s+([\p{L}][\p{L}\s]{1,24}?)\s+من\s+فريق/u);
  if (ar) return ar[1].trim();
  const en = text.match(/\b(?:I\s*am|I['’]m|This is)\s+([A-Z][\p{L}'-]{1,24})\s+from\b/u);
  if (en) return en[1].trim();
  return '';
}

function fillAgentName(body, libraryName, agentName) {
  let out = String(body == null ? '' : body);
  const from = String(libraryName == null ? '' : libraryName).trim();
  const to = String(agentName == null ? '' : agentName).trim();
  // الردود الجديدة بتحمل توكن بدل الاسم، والاسم بييجي من إعدادات الموظف.
  if (to) out = out.replace(/\{\{اسم الموظف\}\}/g, to);
  if (!from || !to || from === to) return out;
  const f = escapeRe(from);
  // «معك أحمد من فريق …»
  out = out.replace(new RegExp('(معك\\s+)' + f + '(?=[\\s،,.!]|$)', 'g'), function (m, before) { return before + to; });
  out = out.replace(new RegExp(f + '(\\s+من\\s+فريق)', 'g'), function (m, after) { return to + after; });
  // "I'm Ahmed from …" / "This is Ahmed from …"
  out = out.replace(new RegExp("(\\b(?:I\\s*am|I['\u2019]m|This is)\\s+)" + f + '(?=[\\s,.]|$|\\s+from)', 'gi'), function (m, before) { return before + to; });
  out = out.replace(new RegExp(f + '(\\s+from\\b)', 'gi'), function (m, after) { return to + after; });
  return out;
}

module.exports = { firstName, detectAgentName, fillAgentName };
