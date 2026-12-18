'use strict';

/*
  فحص الإصدار: بيسأل GitHub عن آخر إصدار منشور، ويقارن أرقام النسخ.

  ده فحص فقط. التنزيل والتثبيت مسؤولية electron-updater عن طريق
  resources/app-update.yml اللي electron-builder بيطلعه، واللي بيستخدم
  latest.yml في الإصدار. مفيش هنا أي تنزيل ولا أي سكربت ولا PowerShell:
  الملف ده بيقول للبانل «فيه إصدار أحدث» وخلاص.

  الريبو عام والقراءة من غير توكن.
*/

const https = require('https');
const http = require('http');

const RELEASES_API = 'https://api.github.com/repos/iamahmedgamal/support-reply-assistant-releases/releases/latest';
const USER_AGENT = 'BeehiveReply-updater';

function parseVersion(text) {
  const clean = String(text || '').trim().replace(/^v/i, '');
  const parts = clean.split('.').map((x) => parseInt(x, 10));
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

function compareVersions(a, b) {
  const left = parseVersion(a);
  const right = parseVersion(b);
  for (let i = 0; i < 3; i += 1) {
    if (left[i] > right[i]) return 1;
    if (left[i] < right[i]) return -1;
  }
  return 0;
}

function clientFor(url) {
  return String(url).startsWith('http://') ? http : https;
}

function getJson(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const req = clientFor(url).get(url, { headers: { 'user-agent': USER_AGENT, accept: 'application/vnd.github+json' } }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error('HTTP ' + res.statusCode));
        return;
      }
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(body)); } catch (err) { reject(new Error('رد غير مفهوم من خدمة التحديث')); }
      });
    });
    req.setTimeout(timeoutMs || 8000, () => req.destroy(new Error('انتهت المهلة الزمنية')));
    req.on('error', reject);
  });
}

async function checkForUpdate(options) {
  const opts = options || {};
  const current = String(opts.currentVersion || '0.0.0');
  let release = null;
  try {
    release = await getJson(opts.apiUrl || process.env.BEEHIVE_UPDATE_URL || RELEASES_API, opts.timeoutMs || 8000);
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }
  const tag = String((release && release.tag_name) || '');
  if (!tag) return { ok: false, error: 'لا يوجد إصدار منشور' };
  return {
    ok: true,
    hasUpdate: compareVersions(tag, current) > 0,
    version: tag.replace(/^v/i, ''),
    tag,
    notes: String(release.body || '').slice(0, 400)
  };
}

module.exports = { checkForUpdate, compareVersions, parseVersion, RELEASES_API };
