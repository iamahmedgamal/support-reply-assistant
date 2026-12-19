'use strict';

/*
  فحص المحرك من برّه عملية التطبيق.
  بيتشغّل بـ ELECTRON_RUN_AS_NODE=1 على نفس node اللي جوه Electron،
  وبيكتب سطر لكل مرحلة مع fsync بعد كل سطر — عشان لو الأب قتله،
  الملف يقول آخر مرحلة وصلها. أي تعليق بيبقى له مكان بالاسم.
*/
const fs = require('fs');
const path = require('path');
const os = require('os');

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const logFile = arg('log', path.join(os.tmpdir(), 'beehivereply-selftest.log'));
const resultFile = arg('result', path.join(os.tmpdir(), 'beehivereply-selftest.txt'));
const modules = arg('modules', path.join(__dirname, '..', 'node_modules'));
const tess = arg('tess', path.join(__dirname, '..', 'tessdata'));
const image = arg('image', '');

let fd = null;
try {
  fs.mkdirSync(path.dirname(logFile), { recursive: true });
  fd = fs.openSync(logFile, 'a');
} catch (err) { fd = null; }

function line(message) {
  const text = new Date().toISOString() + '  ' + message + '\n';
  if (fd !== null) {
    try { fs.writeSync(fd, text); fs.fsyncSync(fd); } catch (err) { /* اللوج مش أهم من النتيجة */ }
  }
  try { process.stdout.write(text); } catch (err) { /* مفيش stdout في تطبيق واجهة */ }
}

function done(status, detail) {
  const text = 'SELFTEST ' + status + ' ' + detail + '\n';
  try { fs.writeFileSync(resultFile, text, 'utf8'); } catch (err) { /* الأب هيقرا اللوج */ }
  line('result ' + text.trim());
  process.exit(status === 'OK' ? 0 : 1);
}

(async () => {
  line('stage=start node=' + process.version + ' electron-as-node=' + (process.env.ELECTRON_RUN_AS_NODE || '') + ' exec=' + process.execPath);
  try {
    line('stage=paths modules=' + modules + ' tess=' + tess);
    const workerPath = path.join(modules, 'tesseract.js', 'src', 'worker-script', 'node', 'index.js');
    const corePath = path.join(modules, 'tesseract.js-core');
    for (const p of [workerPath, corePath, path.join(tess, 'ara.traineddata.gz'), path.join(tess, 'eng.traineddata.gz')]) {
      let exists = false, size = 0;
      try { size = fs.statSync(p).size; exists = true; } catch (err) { exists = false; }
      line('check ' + (exists ? 'ok' : 'MISSING') + ' ' + p + (exists ? ' ' + size + 'b' : ''));
    }
    line('stage=require-tesseract');
    const tesseract = require(path.join(modules, 'tesseract.js'));
    line('stage=require-done version=' + require(path.join(modules, 'tesseract.js', 'package.json')).version);
    line('stage=createWorker');
    const worker = await tesseract.createWorker(['ara', 'eng'], 1, {
      langPath: tess,
      workerPath,
      corePath,
      cacheMethod: 'none',
      gzip: true
    });
    line('stage=worker-ready');
    if (!image || !fs.existsSync(image)) { done('FAIL', 'no image file: ' + image); return; }
    line('stage=recognize image=' + image + ' bytes=' + fs.statSync(image).size);
    const { data } = await worker.recognize(image, {}, { text: true });
    const text = String((data && data.text) || '');
    line('stage=recognized chars=' + text.length + ' conf=' + Math.round(Number(data && data.confidence) || 0));
    line('stage=terminate');
    await worker.terminate();
    const arabic = /[\u0600-\u06FF]/.test(text);
    const latin = /[A-Za-z]{3,}/.test(text);
    done(arabic && latin ? 'OK' : 'FAIL', 'arabic=' + arabic + ' latin=' + latin + ' chars=' + text.length);
  } catch (err) {
    line('stage=error ' + String((err && err.stack) || err).split('\n').slice(0, 5).join(' | '));
    done('FAIL', 'error: ' + String((err && err.message) || err));
  }
})();
