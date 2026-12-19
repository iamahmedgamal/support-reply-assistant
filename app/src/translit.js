'use strict';

/*
  تحويل اسم لاتيني لعربي بالـAI على نفس الـ worker بتاع المكتبة (bolt-ai).

  اللي بيتبعت هو الاسم الأول بس — مش المحادثة ولا أي حاجة تانية. المهلة قصيرة،
  وأي فشل (شبكة، كلمة سر، رد مش مفهوم) بيرجع '' عشان الرد يطلع بتحية عامة
  بدل اسم ناقص أو مخترع.
*/

const https = require('https');

const WORKER = 'https://bolt-ai.ahmedgamalhq.workers.dev/api/name';
const ARABIC = /[\u0600-\u06FF]/;
const LATIN = /[A-Za-z]/;

function clean(value) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
}

// الرد المقبول: عربي، من غير حروف لاتينية، ومش جملة
function acceptArabic(value) {
  const ar = clean(value);
  if (!ar) return '';
  if (ar.length > 30) return '';
  if (LATIN.test(ar)) return '';
  if (!ARABIC.test(ar)) return '';
  if (/[.!؟?]/.test(ar)) return '';
  const letters = ar.match(/\p{L}/gu) || [];
  if (!letters.length) return '';
  if (!letters.every((ch) => /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(ch))) return '';
  if (/اسم|غير\s*معروف|غير\s*واضح|لا\s*يوجد|مجهول/.test(ar)) return '';
  if (ar.split(' ').length > 3) return '';
  return ar;
}

function toArabic(name, options) {
  const value = clean(name).slice(0, 40);
  if (!value) return Promise.resolve('');
  const opts = options || {};
  const payload = JSON.stringify({ name: value });
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    let req;
    try {
      req = https.request(WORKER, {
        method: 'POST',
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'content-length': Buffer.byteLength(payload),
          'x-bolt-password': String(opts.password || '')
        }
      }, (res) => {
        let raw = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => { raw += chunk; });
        res.on('end', () => {
          if (res.statusCode !== 200) return finish('');
          try {
            const parsed = JSON.parse(raw);
            finish(acceptArabic(parsed && parsed.ar));
          } catch (err) {
            finish('');
          }
        });
      });
    } catch (err) {
      return finish('');
    }
    req.setTimeout(Number(opts.timeoutMs) || 4000, () => { try { req.destroy(); } catch (err) { /* انتهت */ } });
    req.on('error', () => finish(''));
    req.write(payload);
    req.end();
  });
}

module.exports = { toArabic, acceptArabic, WORKER };
