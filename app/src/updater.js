'use strict';

/*
  تحديث ذاتي بسيط: بيسأل GitHub عن آخر إصدار منشور، يقارن بالأرقام،
  ولو فيه أحدث بينزّل الـ zip ويشغّل سكريبت PowerShell يستنى البرنامج يقفل،
  يفك الضغط فوق مجلد التثبيت، ويرجع يفتحه.
  مفيش أي مفتاح ولا حساب: الريبو عام والقراءة من غير توكن.
*/

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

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
  const newer = compareVersions(tag, current) > 0;
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const zip = assets.find((a) => /\.zip$/i.test(String(a.name || '')));
  return {
    ok: true,
    hasUpdate: newer,
    version: tag.replace(/^v/i, ''),
    tag,
    notes: String(release.body || '').slice(0, 400),
    assetUrl: zip ? String(zip.browser_download_url || '') : '',
    assetName: zip ? String(zip.name || '') : '',
    assetSize: zip ? Number(zip.size) || 0 : 0
  };
}

function download(url, destPath, timeoutMs) {
  return new Promise((resolve, reject) => {
    const out = fs.createWriteStream(destPath);
    const req = clientFor(url).get(url, { headers: { 'user-agent': USER_AGENT } }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        out.close();
        reject(new Error('HTTP ' + res.statusCode));
        return;
      }
      res.pipe(out);
      out.on('finish', () => out.close(() => resolve(destPath)));
    });
    req.setTimeout(timeoutMs || 120000, () => req.destroy(new Error('انتهت مهلة التنزيل')));
    req.on('error', (err) => { try { out.close(); } catch (e) {} reject(err); });
  });
}

module.exports = { checkForUpdate, download, compareVersions, parseVersion, RELEASES_API };
