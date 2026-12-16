'use strict';

/*
  الإعدادات المحلية: كلمة السر (مشفّرة بـ safeStorage/DPAPI)، جهة العميل،
  مكان البانل، والتثبيت. مفيش أي حاجة بتطلع من الجهاز.
*/

const fs = require('fs');
const path = require('path');

const FILE = 'config.json';

function configPath(dir) {
  return path.join(dir, FILE);
}

function load(dir) {
  try {
    const raw = fs.readFileSync(configPath(dir), 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (err) {
    return {};
  }
}

function save(dir, config) {
  fs.mkdirSync(dir, { recursive: true });
  const tmp = configPath(dir) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(config, null, 2), 'utf8');
  fs.renameSync(tmp, configPath(dir));
}

function setPassword(dir, config, plain, safeStorage) {
  if (safeStorage && safeStorage.isEncryptionAvailable()) {
    config.passwordEnc = safeStorage.encryptString(plain).toString('base64');
    config.passwordPlain = null;
  } else {
    config.passwordPlain = Buffer.from(plain, 'utf8').toString('base64');
    config.passwordEnc = null;
  }
  save(dir, config);
}

function getPassword(config, safeStorage) {
  if (!config) return '';
  try {
    if (config.passwordEnc && safeStorage && safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(Buffer.from(config.passwordEnc, 'base64'));
    }
  } catch (err) {
    return '';
  }
  if (config.passwordPlain) {
    try { return Buffer.from(config.passwordPlain, 'base64').toString('utf8'); } catch (err) { return ''; }
  }
  return '';
}

module.exports = { load, save, setPassword, getPassword };
