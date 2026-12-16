'use strict';

/*
  تخمين نوع العميل من كلامه، عشان البرنامج يختار نسخة الرد المناسبة.

  القاعدة: بنغيّر تلقائي بس لما الإشارة واضحة، وبنقول للمستخدم سبب التخمين
  عشان يغيّره بضغطة لو غلط. أي شك = مانغيّرش حاجة.
*/

// العميل بيكلم عن نفسه بمؤنث
const FEMININE_MARKERS = [
  { pattern: /(^|\s)أنا\s+([\p{L}]+ة)(?=\s|$|[.,،!؟])/u, kind: 'self-description' },
  { pattern: /(^|\s)أنا\s+(ست|سيدة|امرأة|بنت|حامل|حاملًة)(?=\s|$|[.,،!؟])/u, kind: 'self-description' },
  { pattern: /(مش|ما|مب|لا)\s+(قادرة|عارفة|عايزة|محتاجة|فاهمة|راضية|موافقة|مقدرة|متأكدة)(?=\s|$|[.,،!؟])/u, kind: 'negation' },
  { pattern: /(وصلت|استلمت|دفعت|ركبت|اتأخرت|اتأذيت|اتعرضت|تعرضت)\s+(أنا)?\s*$/u, kind: 'weak' }
];

// العميل بيكلم عن نفسه بمذكر
const MASCULINE_MARKERS = [
  { pattern: /(مش|ما|مب|لا)\s+(قادر|عارف|عايز|محتاج|فاهم|راضي|موافق|مقدر|متأكد)(?=\s|$|[.,،!؟])/u, kind: 'negation' },
  { pattern: /(^|\s)أنا\s+(رجل|شاب|موظف|طالب|سائق|كابتن)(?=\s|$|[.,،!؟])/u, kind: 'self-description' }
];

// بنقطع على حدود الكلمات عشان المقتطف يبقى مفهوم
function snippet(text, index, length) {
  const value = String(text);
  let start = Math.max(0, index - 12);
  if (start > 0) {
    const space = value.indexOf(' ', start);
    if (space !== -1 && space < index) start = space + 1;
  }
  let end = Math.min(value.length, index + length + 12);
  const lastSpace = value.lastIndexOf(' ', end);
  if (lastSpace > index + length) end = lastSpace;
  return value.slice(start, end).replace(/\s+/g, ' ').trim().slice(0, 48);
}

/*
  detectGender(text) → { gender: 'female' | 'male' | 'unknown', evidence, reason }
*/
function detectGender(text) {
  const value = String(text || '');
  if (!value.trim()) return { gender: 'unknown', evidence: '', reason: 'empty' };

  const feminine = [];
  for (const marker of FEMININE_MARKERS) {
    if (marker.kind === 'weak') continue; // الإشارات الضعيفة لوحدها مش كفاية
    const match = marker.pattern.exec(value);
    if (match) feminine.push({ kind: marker.kind, evidence: snippet(value, match.index, match[0].length) });
  }

  const masculine = [];
  for (const marker of MASCULINE_MARKERS) {
    const match = marker.pattern.exec(value);
    if (match) masculine.push({ kind: marker.kind, evidence: snippet(value, match.index, match[0].length) });
  }

  if (feminine.length && !masculine.length) {
    return { gender: 'female', evidence: feminine[0].evidence, reason: feminine[0].kind };
  }
  if (masculine.length && !feminine.length) {
    return { gender: 'male', evidence: masculine[0].evidence, reason: masculine[0].kind };
  }
  if (feminine.length && masculine.length) {
    return { gender: 'unknown', evidence: '', reason: 'conflicting' };
  }
  return { gender: 'unknown', evidence: '', reason: 'no-signal' };
}

module.exports = { detectGender };
