'use strict';

const latinDigits = value => String(value).replace(/[\u0660-\u0669\u06f0-\u06f9]/g, d => String(d.charCodeAt(0) & 15));
/*
  مساعد الردود — البانل اللي بيقرا المحادثة من صورة النافذة وبيقترح ٣ ردود.

  قواعد ثابتة:
  - مفيش أي حاجة بتتحط جوه كروم، ومفيش أي حاجة بتطلع من الجهاز غير طلب المكتبة.
  - البانل بيفضل فوق ومش بيتقفل لما تدوس برّه.
  - لو مش قادر يقرا، بيقول جملة واحدة ومش بيقترح أي حاجة.
  - مفيش تخمين لمين العميل: بيتعلّم من دوسة واحدة.
*/

const path = require('path');
const fs = require('fs');
const os = require('os');
const { app, BrowserWindow, ipcMain, clipboard, screen, safeStorage, shell, globalShortcut, desktopCapturer } = require('electron');

const settings = require('./settings');
const { LibraryStore, pickReply, casesForAudience } = require('./library');
const { createMatcher, complaintQuery, rankEvidence, isSafetyCase, isApologyFirst, normalizeText } = require('./matcher');
const { detectGender } = require('./gender');
const { classifyLines, pendingReply, nameCandidates, personaGender } = require('./reader');
const {readWindow,closeReader,listWindows,readWholeWindow}=require('./screen-ocr');
const complaints = require('./complaints');
const { detectLanguage } = require('./ai');
const { buildTranscript, panelMeta } = require('./context');
const { firstName, detectAgentName, fillAgentName } = require('./names');
const translit = require('./translit');

const updater = require('./updater');
const manual = require('./manual');
const { autoUpdater } = require('electron-updater');
const { matchScenario } = require('./scenarios');

const LIBRARY_URL = 'https://bolt-support-templates.ahmedgamalhq.workers.dev/api/library.json';
// أقل نسبة تشابه تسمح باقتراح. تحت كده: «مفيش تطابق كافٍ» + أقرب ٣ بنسبهم.
const MIN_SUGGEST_PERCENT = 65;
const POLL_MS = 3000;
const POLL_IDLE_MS = 12000;

app.setName('BeehiveReply');

let panel = null;
let config = {};
let configDir = '';
let store = null;
let matcher = null;
let targetWindow = null;
let selectedWindow='';let windowChoices=[];
let pollTimer = null;
let busy = false;
let stopped = false;
let setupNeeded = false;      // خطوة أول مرة: تأكيد إن المتصفح موجود
let shortcutStatus = { read: false, copy: false };          // زر الإيقاف: مفيش قراءة ومفيش نداء لحد ما يترجع
let firstRead = true;
let lastCustomerText = '';
let cards = [];
let selected = 0;
let lastState = null;
let matchers = { customer: null, driver: null };
let audience = 'customer';
let customerName = '';
let nameChoices = [];
let gender = '';
let genderReason = '';
let genderSource = '';
let lastAnalysis = null;
let lastScenario = null;
// كل صياغة اتقالت في الحالة دي، عشان «صياغة أخرى» ما تكررهاش
// رسالة الشرح اللي بتظهر مكان الكروت لما مفيش قالب مناسب
let noticeOverride = '';
let lastMatchNote='';
let updateState = { available: false, version: '', status: 'idle', error: '' };
let readCount = 0;
let updateTimer = null;

function dataDir() {
  return app.getPath('userData');
}

/*
  لوج التشغيل: كل خطوة للقراءة بتتكتب بوقتها ومدتها. مكانه بيتعرض على
  الشاشة وفي التشخيص، عشان أي فشل يبقى له سبب مكتوب مش لافتة.
*/
function logPath() {
  return path.join(dataDir(), 'ocr.log');
}

function logLine(message) {
  const line = new Date().toISOString() + '  ' + message + '\n';
  try {
    fs.mkdirSync(dataDir(), { recursive: true });
    fs.appendFileSync(logPath(), line, 'utf8');
  } catch (err) { /* اللوج مش أهم من الشغل */ }
  return line;
}

function password() {
  return settings.getPassword(config, safeStorage);
}

function hasPassword() {
  return Boolean(password());
}

function makeStore() {
  store = new LibraryStore({ dir: dataDir(), url: LIBRARY_URL, password: password() });
  store.loadCache();
  rebuildMatcher();
}

function rebuildMatcher() {
  const all = store && store.library ? store.library.cases : [];
  // الفهرس الإنجليزي بيتقارن بالمكتبة اللي اتحمّلت فعلاً، والناقص بيتكتب في اللوج.
  try {
    const cov = require('./lexicon').coverage(all, normalizeText);
    if (cov.missing.length) logLine('lexicon: ' + cov.missing.length + '/' + cov.entries + ' entries not in library: ' + cov.missing.join(' | '));
  } catch (err) { logLine('lexicon check failed: ' + String((err && err.message) || err)); }
  matchers = { customer: null, driver: null };
  if (!all.length) { matcher = null; return; }
  matchers.customer = createMatcher(casesForAudience(all, 'customer'));
  matchers.driver = createMatcher(casesForAudience(all, 'driver'));
  matcher = matchers[audience] || matchers.customer;
}

function currentMatcher() {
  return matchers[audience] || matchers.customer || null;
}

function send(channel, payload) {
  if (panel && !panel.isDestroyed()) panel.webContents.send(channel, payload);
}

function pushState(extra) {
  const s = Object.assign({
    view: hasPassword() ? 'panel' : 'gate',
    reading: false,
    cropPreset:config.cropPreset||"standard", selectedWindow, windowChoices,
    update: updateState,
    readCount,
    logPath: logPath(),
    languageChoice,
    screenRevision,
    scenario:lastScenario,
    stopped,
    pending: true,
    needsSide: false,
    answerTarget: null,
    botWarning: false,
    uncertainReply: false,
    issueLabel: "",
    detectedAudience: "",
    readFromScreenOnly: true,
    truncatedTop: false,
    setup: setupNeeded,
    shortcuts: shortcutStatus,
    customerText: lastCustomerText,
    cards,
    selected,
    taughtSide: config.taughtSide || null,
    libraryStatus: store ? store.status : { state: 'empty', message: 'لا توجد مكتبة بعد', count: 0 },
    windowTitle: targetWindow ? targetWindow.title : '',
    source: '',
    detail: '',
    method: 'text',
    aiNote: '',
    audience,
    language: currentLanguage(lastCustomerText || ''),
    name: customerName,
    customerFirstName: firstName(customerName),
    agentName: agentName(),
    libraryAgentName: libraryAgentName(),
    nameChoices: nameChoices.map((n) => ({ text: n.text, source: n.source })),
    gender,
    genderReason,
    message: ''
  }, extra || {});
  lastState = s;
  send('state', s);
}

function createPanel() {
  const bounds = config.bounds || {};
  const area = screen.getPrimaryDisplay().workAreaSize;
  const width = bounds.width || 430;
  const height = bounds.height || 640;
  panel = new BrowserWindow({
    width,
    height,
    x: typeof bounds.x === 'number' ? bounds.x : Math.max(0, area.width - width - 24),
    y: typeof bounds.y === 'number' ? bounds.y : 60,
    minWidth: 380,
    minHeight: 460,
    frame: false,
    alwaysOnTop: config.pinned !== false,
    skipTaskbar: false,
    minimizable: true,
    resizable: true,
    backgroundColor: '#0f1116',
    title: 'مساعد الردود',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  panel.setAlwaysOnTop(config.pinned !== false, 'floating');
  panel.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  panel.on('close', () => {
    if (panel && !panel.isDestroyed()) {
      const b = panel.getBounds();
      config.bounds = { x: b.x, y: b.y, width: b.width, height: b.height };
      settings.save(configDir, config);
    }
  });
  panel.on('closed', () => { panel = null; });
  // أول ما البانل يرجع يبان، اقرا فورًا بدل ما تستنى الدورة الجاية
  panel.on('show', () => { if (!stopped) readOnce().catch(() => {}); });
  panel.on('restore', () => { if (!stopped) readOnce().catch(() => {}); });
  startUpdateWatch();
}

// مستطيل البانل بالنسبة لنافذة كروم، بالبكسل اللي الصورة بتترسم بيه
function langLabel(code) {
  const c = String(code || '').toLowerCase();
  if (c.startsWith('ar')) return 'العربية';
  if (c.startsWith('en')) return 'الإنجليزية';
  return c || 'غير معروفة';
}

let screenKey = '';
let screenRevision=0;
let readEpoch = 0;
function resetScreen() {
  screenRevision++; lastScenario=null;
  cards = []; lastAnalysis = null; lastCustomerText = ''; screenKey = '';
  customerName = ''; nameChoices = []; gender = ''; genderReason = ''; selected = 0;
}
async function readOnce() {
  if (!hasPassword()) return;
  if (stopped) return;
  if (busy) return;
  busy = true;
  try {
    const epoch = readEpoch;
    const startedAt = Date.now();
    readCount += 1;
    // الحالة بتتغير أول ما القراءة تبدأ، مش لما تخلص — عشان تبان إنها شغالة
    // مع نتيجة ظاهرة: نغيّر مؤشر القراءة بس، من غير ما الردود تختفي كل دورة.
    if (lastState && lastState.cards && lastState.cards.length) { lastState = { ...lastState, reading: true, readCount }; send('state', lastState); }
    else pushState({reading:true,readCount,source:'image',detail:'قراءة محلية',canCopy:false});
    logLine('read #' + readCount + ' start');
    const ocr = await readWindow(desktopCapturer,config.cropPreset,selectedWindow);
    logLine('read #' + readCount + ' ocr ' + (ocr.ok ? 'ok' : 'failed: ' + (ocr.error || '')) + ' in ' + (Date.now() - startedAt) + 'ms');
    if (epoch !== readEpoch || stopped) return;
    windowChoices=ocr.choices||windowChoices;
    if(selectedWindow&&!windowChoices.some(x=>x.id===selectedWindow))selectedWindow="";
    const win=ocr.window;
    targetWindow=win || null;
    setupNeeded=false;
    const analysis=ocr.analysis;
    const source='image';
    const detail='قراءة محلية · عربي / English';
    if(!ocr.ok || !analysis?.messageLike){
      resetScreen();pushState({source,detail,message:ocr.error || 'النص مش واضح. جرّب البحث اليدوي.',canCopy:false});return;
    }
    // الاسم من سطر الوقت تحت رسالة العميل، واللغة من رسالته لو لوحة الحالة مش مقروءة.
    const footerName=analysis.footerNames&&analysis.footerNames[config.taughtSide||'left'];
    if(footerName&&(!analysis.identity?.audience||analysis.identity.audience===audience))
      analysis.identity={...(analysis.identity||{}),name:footerName,audience,role:audience};
    const key=JSON.stringify([win.hwnd,win.title,analysis.issue?.label,analysis.identity?.name,analysis.identity?.audience,analysis.lines.map(l=>[l.text,l.internalNote,l.confirmedPublic])]);
    const unchanged = screenKey === key;
    // الكيس ما اتغيرش → نبطّأ القراءة بدل ما نعمل OCR كل ٣ ثواني على الفاضي
    pollDelay = unchanged ? POLL_IDLE_MS : POLL_MS;
    if (!unchanged) resetScreen();
    screenKey = key;
    firstRead = false;

    if (!['left','right'].includes(config.taughtSide)) {
      resetScreen();
      pushState({needsSide:true, lastLeft:analysis.lastLeft || '', lastRight:analysis.lastRight || '',source,detail,canCopy:false});
      return;
    }
    // تصنيف صريح: عميل / فريقنا / بوت / غير معروف — والبوت مش رد
    const lines = classifyLines(analysis, config.taughtSide, config.botLabels,
      { customerName: (analysis.identity && analysis.identity.name) || '', agentName: agentName() });
    analysis.lines = lines;
    const verdict = pendingReply(lines);
    const savedBotLabels = Array.isArray(config.botLabels) ? config.botLabels.filter(Boolean) : [];
    const botSeen = lines.some((l) => l.role === 'bot');
    // مفيش علامة بوت ظاهرة ومفيش تعليم محفوظ → تحذير صريح، مش سكوت
    const botWarning = !botSeen && savedBotLabels.length === 0 && lines.some(l=>l.role === "uncertain-team");
    const truncatedTop = Boolean(lines.length && Number(lines[0].tp) <= 40);

    if (!verdict.target) {
      resetScreen();
      pushState({
        message: 'لا توجد رسالة من العميل على الشاشة.',
        cards: [], customerText: '', source, detail,
        pending: false, answerTarget: null, botWarning, truncatedTop, canCopy: false
      });
      return;
    }

    const answerTarget = { text: verdict.target.text, time: verdict.target.time || '', role: 'customer' };
    if (!verdict.pending) {
      resetScreen();
      lastCustomerText = verdict.target.text;
      pushState({
        message: 'مفيش رد مطلوب — آخر رسالة من العميل اترد عليها.',
        cards: [], customerText: verdict.target.text, source, detail,
        pending: false, answerTarget, botWarning, truncatedTop, canCopy: false,
        answeredBy: verdict.answeredBy ? verdict.answeredBy.text : ''
      });
      return;
    }

    lastAnalysis = analysis;
    const picked = { ok: true, text: verdict.contextText || verdict.target.text, side: config.taughtSide };
    // The visible identity belongs only to that recipient. Outbound replies may target the other party.
    nameChoices = analysis.identity?.audience === audience ? nameCandidates(analysis) : [];
    let method = 'text';
    let aiNote = '';
    // nearMisses لازم يفضل في السكوب الخارجي: built معرّف جوه بلوك if اللي تحت.
    let nearMisses = [];
    if (!cards.length || picked.text !== lastCustomerText) {
      lastCustomerText = picked.text;
      const built = await buildCards(picked.text);
      if (epoch !== readEpoch || stopped) return;
      cards = built.cards;
      method = built.method;
      aiNote = built.note || '';lastMatchNote=aiNote;
      noticeOverride = built.cards.length ? '' : (built.note || '');
      customerName = await resolveCustomerName(built.name || '', customerLanguage());
      gender = built.gender || '';
      genderReason = built.genderReason || '';
      lastScenario = {
        id: built.scenarioLabelEn ? (built.scenarioLabelEn || '') : '',
        label: built.scenarioLabel || '',
        labelEn: built.scenarioLabelEn || '',
        stage: built.stage || '',
        stageEn: built.stageEn || '',
        nextStep: built.nextStep || '',
        nextStepEn: built.nextStepEn || '',
        turns: built.turns || 0,
        truncated: Boolean(built.truncated)
      };
      nearMisses = built.nearMisses || [];
      selected = 0;
    } else {
      method = cards.length && cards[0].method === 'ai' ? 'ai' : 'text';aiNote=lastMatchNote;
    }
    pushState({
      message: cards.length ? '' : (noticeOverride || 'مفيش فئة مناسبة في المكتبة لهذه الشكوى.'),
      customerText: lastCustomerText,
      cards,
      selected,
      source,
      detail,
      method,
      aiNote,
      audience,
      language: currentLanguage(lastCustomerText || ''),
      scenario: lastScenario,
      update: updateState,
      name: customerName,
      nameNote: customerName ? '' : (nameChoices.length ? 'الاسم مقروء لكن التحويل العربي فشل — تحية عامة' : 'الاسم مش مقروء من لوحة الحالة — تحية عامة'),
      nearMisses,
      nameChoices: nameChoices.map((n) => ({ text: n.text, source: n.source })),
      gender,
      genderReason,
      pending: true,
      uncertainReply: Boolean(verdict.uncertain),
      issueLabel: analysis.issue?.label||"",
      detectedAudience: analysis.identity?.audience||"",
      answerTarget,
      botWarning,
      truncatedTop,
      canCopy: cards.length > 0
    });
  } catch (err) {
    const reason = String((err && err.message) || err || 'خطأ غير معروف');
    logLine('read #' + readCount + ' threw: ' + reason);
    resetScreen();
    pushState({
      message: 'القراءة وقفت: ' + reason + ' · السجل: ' + logPath(),
      canCopy: false,
      reading: false
    });
  } finally {
    busy = false;
  }
}

function startUpdateWatch() {
  if (updateTimer) return;
  setTimeout(() => { checkUpdates().catch(() => {}); }, 1200);
  updateTimer = setInterval(() => { checkUpdates().catch(() => {}); }, 6 * 60 * 60 * 1000);
}

function appVersion() {
  try { return app.getVersion(); } catch (err) { return '0.0.0'; }
}

/*
  اسم الموظف: اللي في المكتبة هو الأصل («أحمد»)، واللي في الإعدادات بيلغي.
  المكتبة نفسها ما بتتعدلش: الاستبدال بيحصل وقت عرض الرد.
*/
function libraryAgentName() {
  const lib = store && store.library;
  const declared = String((lib && lib.agentName) || '').replace(/\s+/g, ' ').trim();
  if (declared) return declared;
  const first = (cards && cards[0] && (cards[0].rawM || cards[0].rawF)) || '';
  return detectAgentName(first);
}

function agentName() {
  const saved = String(config.agentName || '').replace(/\s+/g, ' ').trim();
  return saved || libraryAgentName() || 'أحمد';
}

/*
  لغة العميل من «Language» في ORDER DETAILS، مش من نص المحادثة ومش تخمين.
  فاضية = مش معروفة → تحية عامة من غير اسم.
*/
function customerLanguage() {
  const raw = String((lastAnalysis && lastAnalysis.identity && lastAnalysis.identity.language) || '');
  if (/arabic|عربي|عربية/i.test(raw)) return 'ar';
  if (/english|إنجليز|انجليز/i.test(raw)) return 'en';
  return detectLanguage(lastCustomerText || '') || '';
}

/*
  اسم العميل اللي بيتحط في الرد:
  - إنجليزي العميل → الاسم زي ما هو.
  - عربي والاسم لاتيني → تحويل بالـAI على الـworker؛ فشل التحويل → مفيش اسم.
  - اللغة مش معروفة → مفيش اسم (تحية عامة).
  الاسم الأول بس، ومفيش أي تخمين.
*/
const translitCache = new Map();
const TRANSLIT_RETRY_MS = 5 * 60 * 1000;

async function resolveCustomerName(raw, language) {
  const first = firstName(String(raw || '').trim());
  if (!first) return '';
  const lang = String(language || '');
  if (lang === 'en') return first;
  if (lang !== 'ar') return '';
  if (/[\u0600-\u06FF]/.test(first)) return first;
  const key = 'ar|' + first.toLowerCase();
  const hit = translitCache.get(key);
  if (hit && (hit.value || Date.now() - hit.at < TRANSLIT_RETRY_MS)) return hit.value;
  const value = await translit.toArabic(first, { password: password(), timeoutMs: 4000 });
  translitCache.set(key, { value, at: Date.now() });
  return value;
}

// التحديث الذاتي الحقيقي محتاج app-update.yml اللي electron-builder بيطلعه.
// لو مش موجود (بناء فولدر عادي) بنرجع للفحص القديم اللي بيقارن الإصدار من GitHub.
function canAutoUpdate() {
  try {
    return app.isPackaged && fs.existsSync(path.join(process.resourcesPath || '', 'app-update.yml'));
  } catch (err) {
    return false;
  }
}

function setupUpdater() {
  // أوتو أبديت حقيقي: بينزّل لوحده، وبيتثبت لما البرنامج يقفل. مفيش تنزيل يدوي.
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-available', (info) => {
    updateState = {
      available: true,
      version: String((info && info.version) || ''),
      pageUrl: 'https://github.com/iamahmedgamal/support-reply-assistant-releases/releases/latest',
      failures: Number(config.updateFailures || 0),
      status: 'downloading',
      error: ''
    };
    pushState({});
  });
  autoUpdater.on('update-not-available', () => {
    if (updateState.status === 'error') return;
    updateState = { available: false, version: '', status: 'idle', error: '' };
    pushState({});
  });
  autoUpdater.on('download-progress', (p) => {
    updateState = Object.assign({}, updateState, { status: 'downloading', percent: Math.round(Number(p && p.percent) || 0) });
    pushState({});
  });
  // التحديث مبيتثبتش لوحده: بيتنزّل، والبانل يقول إنه جاهز، والتثبيت (اللي
  // بيقفل البرنامج ويفتحه تاني) بيحصل بدوسة صريحة من المستخدم.
  autoUpdater.on('update-downloaded', (info) => {
    updateState = Object.assign({}, updateState, {
      status: 'ready',
      version: String((info && info.version) || updateState.version || '')
    });
    pushState({});
  });
  autoUpdater.on('error', (err) => {
    const message = String((err && err.message) || err || 'فشل التحديث');
    config.updateFailures = Number(config.updateFailures || 0) + 1;
    settings.save(configDir, config);
    updateState = {
      available: Boolean(updateState.available),
      version: updateState.version || '',
      status: 'error',
      error: message.slice(0, 200),
      logPath: '',
      pageUrl: updateState.pageUrl || 'https://github.com/iamahmedgamal/support-reply-assistant-releases/releases/latest',
      failures: config.updateFailures
    };
    pushState({});
  });
}

async function checkUpdates() {
  if (!canAutoUpdate()) {
    const res = await updater.checkForUpdate({ currentVersion: appVersion() });
    if (res.ok && res.hasUpdate) {
      updateState = {
        available: true,
        version: res.version,
        pageUrl: 'https://github.com/iamahmedgamal/support-reply-assistant-releases/releases/tag/' + res.tag,
        failures: Number(config.updateFailures || 0),
        status: 'idle',
        error: ''
      };
    }
    pushState({});
    return updateState;
  }
  try {
    await autoUpdater.checkForUpdates();
  } catch (err) {
    updateState = Object.assign({}, updateState, { status: 'error', error: String((err && err.message) || err).slice(0, 200) });
    pushState({});
  }
  return updateState;
}

async function applyUpdate() {
  if (!canAutoUpdate()) {
    await shell.openExternal('https://github.com/iamahmedgamal/support-reply-assistant-releases/releases/latest');
    return { ok:false,error:'النسخة دي محتاجة تثبيت يدوي من صفحة الإصدار' };
  }
  if (!app.isPackaged) return { ok: false, error: 'التحديث يعمل في النسخة المثبتة فقط' };
  if (updateState.status === 'ready') {
    // المستخدم داس «تثبيت الآن» بنفسه — ده التأكيد الوحيد المطلوب
    setTimeout(() => { try { autoUpdater.quitAndInstall(false, true); } catch (err) { app.quit(); } }, 300);
    return { ok: true };
  }
  if (updateState.available) {
    try {
      updateState = Object.assign({}, updateState, { status: 'downloading', error: '' });
      pushState({});
      await autoUpdater.downloadUpdate();
      return { ok: true };
    } catch (err) {
      const message = String((err && err.message) || err).slice(0, 200);
      config.updateFailures = Number(config.updateFailures || 0) + 1;
      settings.save(configDir, config);
      updateState = Object.assign({}, updateState, { status: 'error', error: message, failures: config.updateFailures });
      pushState({});
      return { ok: false, error: message };
    }
  }
  return {ok:false, error:'مفيش تحديث جاهز'};
}

let languageChoice = 'auto';
ipcMain.handle('reply-language', async (_,value) => {
  languageChoice = ['ar','en'].includes(value) ? value : 'auto';
  readEpoch++;
  resetScreen();
  pushState({});
  await readOnce();
});
function currentLanguage(text) {
  if (languageChoice !== 'auto') return languageChoice;
  const detected = detectLanguage(text);
  if (detected) return detected;
  return config.uiLanguage === 'en' ? 'en' : 'ar';
}

function candidateList(text, language, options = {}) {
  const active = currentMatcher();
  if (!active) return {list:[], englishMissing:0};
  const genderGuess = detectGender(text).gender;
  const eligible = casesForAudience(store.library.cases,audience);
  const results = options.ids ? options.ids.map(id => ({ id, percent: 90, ...caseMeta(id) })) : active.match(text, 8, options);
  const out = [];
  let englishMissing = 0;
  for (const r of results) {
    const caseItem = eligible.find((c) => c.id === r.id);
    if (!caseItem) continue;
    if (language === 'en' && caseItem.replies.some(r=>manual.replyEligible(r,'ar')) && !caseItem.replies.some(r=>manual.replyEligible(r,'en'))) englishMissing++;
    const replies = caseItem.replies.filter(r => manual.replyEligible(r,language));
    const picked = pickReply({...caseItem,replies}, { gender: genderGuess });
    if (!picked) continue;
    const reply = picked.reply;
    const wantEnglish = language === 'en';
    const ready = reply.ready || {};
    // المكتبة الحية بتحط الإنجليزي في ready.en و ready.en_f، والنسخة القديمة في original
    const enBody = {
      m: String((reply.english && reply.english.m) || ready.en || ''),
      f: String((reply.english && reply.english.f) || ready.en_f || ready.en || '')
    };
    const hasEnglish = Boolean(enBody.m || enBody.f);
    if (wantEnglish && !hasEnglish) { englishMissing += 1; continue; }
    const source = wantEnglish ? enBody : ready;
    if (reply.missing || reply.review || reply.prov === 'ours' || !(source.m || source.f)) continue;
    // بلاغ سلامة: ممنوع اعتذار كأول اقتراح — لازم سؤال عن التفاصيل
    if (isSafetyCase(caseItem) && isApologyFirst(source.m || source.f)) continue;
    out.push({
      id: r.id,
      replyId: reply.id,
      prov: reply.prov || "",
      title: r.title,
      choices: manual.stageChoices(caseItem,{language,gender:genderGuess,percent:r.percent,kindLabel:picked.label}),
      caseTitle: caseItem.title || r.title,
      replyTitle: reply.title || '',
      stage: reply.stage || '',
      kind: reply.kind || '',
      review: Boolean(reply.review),
      enReview: Boolean((reply.english && reply.english.review) || ready.en_review),
      hasEnglish,
      sectionName: r.sectionName || 'بدون قسم',
      percent: r.percent,
      rawM: source.m || '',
      rawF: source.f || '',
      langFallback: false,
      fields: reply.fields || [],
      kindLabel: picked.label,
      variants: wantEnglish ? [] : (caseItem.replies || []).filter(r => !r.review && r.id.startsWith(reply.id + '-comp-')).map((r) => ({ id: r.id, label: r.compensationLabel || '', m: (r.ready && r.ready.m) || '', f: (r.ready && r.ready.f) || '' })),
      approximated: Boolean(picked.approximated),
      method: 'text',
      reason: ''
    });
  }
  return { list: out, englishMissing };
}

function caseMeta(id) {
  const c = store.library.cases.find(x => x.id === id) || {};
  return { title: c.title || '', sectionName: c.sectionName || '' };
}
// تصنيف Beehive الظاهر لما يطابق عنوان حالة في المكتبة بالظبط.
function issueCaseIds(issue) {
  if (!issue?.query) return [];
  const want = normalizeText(issue.query);
  return casesForAudience(store.library.cases, audience).filter(c => normalizeText(c.title) === want).map(c => c.id).slice(0, 1);
}

function contextFor(text, language) {
  const analysis = lastAnalysis || { lines: [] };
  const lines = analysis.lines || [];
  const name = nameChoices.length ? nameChoices[0].text : '';
  const transcript = buildTranscript(analysis, {
    customerName: name, language, maxChars: 12000, customerSide: config.taughtSide || 'left'
  });
  const fromScreen = panelMeta(lines);
  const meta = Object.assign({}, fromScreen, config.caseMeta || {});
  const scenario = matchScenario({
    transcript: transcript.text,
    customerText: transcript.customerText,
    customerTurns: transcript.customerTurns,
    sectionName: ''
  });
  return { transcript, meta, scenario };
}

async function buildCards(text) {
  const language = currentLanguage(text);
  // سطور القراءة مفيهاش دور (side بس)، وcomplaintQuery بتفلتر على role —
  // فكانت بترجع نص الشاشة كله (لوحة الإنجليزي والوقت) والمطابقة بتفشل.
  const classified=lastAnalysis?classifyLines(lastAnalysis,config.taughtSide||'left',config.botLabels,{customerName:(lastAnalysis.identity&&lastAnalysis.identity.name)||'',agentName:agentName()}):[];
  const query=complaintQuery(text,classified);
  const built=query?candidateList(query,language):{list:[],englishMissing:0};
  const issue=lastAnalysis?.issue;
  const byIssue=issue?.query?candidateList(issue.query,language):{list:[]};
  let candidates=rankEvidence(built.list,byIssue.list);
  const exactIds=issueCaseIds(issue);
  const exact=exactIds.length?candidateList(query||issue.query,language,{ids:exactIds}).list.map(c=>({...c,tagAgrees:true,reason:'مطابق لتصنيف Beehive الظاهر'})):[];
  if(exact.length)candidates=[...exact,...candidates.filter(c=>c.id!==exact[0].id)].slice(0,3);
  const ctx = contextFor(text, language);
  // Do not derive recipient gender from a complaint addressed to the opposite party.
  const sameParty=lastAnalysis?.identity?.audience===audience || !lastAnalysis?.identity?.audience;
  const inferred=sameParty?detectGender(text):{gender:'unknown'};
  const empty = {
    cards: [], method: 'text', note: '',
    name: nameChoices.length ? nameChoices[0].text : '',
    gender: ({male:'m',female:'f'}[inferred.gender] || ''),
    genderReason: inferred.gender!=='unknown' ? 'استدلال من كلام الطرف نفسه — قابل للتعديل' : '',
    stage: ctx.scenario.stage, stageEn: ctx.scenario.stageEn,
    nextStep: '', nextStepEn: '',
    scenarioLabel: ctx.scenario.label, scenarioLabelEn: ctx.scenario.labelEn,
    turns: ctx.transcript.turns, truncated: ctx.transcript.truncated
  };
  if (!candidates.length) {
    // مفيش مرشح خالص: نقول «مفيش فئة مناسبة» ونوري أقرب الحالات بالاسم والنسبة
    const nearest = query ? currentMatcher() && currentMatcher().match(query, 3, { relaxed: true }) : [];
    if (nearest && nearest.length) {
      empty.nearMisses = nearest.map((c) => ({ id: c.id, title: c.title, percent: c.percent, section: c.sectionName || '' }));
      empty.note = 'مفيش فئة مناسبة في المكتبة لهذه الشكوى. أقرب الحالات اللي موجودة تحت — راجعها أو ابحث يدويًا.';
    }
    if(!query)empty.note='الرسالة الظاهرة متابعة فقط. أظهر الشكوى الأصلية أو استخدم البحث اليدوي.';
    else if(issue?.query)empty.note='التصنيف الظاهر وحده غير كافٍ لتحديد الرد. ابحث يدويًا عن الحالة.';
    if (language === 'en' && built.englishMissing > 0) {
      empty.noEnglish = true;
      empty.note = 'مفيش نسخة إنجليزية بين ' + built.englishMissing + ' رد قريب. راجع المكتبة.';
    }
    return empty;
  }

  // اقتراح غلط واثق أسوأ من مفيش اقتراح: تحت الحد بنعرض أقرب حالات، والضغط على حالة يفتح ردها
  if (candidates[0].percent < MIN_SUGGEST_PERCENT) {
    return { ...empty,
      note: 'مش متأكد من الحالة. دوس على أقرب حالة تحت عشان تشوف ردها، أو ابحث يدويًا.',
      cards: [],
      nearMisses: candidates.slice(0,3).map(c=>({ id:c.id, title:c.caseTitle||c.title, percent:c.percent, section:c.sectionName||'' }))
    };
  }
  const mismatch=issue?.query&&!candidates.some(c=>c.tagAgrees);
  const note=mismatch?'التصنيف الظاهر لا يتفق مع نتائج المحادثة؛ راجع الحالة قبل النسخ.':candidates[0].percent<55?'المطابقة تقريبية؛ اختر الرد بعد مراجعة الحالة.':'';
  return { ...empty, note, cards: candidates, nextStep:'', nextStepEn:'' };
}

/*
  القراءة الدورية: بتقف خالص لما البانل يكون مقفول أو مصغّر (مفيش داعي
  نقرا شاشة المستخدم من غير ما حد شايف النتيجة)، وبتبطّأ لما الكيس ما بيتغيرش.
*/
let pollDelay = POLL_MS;

function panelVisible() {
  // البانل المصغّر مش سبب لوقف القراءة: المستخدم بيصغّره عشان يشوف بيهايف،
  // ولازم يلاقي الاقتراح جاهز لما يرجع. بنوقف بس لما البانل يتقفل.
  try { return Boolean(panel && !panel.isDestroyed() && (panel.isVisible() || panel.isMinimized())); }
  catch (err) { return false; }
}

function startPolling() {
  if (pollTimer) return;
  pollDelay = POLL_MS;
  const tick = () => {
    pollTimer = null;
    if (stopped) return;
    if (!panelVisible()) { pollTimer = setTimeout(tick, POLL_IDLE_MS); return; }
    readOnce().catch(() => {}).then(() => {
      if (!stopped && !pollTimer) pollTimer = setTimeout(tick, pollDelay);
    });
  };
  tick();
}

function stopPolling() {
  if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
}

/*
  اختصارين على مستوى النظام: بيشتغلوا والبرنامج في الخلفية.
  لو النظام رفض أحدهما (تضارب مع اختصار تاني) بنسجله ونقوله في البانل.
*/
function registerShortcuts() {
  const tryRegister = (accelerator, handler) => {
    try { return globalShortcut.register(accelerator, handler) === true; } catch (err) { return false; }
  };
  shortcutStatus = {
    // Ctrl+Shift+R و Ctrl+Shift+C محجوزين لكروم (هارد ريلود + أداة العنصر)،
    // وكان البرنامج بيسرقهم من غير ما المستخدم يقصد. Ctrl+Alt مش مستخدم في كروم.
    read: tryRegister('CommandOrControl+Alt+R', () => { readOnce().catch(() => {}); }),
    // Ctrl+Alt+Space: يجيب البانل قدّام أي نافذة ويقرا الشاشة ويقترح الرد على طول.
    summon: tryRegister('CommandOrControl+Alt+Space', () => {
      if (panel && !panel.isDestroyed()) {
        if (panel.isMinimized()) panel.restore();
        panel.showInactive();
        panel.moveTop();
      }
      readOnce().catch(() => {});
    }),
    copy: tryRegister('CommandOrControl+Alt+C', () => {
      if (panel && !panel.isDestroyed()) {
        panel.webContents.executeJavaScript('window.__copySelected && window.__copySelected()').catch(() => {});
      }
    })
  };
  return shortcutStatus;
}

async function checkBrowserNow() {
  await readOnce();
  return {ok:Boolean(targetWindow),title:targetWindow?.title||'',error:lastState?.message||''};
}

ipcMain.handle('check-browser', async () => checkBrowserNow());

// تعليم البوت مرة واحدة: اسم/ليبل البوت زي ما بيظهر في الشات، ويتحفظ
ipcMain.handle('set-bot-label', async (event, value) => {
  const label = String(value || '').trim().slice(0, 40);
  if (!label) return { ok: false };
  const list = Array.isArray(config.botLabels) ? config.botLabels.slice() : [];
  if (!list.some((x) => String(x).trim().toLowerCase() === label.toLowerCase())) list.push(label);
  config.botLabels = list.slice(0, 5);
  settings.save(configDir, config);
  readOnce().catch(() => {});
  return { ok: true, labels: config.botLabels };
});

const SELFTEST = process.argv.includes('--selftest');

/*
  فحص حقيقي للمحرك من النسخة المثبتة: بيقرا صورة فيها عربي وإنجليزي،
  بيكتب النتيجة في ملف (لأن ويندوز مش بيرجّع stdout من تطبيق واجهة)،
  وبينهي بكود نجاح/فشل. البناء بيقرا الملف ده ويفشل لو المحرك ما قامش.
*/
/*
  الفحص بيشغّل المحرك في عملية نود منفصلة (ELECTRON_RUN_AS_NODE=1).
  السبب: في 3.0.30 و3.0.31 التطبيق نفسه علّق جوه createWorker، وأي مؤقت
  جوه نفس العملية مابيشتغلش لو الـevent loop اتقفل. العملية الابنة بتكتب
  سطر لكل مرحلة مع fsync، فلو الأب قتلها الملف بيقول وقفت فين.
*/
async function runSelfTest() {
  const started = Date.now();
  const os = require('os');
  const { spawn } = require('child_process');
  const resultFile = path.join(os.tmpdir(), 'beehivereply-selftest.txt');
  const logFile = path.join(os.tmpdir(), 'beehivereply-selftest.log');
  const imagePath = path.join(os.tmpdir(), 'beehivereply-selftest.png');
  const modules = process.resourcesPath
    ? path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules')
    : path.join(__dirname, '..', 'node_modules');
  const tess = process.resourcesPath
    ? path.join(process.resourcesPath, 'tessdata')
    : path.join(__dirname, '..', 'tessdata');
  const script = path.join(__dirname, '..', 'scripts', 'ocr-selftest.cjs');
  try { fs.writeFileSync(imagePath, Buffer.from(require('./selftest-image'), 'base64')); } catch (err) { /* الصورة بتتكتب من الحزمة */ }
  try { fs.unlinkSync(resultFile); } catch (err) { /* مفيش نتيجة قديمة */ }
  try { fs.unlinkSync(logFile); } catch (err) { /* مفيش لوج قديم */ }
  const args = [script, '--log', logFile, '--result', resultFile, '--modules', modules, '--tess', tess, '--image', imagePath];
  const at = process.argv.indexOf('--selftest');
  const userImages = process.argv.slice(at + 1).filter((x) => !x.startsWith('-') && fs.existsSync(x));
  if (userImages.length) args[args.indexOf('--image') + 1] = userImages[0];
  logLine('selftest spawn ' + args.join(' ') + ' electron=' + process.versions.electron + ' node=' + process.versions.node);
  let child;
  try {
    child = spawn(process.execPath, args, {
      env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }),
      windowsHide: true
    });
  } catch (err) {
    const line = 'SELFTEST FAIL spawn failed: ' + String((err && err.message) || err);
    try { fs.writeFileSync(resultFile, line + '\n', 'utf8'); } catch (e) { /* مفيش ملف */ }
    logLine(line);
    return 1;
  }
  const code = await new Promise((resolve) => {
    const timer = setTimeout(() => { try { child.kill(); } catch (err) { /* اتقفل خلاص */ } resolve('timeout'); }, 60000);
    child.on('exit', (c) => { clearTimeout(timer); resolve(c); });
    child.on('error', () => { clearTimeout(timer); resolve('spawn-error'); });
  });
  let line = '';
  try { line = fs.readFileSync(resultFile, 'utf8').trim(); } catch (err) { line = ''; }
  if (!line) {
    let tail = '';
    try { tail = fs.readFileSync(logFile, 'utf8').trim().split('\n').slice(-3).join(' | '); } catch (err) { tail = 'no child log'; }
    line = 'SELFTEST FAIL no result (child=' + code + ') last: ' + tail;
    try { fs.writeFileSync(resultFile, line + '\n', 'utf8'); } catch (err) { /* مفيش ملف */ }
  }
  logLine(line + ' ms=' + (Date.now() - started) + ' log=' + logFile);
  return /^SELFTEST OK/.test(line) ? 0 : 1;
}

app.whenReady().then(async () => {
  configDir = dataDir();
  config = settings.load(configDir);
  if (SELFTEST) {
    let code = 1;
    try { code = await runSelfTest(); }
    catch (err) {
      // حتى لو الفحص نفسه وقع، لازم يبقى فيه سبب مكتوب
      try { fs.writeFileSync(path.join(os.tmpdir(), 'beehivereply-selftest.txt'), 'SELFTEST FAIL selftest crashed: ' + String((err && err.message) || err) + '\n', 'utf8'); } catch (e) {}
      code = 1;
    }
    app.exit(code);
    return;
  }
  if (canAutoUpdate()) setupUpdater();
  audience = config.audience === 'driver' ? 'driver' : 'customer';
  makeStore();
  createPanel();
  registerShortcuts();
  if (hasPassword()) {
    startPolling(); store.sync().then(() => { rebuildMatcher(); }).catch(() => {});
  }
});

app.on('will-quit', () => { closeReader().catch(()=>{}); try { globalShortcut.unregisterAll(); } catch (err) { /* مفيش اختصارات */ } });

app.on('window-all-closed', () => { app.quit(); });

ipcMain.handle('boot', async () => {
  pushState({});
  return lastState;
});

ipcMain.handle('login', async (event, plain) => {
  const candidate = String(plain || '');
  if (!candidate) return { ok: false, error: 'أدخل كلمة السر.' };
  const probe = new LibraryStore({ dir: dataDir(), url: LIBRARY_URL, password: candidate });
  const result = await probe.sync();
  if (!result.ok || probe.status.source !== "remote") {
    return { ok: false, error: result.error || 'كلمة السر غير صحيحة.' };
  }
  settings.setPassword(configDir, config, candidate, safeStorage);
  makeStore();
  store.setLibrary(probe.library, probe.status.source || 'remote');
  if (probe.library) store.saveCache(probe.library);
  rebuildMatcher();
  firstRead = true;
  startPolling();
  startUpdateWatch();
  checkBrowserNow().catch(() => {});
  pushState({});
  return { ok: true };
});

ipcMain.handle('set-side', async (event, side) => {
  if (side === '' || side === null) {
    // إلغاء التعليم: بنرجّعه يسأل تاني، ومبنقترحش حاجة لحد ما يجاوب
    config.taughtSide = null;
    settings.save(configDir, config);
    lastCustomerText = '';
    cards = [];
    selected = 0;
    firstRead = true;
    pushState({ needsSide: true, message: '', cards: [], customerText: '' });
    readOnce().catch(() => {});
    return { ok: true, cleared: true };
  }
  if (side !== 'right' && side !== 'left') return { ok: false };
  config.taughtSide = side;
  settings.save(configDir, config);
  lastCustomerText = '';
  firstRead = true;
  readOnce().catch(() => {});
  return { ok: true };
});

ipcMain.handle('stop', async () => {
  stopped = !stopped;
  if (stopped) {
    stopPolling();

    readEpoch++; resetScreen();
  } else {
    startPolling();
  }
  pushState({});
  return stopped;
});

ipcMain.handle('diagnose', async () => {
  const lines=['قارئ الصور المحلي · '+appVersion(),'لا يعتمد على PowerShell أو المتصفح من الداخل','السجل: '+logPath()];
  try {
    const engine = require('./screen-ocr').enginePaths();
    lines.push(engine.ok ? 'مسارات المحرك: سليمة (' + engine.workerPath + ')' : 'مسارات المحرك ناقصة: ' + engine.tried.join(' | '));
  } catch (err) { lines.push('تعذّر فحص مسارات المحرك: ' + String((err && err.message) || err)); }
  if(stopped)return {lines:[...lines,'القراءة متوقفة']};
  if(busy)return {lines:[...lines,'جاري القراءة. انتظر النتيجة.']};
  busy=true;
  try{
    const result=await readWindow(desktopCapturer,config.cropPreset,selectedWindow);
    lines.push(result.ok?'عدد سطور المحادثة '+result.analysis.lines.length:result.error);
  }catch(e){lines.push('تعذّر تهيئة محرّك OCR المحلي. تأكد من اكتمال التثبيت.')}
  finally{busy=false}
  return {lines};
});
ipcMain.handle('choose-window', async (_,value)=>{
  if(typeof value!=="string"||value&&!windowChoices.some(x=>x.id===value))return false;
  selectedWindow=value;readEpoch++;resetScreen();pushState({canCopy:false});readOnce().catch(()=>{});return true;
});
ipcMain.handle('crop-preset', async(event,value)=>{
  if(!['standard','wide','compact'].includes(value))return false;
  config.cropPreset=value;settings.save(configDir,config);
  readEpoch++;resetScreen();readOnce().catch(()=>{});
  return true;
});
ipcMain.handle('read-now', async () => {
  await readOnce();
  return lastState;
});

// المستخدم اختار حالة من «أقرب الحالات»: نعرض ردها زي أي اقتراح.
ipcMain.handle('open-case', async (_, id) => {
  if (!store?.library?.cases.some(c => c.id === id)) return false;
  const list = candidateList(lastCustomerText || '', currentLanguage(lastCustomerText || ''), { ids: [id] }).list;
  if (!list.length) { pushState({ cards: [], message: 'الحالة دي مفيهاش رد جاهز بلغة العميل. ابحث يدويًا.' }); return false; }
  cards = list.map(c => ({ ...c, reason: 'حالة اخترتها بنفسك' })); selected = 0; lastMatchNote = '';
  pushState({});
  return true;
});

ipcMain.handle('set-name', async (event, value) => {
  customerName = String(value || '').slice(0, 60);
  pushState({});
  return customerName;
});

ipcMain.handle('set-agent-name', async (event, value) => {
  const name = String(value || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (name) config.agentName = name;
  else delete config.agentName;
  settings.save(configDir, config);
  pushState({});
  return agentName();
});

ipcMain.handle('set-gender', async (event, value) => {
  gender = value === 'm' || value === 'f' ? value : '';
  genderReason = '';
  pushState({});
  return gender;
});

ipcMain.handle('set-audience', async (event, value) => {
  const next = value === 'driver' ? 'driver' : 'customer';
  if (next === audience) return audience;
  readEpoch++; resetScreen();
  audience = next;
  config.audience = next;
  settings.save(configDir, config);
  lastCustomerText = '';
  cards = [];
  selected = 0;
  pushState({ cards: [], customerText: '', method: 'text' });
  readOnce().catch(() => {});
  return audience;
});

ipcMain.handle('copy-reply', async (event, text) => {
  if (!String(text || '').trim() || /{{[^}]*}}/.test(text)) return false;
  clipboard.writeText(latinDigits(text));
  return true;
});

/*
  بحث يدوي في المكتبة: نفس محرك المطابقة، بس على نص ملزوق بدل الشاشة.
  بيشتغل من غير قراءة الشاشة خالص، ومش بيلمس حالة البانل ولا الكروت المقترحة.
*/
ipcMain.handle('manual-search', async (event, payload) => {
  const body = payload || {};
  const query = String(body.text || '').slice(0, 4000);
  if (!query.trim()) return { ok: true, cards: [], englishMissing: 0, total: 0 };
  const guessed = detectGender(query);
  const result = manual.search(store && store.library, {
    query,
    audience: body.audience === 'driver' ? 'driver' : 'customer',
    language: body.language === 'en' ? 'en' : 'ar',
    gender: body.gender || guessed.gender,
    limit: 8
  });
  return { ok: true, cards: result.cards, englishMissing: result.englishMissing, total: result.total };
});

/* تصفّح المكتبة كلها بالجمهور واللغة، من غير نص */
ipcMain.handle('manual-browse', async (event, payload) => {
  const body = payload || {};
  const result = manual.browse(store && store.library, {
    audience: body.audience === 'driver' ? 'driver' : 'customer',
    language: body.language === 'en' ? 'en' : 'ar',
    gender: body.gender || '',
    limit: 40
  });
  return { ok: true, cards: result.cards, englishMissing: result.englishMissing, total: result.total };
});

ipcMain.handle('select', async (event, index) => {
  const i = Number(index);
  if (Number.isInteger(i) && i >= 0 && i < cards.length) {
    selected = i;
    pushState({});
  }
  return selected;
});

/* عدّاد شكاوى الكابتن */
function complaintRows(text, adjust) {
  const counts = complaints.countComplaints(text);
  const adj = adjust && typeof adjust === 'object' ? adjust : {};
  return complaints.COMPLAINTS.map(c => {
    const n = Math.max(0, (counts[c.id] || 0) + (Number(adj[c.id]) || 0));
    const step = complaints.stepFor(c, n);
    const caseItem = step && store && store.library ? (store.library.cases || []).find(x => x.id === step.case) : null;
    return { id: c.id, name: c.name, n, src: c.src, steps: c.steps.map(s => ({ ...s, now: s === step })), caseTitle: caseItem ? caseItem.title : '' };
  });
}
ipcMain.handle('count-complaints', async (event, payload) => {
  const body = payload || {};
  return { ok: true, rows: complaintRows(String(body.text || '').slice(0, 20000), body.adjust) };
});
ipcMain.handle('ratings-windows', async () => {
  try { return { ok: true, windows: await listWindows(desktopCapturer) }; }
  catch (err) { return { ok: false, windows: [], error: String((err && err.message) || err) }; }
});
ipcMain.handle('read-ratings', async (event, payload) => {
  const body = payload || {};
  try {
    const res = await readWholeWindow(desktopCapturer, String(body.id || ''));
    if (!res.ok) return res;
    return { ok: true, title: res.title, text: res.text, rows: complaintRows(res.text, body.adjust) };
  } catch (err) { return { ok: false, error: String((err && err.message) || err) }; }
});

ipcMain.handle('check-update', async () => checkUpdates());
ipcMain.handle('open-log', async () => {
  const file = updateState.logPath || path.join(os.tmpdir(), 'beehivereply-update.log');
  try { await shell.openPath(file); return true; } catch (err) { return false; }
});
ipcMain.handle('open-release', async () => {
  const url = updateState.pageUrl || 'https://github.com/iamahmedgamal/support-reply-assistant-releases/releases/latest';
  try { await shell.openExternal(url); return true; } catch (err) { return false; }
});
ipcMain.handle('apply-update', async () => applyUpdate());
ipcMain.handle('minimize', async () => { if (panel && !panel.isDestroyed()) panel.minimize(); return true; });

ipcMain.handle('pin', async (event, pinned) => {
  config.pinned = Boolean(pinned);
  settings.save(configDir, config);
  if (panel) panel.setAlwaysOnTop(Boolean(pinned), 'floating');
  return config.pinned;
});

ipcMain.handle('quit', async () => { app.quit(); return true; });


