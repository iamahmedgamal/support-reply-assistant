'use strict';

/*
  القراءة من الـDOM عبر Chrome DevTools Protocol.

  الفكرة: التطبيق بيفتح كروم بنفسه ببروفايل منفصل وبورت تصحيح محلي، وبعدين
  بيقرا الصفحة من جوه كروم نفسه — نفس الحاجة اللي المتصفح شايفها. مفيش OCR
  ومفيش شجرة وصول.

  من كروم 136 البورت مش بيفتح على البروفايل الافتراضي، عشان كده لازم
  --user-data-dir منفصل (مجلد جوه بيانات التطبيق).
*/

const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');

const CHROME_CANDIDATES = () => [
  path.join(process.env['PROGRAMFILES'] || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  path.join(process.env['LOCALAPPDATA'] || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

function findChrome() {
  for (const p of CHROME_CANDIDATES()) {
    try {
      if (p && fs.existsSync(p)) return p;
    } catch (err) { /* نكمل */ }
  }
  return null;
}

function httpJson(port, p, timeoutMs) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v) => { if (!settled) { settled = true; resolve(v); } };
    let req = null;
    try {
      req = http.get({ host: '127.0.0.1', port, path: p, timeout: timeoutMs || 1500 }, (res) => {
        let d = '';
        res.on('data', (c) => { d += c; });
        res.on('end', () => {
          try { done(JSON.parse(d)); } catch (err) { done(null); }
        });
      });
    } catch (err) {
      done(null);
      return;
    }
    req.on('error', () => done(null));
    req.on('timeout', () => { try { req.destroy(); } catch (err) { /* اتدمر */ } done(null); });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/*
  بيفتح كروم ببورت تصحيح. بيرجّع { ok, version, wsUrl, error }.
  error بيبقى نص واضح للمستخدم (سياسة شركة، كروم مش موجود، إلخ).
*/
async function launch(opts) {
  const o = opts || {};
  const port = Number(o.port) || 9333;
  const userDataDir = String(o.userDataDir || '');
  const url = String(o.url || 'https://beehive.bolt.eu/customer_support/case');
  const chrome = o.chromePath || findChrome();
  if (!chrome) return { ok: false, error: 'كروم مش متثبت على الجهاز (مالقيتش chrome.exe)' };
  if (!userDataDir) return { ok: false, error: 'مفيش مجلد بروفايل للقراءة' };

  // لو البورت مفتوح أصلاً، نستخدمه
  let ver = await httpJson(port, '/json/version', 1200);
  if (ver && ver.webSocketDebuggerUrl) {
    return { ok: true, version: ver.Browser || '', wsUrl: ver.webSocketDebuggerUrl, launched: false };
  }

  try {
    fs.mkdirSync(userDataDir, { recursive: true });
  } catch (err) { /* موجود */ }

  const args = [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-features=Translate',
    url,
  ];
  let child = null;
  try {
    child = spawn(chrome, args, { detached: false, stdio: 'ignore', windowsHide: false });
  } catch (err) {
    return { ok: false, error: 'تعذّر تشغيل كروم: ' + String((err && err.message) || err) };
  }
  if (child && child.on) child.on('error', () => { /* هيتلقط من فحص البورت */ });

  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    await sleep(500);
    ver = await httpJson(port, '/json/version', 1200);
    if (ver && ver.webSocketDebuggerUrl) {
      return { ok: true, version: ver.Browser || '', wsUrl: ver.webSocketDebuggerUrl, launched: true };
    }
  }
  return {
    ok: false,
    error: 'كروم اتفتح بس بورت التصحيح مش بيفتح (ممكن سياستك تمنع التصحيح البعيد — RemoteDebuggingAllowed)',
    chromePath: chrome,
  };
}

/* السكريبت اللي بيتنفّذ جوه الصفحة: بيطلّع عناصر النص بمواضعها بنفس شكل شجرة الوصول */
const EXTRACT = String.raw`(() => {
  const nodes = [];
  const docEl = document.documentElement;
  const body = document.body || docEl;
  nodes.push({
    n: '', t: 'ControlType.Document', l: 0, tp: 0,
    w: Math.max(docEl.clientWidth, 600), h: Math.max(body.scrollHeight, 600)
  });
  const all = body.querySelectorAll('div,span,p,li,td,article,section,h1,h2,h3,h4,blockquote');
  for (const el of all) {
    let txt = '';
    try { txt = (el.innerText || '').replace(/\s+/g, ' ').trim(); } catch (e) { continue; }
    if (!txt || txt.length < 2 || txt.length > 1500) continue;
    let leaf = true;
    for (const ch of el.children) {
      let ct = '';
      try { ct = (ch.innerText || '').replace(/\s+/g, ' ').trim(); } catch (e) { ct = ''; }
      if (ct && ct === txt) { leaf = false; break; }
    }
    if (!leaf) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 10) continue;
    if (r.bottom < -2000 || r.top > body.scrollHeight + 2000) continue;
    nodes.push({
      n: txt, t: 'ControlType.Text',
      l: Math.round(r.left + window.scrollX), tp: Math.round(r.top + window.scrollY),
      w: Math.round(r.width), h: Math.round(r.height)
    });
  }
  return { ok: true, windowTitle: document.title, url: location.href, count: nodes.length, nodes, ms: 0 };
})()`;

function wsSend(ws, id, method, params) {
  ws.send(JSON.stringify({ id, method, params: params || {} }));
}

/* بيرجّع { ok, raw, target, error } — raw بنفس شكل uia-dump عشان analyzeUia يشتغل عليه */
async function readPage(port, opts) {
  const o = opts || {};
  const list = await httpJson(port, '/json/list', 2500);
  if (!Array.isArray(list) || !list.length) {
    return { ok: false, error: 'مفيش تابات مفتوحة على بورت التصحيح' };
  }
  const pages = list.filter((t) => t && t.type === 'page' && t.webSocketDebuggerUrl);
  if (!pages.length) return { ok: false, error: 'مفيش تاب صفحة على بورت التصحيح' };
  const want = String(o.urlHint || 'beehive').toLowerCase();
  const target = pages.find((t) => String(t.url || '').toLowerCase().indexOf(want) >= 0) || pages[0];

  const WS = (typeof WebSocket === 'function') ? WebSocket : require('ws');
  const ws = new WS(target.webSocketDebuggerUrl);
  const reply = await new Promise((resolve) => {
    let settled = false;
    const done = (v) => { if (!settled) { settled = true; resolve(v); } };
    const timer = setTimeout(() => done({ error: 'الصفحة مكتبش عليها في الوقت' }), 8000);
    try {
      ws.onopen = () => wsSend(ws, 1, 'Runtime.evaluate', { expression: EXTRACT, returnByValue: true, awaitPromise: false });
      ws.onmessage = (ev) => {
        let msg = null;
        try { msg = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data)); } catch (err) { return; }
        if (!msg || msg.id !== 1) return;
        clearTimeout(timer);
        if (msg.error) return done({ error: msg.error.message || 'خطأ من كروم' });
        const res = msg.result && msg.result.result;
        if (msg.result && msg.result.exceptionDetails) {
          return done({ error: 'السكريبت فشل جوه الصفحة: ' + (msg.result.exceptionDetails.text || '') });
        }
        done({ value: res && res.value });
      };
      ws.onerror = () => { clearTimeout(timer); done({ error: 'تعذّر الاتصال بالتاب' }); };
    } catch (err) {
      clearTimeout(timer);
      done({ error: 'تعذّر فتح قناة التصحيح' });
    }
  });
  try { ws.close(); } catch (err) { /* اتقفل */ }

  if (!reply || reply.error) return { ok: false, error: (reply && reply.error) || 'فشل القراءة', target };
  const raw = reply.value;
  if (!raw || raw.ok !== true) return { ok: false, error: 'الصفحة رجّعت نتيجة غير مفهومة', target };
  return { ok: true, raw, target };
}

module.exports = { findChrome, launch, readPage };
