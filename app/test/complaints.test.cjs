'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const C = require('../src/complaints');

test('complaint counter counts each type and picks the step from the sources', () => {
  const n = C.countComplaints('Different car\nسيارة مختلفة عن التطبيق\nDifferent driver\nlovely trip');
  assert.equal(n.vehicle, 2);
  assert.equal(n.driver, 1);
  const veh = C.COMPLAINTS.find(c => c.id === 'vehicle');
  assert.equal(C.stepFor(veh, 1).case, 's6-02');
  assert.equal(C.stepFor(veh, 2).case, 's6-03');
  assert.equal(C.stepFor(veh, 0), null);
  const drv = C.COMPLAINTS.find(c => c.id === 'driver');
  assert.equal(C.stepFor(drv, 2).case, 's6-05');
  assert.equal(C.stepFor(drv, 3).case, 's6-06');
});

test('desktop and dashboard use the same complaint rules', () => {
  const rules = fs.readFileSync(path.join(__dirname, '../../dashboard-worker/v2/ui/rules.js'), 'utf8');
  const mine = fs.readFileSync(path.join(__dirname, '../src/complaints.js'), 'utf8');
  const block = s => s.slice(s.indexOf('COMPLAINTS=['), s.indexOf('];', s.indexOf('COMPLAINTS=[')) + 2);
  assert.equal(block(mine), block(rules));
});

test('summon shortcut and counter are wired', () => {
  const main = fs.readFileSync(path.join(__dirname, '../src/main.js'), 'utf8');
  const preload = fs.readFileSync(path.join(__dirname, '../src/preload.js'), 'utf8');
  assert.match(main, /CommandOrControl\+Alt\+Space/);
  for (const ch of ['count-complaints', 'ratings-windows', 'read-ratings']) {
    assert.match(main, new RegExp("ipcMain\\.handle\\('" + ch + "'"));
    assert.match(preload, new RegExp("'" + ch + "'"));
  }
});
