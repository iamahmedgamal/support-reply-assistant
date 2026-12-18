'use strict';

/*
  كشف اللغة فقط.

  البرنامج مبيبعتش المحادثة لأي سيرفر: المطابقة والاقتراح محليين بالكامل.
  المسار السحابي القديم (اقتراح من worker + إعادة صياغة + تعبئة حقول من رد
  الموديل) اتشال من الملف ده، عشان أي تعديل جاي مايقدرش يوصّله تاني بالغلط
  ويطلّع نص المحادثة من الجهاز.
*/

function detectLanguage(text) {
  const value = String(text || '');
  const arabic = (value.match(/[\u0600-\u06FF]/g) || []).length;
  const latin = (value.match(/[A-Za-z]/g) || []).length;
  const total = arabic + latin;
  if (!total) return '';
  if (arabic / total >= 0.2) return 'ar';
  if (latin / total >= 0.5) return 'en';
  return '';
}

module.exports = { detectLanguage };
