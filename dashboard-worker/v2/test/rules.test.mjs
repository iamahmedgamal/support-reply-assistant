// node dashboard-worker/v2/test/rules.test.mjs
import assert from 'node:assert/strict';
import * as R from '../ui/rules.js';
const c = { id: 'x', hub: 'hub-safety', title: 't', replies: [] };
const good = { kind: 'captain', ready: {
  m: 'حياك الله شريكنا {{اسم العميل}}،\nمعك أحمد من فريق بولت للسلامة.\nشكرًا لتواصلك معنا.\nنص.\nتشرفنا بخدمتك،\nفريق بولت للسلامة',
  f: 'حياك الله شريكتنا {{اسم العميل}}،\nمعك أحمد من فريق بولت للسلامة.\nشكرًا لتواصلك معنا.\nنص.\nتشرفنا بخدمتكِ،\nفريق بولت للسلامة',
  en: 'Dear {{اسم العميل}},\nThis is Ahmed from the Bolt Safety team.\nThank you for contacting us.\n\nText.\n\nBest regards,\nBolt Safety Team' } };
good.ready.en_f = good.ready.en;
assert.deepEqual(R.lintReply(c, good), []);
const bad = JSON.parse(JSON.stringify(good)); bad.ready.en = bad.ready.en.replace('Text.', 'I will help you.').replace('Best', 'Kind');
assert.ok(R.lintReply(c, bad).some(x => /Team voice/.test(x.msg)));
assert.ok(R.lintReply(c, bad).some(x => /Kind regards/.test(x.msg)));
const out = { ...good, direction: 'outbound' };
assert.ok(R.lintReply(c, out).some(x => /شيل/.test(x.msg)));
assert.equal(R.arFix('الدفع نقدا ام لا'), 'الدفع نقدًا أم لا');
assert.equal(R.arFix('يمكنني مساعدتك'), 'يمكننا مساعدتك');
assert.equal(R.teamEn('I am sorry, my team'), 'We are sorry, our team');
assert.equal(R.arFrame(R.arBody(good.ready.m), { captain: true, female: false, safety: true, inbound: true }), good.ready.m);
const counts = R.countComplaints('Different car\nسيارة مختلفة\nDifferent driver');
assert.equal(counts.vehicle, 2); assert.equal(counts.driver, 1);
const veh = R.COMPLAINTS.find(x => x.id === 'vehicle');
assert.equal(R.stepFor(veh, 1).case, 's6-02'); assert.equal(R.stepFor(veh, 2).case, 's6-03');
const drv = R.COMPLAINTS.find(x => x.id === 'driver');
assert.equal(R.stepFor(drv, 2).case, 's6-05'); assert.equal(R.stepFor(drv, 3).case, 's6-06');
assert.ok(R.score(R.indexCase({ title: 'اختلاف المركبة', replies: [] }), 'عربية مختلفة') > 0);
console.log('rules ok');
assert.equal(R.arFix('للاسف الرحله مره اخرى فوراً'), 'للأسف الرحلة مرة أخرى فورًا');
console.log('spell ok');
