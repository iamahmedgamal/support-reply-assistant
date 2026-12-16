'use strict';

/*
  مساعد الردود — البانل اللي بيقرا المحادثة من شجرة الوصول وبيقترح ٣ ردود.

  قواعد ثابتة:
  - مفيش أي حاجة بتتحط جوه كروم، ومفيش أي حاجة بتطلع من الجهاز غير طلب المكتبة.
  - البانل بيفضل فوق ومش بيتقفل لما تدوس برّه.
  - لو مش قادر يقرا، بيقول جملة واحدة ومش بيقترح أي حاجة.
  - مفيش تخمين لمين العميل: بيتعلّم من دوسة واحدة.
*/

const path = require('path');
const fs = require('fs');
const os = require('os');
const { app, BrowserWindow, ipcMain, clipboard, screen, safeStorage, shell, desktopCapturer, globalShortcut } = require('electron');

const settings = require('./settings');
const { LibraryStore, pickReply, casesForAudience } = require('./library');
const { createMatcher } = require('./matcher');
const { detectGender } = require('./gender');
const { listBrowserWindows, pickWindow, isBeehiveWindow, readConversation, readOcr, analysisFromOcr, pickCustomerMessage, classifyLines, pendingReply, nameCandidates, personaGender } = require('./reader');
const { suggestWithAi, rephraseReply, applyFields, aiEndpoint, detectLanguage } = require('./ai');
const { buildTranscript, panelMeta } = require('./context');
const { analyzeUia } = require('./analyze');
const cdp = require('./cdp');
const updater = require('./updater');
const manual = require('./manual');
const { autoUpdater } = require('electron-updater');
const { spawn } = require('child_process');
const { matchScenario } = require('./scenarios');

const LIBRARY_URL = 'https://bolt-support-templates.ahmedgamalhq.workers.dev/api/library.json';
const AI_URL = 'https://bolt-ai.ahmedgamalhq.workers.dev/api/suggest';
const POLL_MS = 3000;

app.setName('BeehiveReply');

let panel = null;
let config = {};
let configDir = '';
let store = null;
let matcher = null;
let targetWindow = null;
let pollTimer = null;
let busy = false;
let stopped = false;
let setupNeeded = false;      // خطوة أول مرة: تأكيد إن المتصفح موجود
let shortcutStatus = { read: false, copy: false };          // زر الإيقاف: مفيش قراءة ومفيش نداء لحد ما يترجع
let inflightAbort = null;     // النداء الجاري عشان الإيقاف يقطعه في نفس اللحظة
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
const saidBodies = new Map();
// رسالة الشرح اللي بتظهر مكان الكروت لما مفيش قالب مناسب
let noticeOverride = '';
let updateState = { available: false, version: '', status: 'idle', error: '' };
let updateTimer = null;

function dataDir() {
  return app.getPath('userData');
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
    reading: busy,
    stopped,
    pending: true,
    answerTarget: null,
    botWarning: false,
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
  panel.setAlwaysOnTop(config.pinned !== false, 'screen-saver');
  panel.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  panel.on('close', () => {
    if (panel && !panel.isDestroyed()) {
      const b = panel.getBounds();
      config.bounds = { x: b.x, y: b.y, width: b.width, height: b.height };
      settings.save(configDir, config);
    }
  });
  panel.on('closed', () => { panel = null; });
  startUpdateWatch();
}

// مستطيل البانل بالنسبة لنافذة كروم، بالبكسل اللي الصورة بتترسم بيه
function panelRectInWindow(win) {
  try {
    if (!panel || panel.isDestroyed() || !win) return null;
    const wb = panel.getBounds();
    const dipWin = screen.screenToDipRect(null, { x: win.left, y: win.top, width: win.width, height: win.height });
    if (!dipWin || !dipWin.width || !dipWin.height) return null;
    const sx = win.width / dipWin.width;
    const sy = win.height / dipWin.height;
    return {
      x: Math.round((wb.x - dipWin.x) * sx),
      y: Math.round((wb.y - dipWin.y) * sy),
      width: Math.round(wb.width * sx),
      height: Math.round(wb.height * sy)
    };
  } catch (err) {
    return null;
  }
}

// لازم الاتجاهين مع بعض: سطر واحد على ناحية واحدة مش محادثة
// بصمة السكريبت اللي اشتغل فعلًا: عشان لو الخطأ رجع نعرف أنهي ملف بالظبط
// بياخد نص عربي بس؛ أي نص إنجليزي بيترجع بديل عربي
function arabicOr(value, fallback) {
  const v = String(value || '').trim();
  if (!v) return fallback;
  const arabic = (v.match(/[\u0600-\u06FF]/g) || []).length;
  const letters = v.replace(/[^\p{L}]/gu, '').length;
  return letters && arabic / letters >= 0.5 ? v : fallback;
}

function langLabel(code) {
  const c = String(code || '').toLowerCase();
  if (c.startsWith('ar')) return 'العربية';
  if (c.startsWith('en')) return 'الإنجليزية';
  return c || 'غير معروفة';
}

function scriptFingerprint(name) {
  try {
    const file = path.join(__dirname, 'ps', name);
    const hash = require('crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 12);
    const name = String(name || '');
    return { file, name, hash };
  } catch (err) {
    return { file: '', hash: '' };
  }
}

// التصوير من جوّه Electron: مفيش PowerShell ولا GetWindowRect في الخطوة دي
async function captureChromeWindow(win) {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['window'],
      thumbnailSize: { width: Math.max(320, Number(win.width) || 1280), height: Math.max(240, Number(win.height) || 800) },
      fetchWindowIcons: false
    });
    const title = String(win.title || '').trim();
    let source = title ? sources.find((s) => s.name === title) : null;
    if (!source && title) source = sources.find((s) => s.name && (title.includes(s.name) || s.name.includes(title)));
    if (!source) return { ok: false, error: 'لم يُعثر على نافذة كروم في مصادر التصوير', count: sources.length };
    const img = source.thumbnail;
    if (!img || img.isEmpty()) return { ok: false, error: 'الصورة جاءت فارغة' };
    const size = img.getSize();
    const file = path.join(app.getPath('temp'), 'beehive-capture-' + Date.now() + '.png');
    fs.writeFileSync(file, img.toPNG());
    return { ok: true, path: file, width: size.width, height: size.height, source: String(source.name || '') };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }
}

function treeUsable(analysis) {
  return Boolean(analysis && analysis.ok && Number(analysis.messageLike) >= 2 && analysis.lastLeft && analysis.lastRight);
}

/*
  القراءة من الـDOM عبر CDP: الطريق الأساسي. بيفتح كروم ببروفايل منفصل
  وبورت تصحيح محلي، وبيقرا الصفحة من جوه المتصفح نفسه.
*/
const BEEHIVE_URL = 'https://beehive.bolt.eu/customer_support/case';
let cdpInfo = { ok: false, error: 'لسه ما اتجرّبش', version: '', url: '', count: 0 };

async function readViaCdp() {
  const port = Number(config.cdpPort) || 9333;
  const dir = path.join(app.getPath('userData'), 'chrome-profile');
  const L = await cdp.launch({ port, userDataDir: dir, url: BEEHIVE_URL });
  if (!L.ok) {
    cdpInfo = { ok: false, error: L.error, version: '', url: '', count: 0 };
    return { ok: false, error: L.error };
  }
  const R = await cdp.readPage(port, { urlHint: 'beehive' });
  if (!R.ok) {
    cdpInfo = { ok: false, error: R.error, version: L.version, url: (R.target && R.target.url) || '', count: 0 };
    return { ok: false, error: R.error };
  }
  const analysis = analyzeUia(R.raw, {});
  cdpInfo = { ok: true, error: '', version: L.version, url: (R.target && R.target.url) || '', count: R.raw.count || 0 };
  return {
    ok: true,
    analysis,
    detail: 'CDP: ' + (R.raw.count || 0) + ' عنصرًا · كروم ' + L.version + ' · ' + String((R.target && R.target.url) || '').slice(0, 80),
  };
}

async function readOnce() {
  if (!hasPassword()) return;
  if (stopped) return;
  if (busy) return;
  busy = true;
  try {
    let analysis = null;
    let source = '';
    let detail = '';
    const cdpTry = await readViaCdp();
    if (cdpTry.ok && treeUsable(cdpTry.analysis)) {
      analysis = cdpTry.analysis;
      source = 'cdp';
      detail = cdpTry.detail;
    } else {
      let listingError = '';
      if (!targetWindow) {
        const listing = await listBrowserWindows();
        if (listing.ok === false) listingError = String(listing.error || '').slice(0, 120);
        targetWindow = pickWindow(listing.windows || []);
      if (targetWindow && setupNeeded) setupNeeded = false;
      }
      if (!targetWindow) {
        const reason = listingError ? (' — ' + listingError) : '';
        pushState({ message: 'تعذّرت قراءة الشاشة: لا توجد نافذة متصفح مفتوحة' + reason, cards: [], customerText: '', detail: '' });
        return;
      }
      const winIsBeehive = isBeehiveWindow(targetWindow);
      const winTitle = String(targetWindow.title || '').slice(0, 60);
      const winNote = winIsBeehive
        ? 'النافذة: «' + winTitle + '»'
        : 'النافذة: «' + winTitle + '» (عنوانها مفيش فيه «beehive» — لو دي مش نافذة بيهايف، فعّل تبويب بيهايف فيها أو افتح نافذة جديدة ودوس «يقرأ الصفحة»)';

      const tree = await readConversation(targetWindow.hwnd, { warmupMs: 1800 });
      analysis = tree.analysis;
      source = 'tree';
      detail = 'قراءة الصفحة: ' + (tree.raw.count || 0) + ' عنصرًا';
      detail += ' · ' + winNote;
      if (tree.raw.rendererWindows === 1) detail += '، نافذة محتوى واحدة';
      else if (tree.raw.rendererWindows) detail += '، ' + tree.raw.rendererWindows + ' نوافذ محتوى';
      detail += analysis.docFound ? '، الصفحة تحمل مستندًا' : '، لا تحمل الصفحة مستندًا';
      detail += tree.raw.narratorFlagSet ? '، أُضيف علم قارئ الشاشة ثم أُعيد' : '، علم قارئ الشاشة كان مفعّلًا';
      if (tree.raw.narratorError) detail += ' (تعذّر ضبط علم قارئ الشاشة)';

      if (!treeUsable(analysis)) {
        const shot = await captureChromeWindow(targetWindow);
        let exclude = panelRectInWindow(targetWindow);
        if (shot.ok && shot.width && targetWindow.width && Math.abs(shot.width - targetWindow.width) > 2) {
          // الصورة ممكن تكون بمقاس مختلف عن مقاس النافذة: نكبّر مستطيل البانل بنفس النسبة
          const k = shot.width / targetWindow.width;
          if (exclude) exclude = { x: Math.round(exclude.x * k), y: Math.round(exclude.y * k), width: Math.round(exclude.width * k), height: Math.round(exclude.height * k) };
        }
        const ocr = await readOcr(targetWindow.hwnd, { scale: 2, imagePath: shot.ok ? shot.path : '' });
        // الصورة فيها نص كيس حقيقي: تتمسح بعد القراية على طول
        if (shot.ok && shot.path) { try { fs.unlinkSync(shot.path); } catch (err) { /* اتمسحت */ } }
        const fromImage = analysisFromOcr(ocr, targetWindow, { excludeRect: exclude });
        detail += ' | التصوير: ' + (shot.ok ? (shot.width + '×' + shot.height + ' من نافذة «' + shot.source.slice(0, 40) + '»') : ('فشل التصوير: ' + shot.error));
        const imgLines = ocr && ocr.ok ? (ocr.lines || []).length : 0;
        const imgMsgs = Number(fromImage.messageLike) || 0;
        detail += ' | الصورة: ' + (ocr && ocr.ok
          ? (imgLines + ' سطرًا' + (imgMsgs ? '، ' + imgMsgs + ' رسالة' : '، لا توجد رسائل') + '، اللغة: ' + langLabel(ocr.lang))
          : ((ocr && ocr.error) || 'فشلت'));
        if (fromImage.ocrSkipped) detail += ' (استُثني ' + fromImage.ocrSkipped + ' أسطرًا خاصة باللوحة)';
        const fp = scriptFingerprint('ocr.ps1');
        detail += ' | الإصدار ' + appVersion() + ' · ملف القراءة: ' + (fp.name || 'غير معروف') + ' · بصمة الملف: ' + (fp.hash || 'غير معروف');
        if (treeUsable(fromImage)) {
          analysis = fromImage;
          source = 'image';
        } else {
          cards = [];
          lastCustomerText = '';
          pushState({
            message: (winIsBeehive
              ? 'تعذّرت قراءة المحادثة من الشاشة. تأكد من أن نافذة بيهايف مفتوحة وفي المقدمة.'
              : 'مفيش نافذة عنوانها فيها «beehive». بقرأ من نافذة «' + winTitle + '». فعّل تبويب بيهايف في النافذة اللي عايزها أو افتح نافذة جديدة، وبعدين دوس «يقرأ الصفحة».'),
            cards: [], customerText: '', detail
          });
          return;
        }
      }
    }
    firstRead = false;

    if (config.taughtSide !== 'left' && config.taughtSide !== 'right') config.taughtSide = 'left';
    if (false) {
      cards = [];
      pushState({
        message: 'لم تُحدَّد جهة العميل. حدّدها مرة واحدة.',
        needsSide: true,
        lastRight: analysis.lastRight || '',
        lastLeft: analysis.lastLeft || '',
        source, detail
      });
      return;
    }

    // تصنيف صريح: عميل / فريقنا / بوت / غير معروف — والبوت مش رد
    const lines = classifyLines(analysis, config.taughtSide, config.botLabels);
    analysis.lines = lines;
    const verdict = pendingReply(lines);
    const savedBotLabels = Array.isArray(config.botLabels) ? config.botLabels.filter(Boolean) : [];
    const botSeen = lines.some((l) => l.role === 'bot');
    // مفيش علامة بوت ظاهرة ومفيش تعليم محفوظ → تحذير صريح، مش سكوت
    const botWarning = !botSeen && savedBotLabels.length === 0 && lines.length >= 3;
    const truncatedTop = Boolean(lines.length && Number(lines[0].tp) <= 40);

    if (!verdict.target) {
      cards = [];
      lastCustomerText = '';
      pushState({
        message: 'لا توجد رسالة من العميل على الشاشة.',
        cards: [], customerText: '', source, detail,
        pending: false, answerTarget: null, botWarning, truncatedTop, canCopy: false
      });
      return;
    }

    const answerTarget = { text: verdict.target.text, time: verdict.target.time || '', role: 'customer' };
    if (!verdict.pending) {
      cards = [];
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
    const picked = { ok: true, text: verdict.target.text, side: config.taughtSide };
    nameChoices = nameCandidates(analysis, picked.text);
    let method = 'text';
    let aiNote = '';
    if (picked.text !== lastCustomerText) {
      lastCustomerText = picked.text;
      const built = await buildCards(picked.text);
      cards = built.cards;
      method = built.method;
      aiNote = built.note || '';
      noticeOverride = built.cards.length ? '' : (built.note || '');
      customerName = built.name || '';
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
      selected = 0;
    } else {
      method = cards.length && cards[0].method === 'ai' ? 'ai' : 'text';
    }
    pushState({
      message: cards.length ? '' : (noticeOverride || 'لا يوجد رد جاهز قريب من هذه الرسالة في المكتبة.'),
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
      nameChoices: nameChoices.map((n) => ({ text: n.text, source: n.source })),
      gender,
      genderReason,
      pending: true,
      answerTarget,
      botWarning,
      truncatedTop,
      canCopy: cards.length > 0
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

function readUpdateStatus() {
  try {
    const file = path.join(app.getPath('temp'), 'beehivereply-update-status.json');
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!data || data.state !== 'failed') return null;
    return data;
  } catch (err) {
    return null;
  }
}

function appVersion() {
  try { return app.getVersion(); } catch (err) { return '0.0.0'; }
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
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.on('update-available', (info) => {
    updateState = {
      available: true,
      version: String((info && info.version) || ''),
      pageUrl: 'https://github.com/iamahmedgamal/support-reply-assistant-releases/releases/latest',
      failures: Number(config.updateFailures || 0),
      status: 'idle',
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
  autoUpdater.on('update-downloaded', () => {
    updateState = Object.assign({}, updateState, { status: 'installing' });
    pushState({});
    setTimeout(() => { try { autoUpdater.quitAndInstall(true, true); } catch (err) { app.quit(); } }, 600);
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

async function checkUpdatesLegacy() {
  const res = await updater.checkForUpdate({ currentVersion: appVersion() });
  if (!res.ok) {
    updateState = Object.assign({}, updateState, { status: 'error', error: res.error });
  } else if (res.hasUpdate) {
    updateState = {
      available: true,
      version: res.version,
      assetUrl: res.assetUrl,
      assetSize: res.assetSize,
      notes: res.notes,
      pageUrl: 'https://github.com/iamahmedgamal/support-reply-assistant-releases/releases/tag/' + res.tag,
      failures: Number(config.updateFailures || 0),
      status: 'idle',
      error: ''
    };
  } else if (updateState.status !== 'error') {
    // «مفيش تحديث» مايمسحش رسالة فشل سابقة؛ الفشل بيفضل ظاهر لحد ما محاولة تنجح
    updateState = { available: false, version: '', status: 'idle', error: '' };
  }
  pushState({});
  return updateState;
}

async function applyUpdate() {
  if (!canAutoUpdate()) return applyUpdateLegacy();
  if (!app.isPackaged) return { ok: false, error: 'التحديث يعمل في النسخة المثبتة فقط' };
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
  return applyUpdateLegacy();
}

async function applyUpdateLegacy() {
  if (!app.isPackaged) return { ok: false, error: 'التحديث يعمل في النسخة المثبتة فقط' };
  if (!updateState.assetUrl) return { ok: false, error: 'لا يوجد تحديث متاح' };
  const zipPath = path.join(os.tmpdir(), 'beehivereply-' + updateState.version + '.zip');
  updateState = Object.assign({}, updateState, { status: 'downloading', error: '' });
  pushState({});
  try {
    await updater.download(updateState.assetUrl, zipPath);
  } catch (err) {
    updateState = Object.assign({}, updateState, { status: 'error', error: String((err && err.message) || err) });
    pushState({});
    return { ok: false, error: updateState.error };
  }
  const script = path.join(__dirname, 'ps', 'update.ps1');
  const target = path.dirname(process.execPath);
  updateState = Object.assign({}, updateState, { status: 'installing' });
  pushState({});
  try {
    const child = spawn('powershell.exe', [
      '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden',
      '-File', script,
      '-AppPid', String(process.pid),
      '-ZipPath', zipPath,
      '-TargetDir', target,
      '-ExeName', path.basename(process.execPath),
      '-StatusPath', path.join(app.getPath('temp'), 'beehivereply-update-status.json')
    ], { detached: true, stdio: 'ignore' });
    child.unref();
  } catch (err) {
    updateState = Object.assign({}, updateState, { status: 'error', error: String((err && err.message) || err) });
    pushState({});
    return { ok: false, error: updateState.error };
  }
  setTimeout(() => { app.quit(); }, 900);
  return { ok: true };
}

function currentLanguage(text) {
  const detected = detectLanguage(text);
  if (detected) return detected;
  return config.uiLanguage === 'en' ? 'en' : 'ar';
}

function candidateList(text, language) {
  const active = currentMatcher();
  if (!active) return [];
  const genderGuess = detectGender(text);
  const results = active.match(text, 8);
  const out = [];
  let englishMissing = 0;
  for (const r of results) {
    const caseItem = (store.library.cases || []).find((c) => c.id === r.id);
    if (!caseItem) continue;
    const picked = pickReply(caseItem, { gender: genderGuess });
    if (!picked) continue;
    const reply = picked.reply;
    const wantEnglish = language === 'en';
    const ready = reply.ready || {};
    // المكتبة الحية بتحط الإنجليزي في ready.en و ready.en_f، والنسخة القديمة في original
    const enBody = {
      m: String((reply.english && reply.english.m) || ready.en || (reply.original && reply.original.m) || ''),
      f: String((reply.english && reply.english.f) || ready.en_f || ready.en || (reply.original && reply.original.f) || '')
    };
    const hasEnglish = Boolean(enBody.m || enBody.f);
    if (wantEnglish && !hasEnglish) { englishMissing += 1; continue; }
    const source = wantEnglish && hasEnglish ? enBody : reply.ready;
    out.push({
      id: r.id,
      replyId: reply.id,
      title: r.title,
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
      variants: (caseItem.replies || []).map((r) => ({ id: r.id, label: r.compensationLabel || '', m: (r.ready && r.ready.m) || '', f: (r.ready && r.ready.f) || '' })),
      approximated: Boolean(picked.approximated),
      method: 'text',
      reason: ''
    });
  }
  return { list: out, englishMissing };
}

/*
  بيحاول الفهم السحابي الأول: الموديل بيختار من المرشحين بس. لو نجح، الكارت
  الأول هو اختياره، والتاني والتالت من المطابقة النصية. لو فشل أو اتأخر،
  بترجع المطابقة النصية زي ما هي.
*/
function contextFor(text, language) {
  const analysis = lastAnalysis || { lines: [] };
  const lines = analysis.lines || [];
  const name = nameChoices.length ? nameChoices[0].text : '';
  // عمود المحادثة = عمود رسالة العميل وعمود آخر رد لينا. البانل الجانبي برّه الاتنين.
  const customerLine = lines.find((l) => String(l.text || '').trim() === String(text || '').trim())
    || lines.filter((l) => l.side === 'right').pop() || null;
  const agentLine = lines.filter((l) => l.side === 'left').pop() || null;
  const columns = {
    customer: customerLine ? Number(customerLine.l) : NaN,
    agent: agentLine ? Number(agentLine.l) : NaN
  };
  const transcript = buildTranscript(analysis, {
    customerName: name, language, maxChars: 12000, columns, customerSide: config.taughtSide || 'left'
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
  const built = candidateList(text, language);
  const candidates = built.list;
  const ctx = contextFor(text, language);
  const personaEarly = personaGender(lastAnalysis || { lines: [] });
  const empty = {
    cards: [], method: 'text', note: '',
    name: nameChoices.length ? nameChoices[0].text : '',
    gender: personaEarly.gender || '',
    genderReason: personaEarly.gender ? ('من الصفحة: ' + personaEarly.evidence) : '',
    stage: ctx.scenario.stage, stageEn: ctx.scenario.stageEn,
    nextStep: ctx.scenario.nextStep, nextStepEn: ctx.scenario.nextStepEn,
    scenarioLabel: ctx.scenario.label, scenarioLabelEn: ctx.scenario.labelEn,
    turns: ctx.transcript.turns, truncated: ctx.transcript.truncated
  };
  if (!candidates.length) {
    if (language === 'en' && built.englishMissing > 0) {
      empty.noEnglish = true;
      empty.note = 'مفيش نسخة إنجليزية بين ' + built.englishMissing + ' رد قريب. راجع المكتبة.';
    }
    return empty;
  }

  const persona = personaGender(lastAnalysis || { lines: [] });
  const endpoint = process.env.BEEHIVE_AI_URL || config.aiUrl || AI_URL;
  const abort = new AbortController();
  inflightAbort = abort;
  let ai;
  try {
    ai = await suggestWithAi({
      endpoint,
      password: password(),
      conversation: ctx.transcript.text,
      meta: ctx.meta,
      scenario: { id: ctx.scenario.id, label: ctx.scenario.label, stage: ctx.scenario.stage, next_step: ctx.scenario.nextStep },
      audience,
      language,
      // الاسم مايطلعش للسيرفر: بنبعت أشكاله عشان تتشال من النص، والبرنامج بيملا خانته محليًا
      names: nameChoices.map((c) => c.text),
      candidates,
      signal: abort.signal,
      timeoutMs: 6000
    });
  } finally {
    inflightAbort = null;
  }

  const top = candidates[0];
  if (!ai.ok) {
    return {
      cards: candidates.slice(0, 3).map((c) => Object.assign({}, c, { method: 'text', reason: '' })),
      method: 'text',
      note: ai.error || '',
      name: nameChoices.length ? nameChoices[0].text : '',
      gender: persona.gender || '',
      genderReason: persona.gender ? ('من الصفحة: ' + persona.evidence) : '',
      stage: ctx.scenario.stage, stageEn: ctx.scenario.stageEn,
      nextStep: ctx.scenario.nextStep, nextStepEn: ctx.scenario.nextStepEn,
      scenarioLabel: ctx.scenario.label, scenarioLabelEn: ctx.scenario.labelEn,
      turns: ctx.transcript.turns, truncated: ctx.transcript.truncated
    };
  }

  const chosen = candidates.find((c) => c.id === ai.templateId) || top;
  const rest = candidates.filter((c) => c.id !== chosen.id).slice(0, 2);
  return {
    cards: [Object.assign({}, chosen, { method: 'ai', reason: ai.reason, percent: chosen.percent })].concat(rest),
    method: 'ai',
    note: ai.model || '',
    name: nameChoices.length ? nameChoices[0].text : '',
    gender: ai.gender || persona.gender || '',
    genderReason: ai.gender ? (ai.genderReason || 'من كلام العميل') : (persona.gender ? ('من الصفحة: ' + persona.evidence) : ''),
    // البانل عربي دايمًا: نص الموديل الإنجليزي مايتعرضش، بنرجع لجدول السيناريو
    stage: arabicOr(ai.stage, ctx.scenario.stage),
    stageEn: ctx.scenario.stageEn,
    nextStep: arabicOr(ai.nextStep, ctx.scenario.nextStep),
    nextStepEn: ctx.scenario.nextStepEn,
    scenarioLabel: ctx.scenario.label,
    scenarioLabelEn: ctx.scenario.labelEn,
    turns: ctx.transcript.turns,
    truncated: ctx.transcript.truncated
  };
}

function startPolling() {
  if (pollTimer) return;
  pollTimer = setInterval(() => { readOnce().catch(() => {}); }, POLL_MS);
  readOnce().catch(() => {});
}

function stopPolling() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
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
    read: tryRegister('CommandOrControl+Shift+R', () => { readOnce().catch(() => {}); }),
    copy: tryRegister('CommandOrControl+Shift+C', () => {
      if (panel && !panel.isDestroyed()) {
        panel.webContents.executeJavaScript('window.__copySelected && window.__copySelected()').catch(() => {});
      }
    })
  };
  return shortcutStatus;
}

async function checkBrowserNow() {
  const listing = await listBrowserWindows();
  targetWindow = pickWindow(listing.windows || []);
  setupNeeded = !targetWindow;
  if (targetWindow) { firstRead = true; startPolling(); }
  pushState({});
  return { ok: Boolean(targetWindow), title: targetWindow ? targetWindow.title : '', error: listing.ok === false ? String(listing.error || '') : '' };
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

app.whenReady().then(() => {
  configDir = dataDir();
  config = settings.load(configDir);
  audience = config.audience === 'driver' ? 'driver' : 'customer';
  makeStore();
  createPanel();
  registerShortcuts();
  if (hasPassword()) {
    store.sync().then(() => { rebuildMatcher(); startPolling(); }).catch(() => {});
  }
});

app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch (err) { /* مفيش اختصارات */ } });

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
  if (!result.ok && !probe.hasLibrary()) {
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
    if (inflightAbort) { try { inflightAbort.abort(); } catch (err) { /* النداء اتقطع */ } }
    busy = false;
  } else {
    startPolling();
  }
  pushState({});
  return stopped;
});

ipcMain.handle('diagnose', async () => {
  const lines = [];
  try {
    const c = await readViaCdp();
    if (c.ok) {
      lines.push('CDP: شغال - ' + c.detail);
    } else {
      lines.push('CDP: فشل - ' + String(c.error || ''));
      lines.push('السبب المحتمل: سياستك قافلة التصحيح البعيد (Group Policy - RemoteDebuggingAllowed).');
    }
  } catch (e) {
    lines.push('CDP: فشل - ' + String((e && e.message) || e));
  }
  try {
    const listing = await listBrowserWindows();
    if (listing.ok === false) {
      lines.push('شجرة الوصول: فشل - ' + String(listing.error || ''));
    } else {
      const w = pickWindow(listing.windows || []);
      if (!w) {
        lines.push('شجرة الوصول: فشل - مفيش نافذة متصفح مفتوحة');
      } else {
        const tree = await readConversation(w.hwnd, { warmupMs: 1800 });
        const a = tree.analysis || {};
        const ok = treeUsable(a);
        lines.push('شجرة الوصول: ' + (ok ? 'شغال' : 'فشل') + ' - ' + (tree.raw.count || 0) + ' عنصرا'
          + ' · نافذة «' + String(w.title || '').slice(0, 40) + '»'
          + ' · ' + String(a.reason || (a.signals || []).join(' / ') || ''));
      }
    }
  } catch (e) {
    lines.push('شجرة الوصول: فشل - ' + String((e && e.message) || e));
  }
  try {
    const listing = await listBrowserWindows();
    const w = pickWindow(listing.windows || []);
    if (!w) {
      lines.push('صورة + OCR: فشل - مفيش نافذة متصفح');
    } else {
      const ocr = await readOcr(w.hwnd, { scale: 2 });
      if (ocr && ocr.ok) lines.push('صورة + OCR: شغال - ' + ((ocr.lines || []).length) + ' سطرا · اللغة ' + String(ocr.lang || ''));
      else lines.push('صورة + OCR: فشل - ' + String((ocr && ocr.error) || ''));
    }
  } catch (e) {
    lines.push('صورة + OCR: فشل - ' + String((e && e.message) || e));
  }
  lines.push('كروم: ' + (cdpInfo.version || 'مش معروف') + ' · البورت ' + (Number(config.cdpPort) || 9333) + ' · الإصدار ' + appVersion());
  return { lines };
});

ipcMain.handle('read-now', async () => {
  await readOnce();
  return lastState;
});

ipcMain.handle('set-name', async (event, value) => {
  customerName = String(value || '').slice(0, 60);
  pushState({});
  return customerName;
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
  clipboard.writeText(String(text || ''));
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

ipcMain.handle('rephrase', async (event, index) => {
  const i = Number.isInteger(Number(index)) ? Number(index) : selected;
  const card = cards[i];
  if (!card) return { ok: false, error: 'لا يوجد رد لإعادة صياغته' };
  const language = currentLanguage(lastCustomerText || '');
  const ctx = contextFor(lastCustomerText || '', language);
  const used = saidBodies.get(card.id) || [];
  const avoid = [card.rawM, card.rawF].filter(Boolean).concat(used);
  if (ctx.transcript.agentText) avoid.push(ctx.transcript.agentText);
  const endpoint = process.env.BEEHIVE_AI_URL || config.aiUrl || AI_URL;
  const res = await rephraseReply({
    endpoint,
    password: password(),
    conversation: ctx.transcript.text,
    reply: String(card.rawM || card.rawF || ''),
    avoid,
    // نفس قاعدة النداء الأول: الاسم مايطلعش، بنبعت أشكاله عشان تتشال
    names: nameChoices.map((c) => c.text),
    language,
    audience,
    timeoutMs: 8000
  });
  if (!res.ok) return { ok: false, error: res.error };
  const filled = applyFields(res.text, {}, customerName);
  const body = String((filled && filled.body) || res.text || '').trim();
  if (!body) return { ok: false, error: 'لم تُرجع إعادة الصياغة أي نص' };
  const next = saidBodies.get(card.id) || [];
  next.push(body);
  saidBodies.set(card.id, next);
  cards[i] = Object.assign({}, card, { rawM: body, rawF: body, rephrased: true, method: card.method, percent: card.percent });
  pushState({});
  return { ok: true, index: i };
});

ipcMain.handle('select', async (event, index) => {
  const i = Number(index);
  if (Number.isInteger(i) && i >= 0 && i < cards.length) {
    selected = i;
    pushState({});
  }
  return selected;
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
  if (panel) panel.setAlwaysOnTop(Boolean(pinned), 'screen-saver');
  return config.pinned;
});

ipcMain.handle('quit', async () => { app.quit(); return true; });
