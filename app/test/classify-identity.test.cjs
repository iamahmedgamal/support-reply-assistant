'use strict';
/*
  التصنيف مش بالمكان بس: اسم العميل من رأس الحالة واسم الموظف/صيغة الفريق
  بيصحّحوا الجهة، ولو الاتنين ظهروا في نفس السطر → «مش متأكد».
*/
const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyLines } = require('../src/reader');

const analysis = (lines) => ({ lines, screenOnly: false });

test('a team phrase on the customer side is not a customer message', () => {
  const out = classifyLines(analysis([{ text: 'معك أحمد من فريق بولت.', side: 'left', tp: 10 }]), 'left', [], { customerName: 'محمد', agentName: 'أحمد' });
  assert.equal(out[0].role, 'team');
});

test('the customer name on the team side marks it as the customer', () => {
  const out = classifyLines(analysis([{ text: 'محمد، وصلنا طلبك.', side: 'right', tp: 20 }]), 'left', [], { customerName: 'محمد العتيبي', agentName: 'أحمد' });
  assert.equal(out[0].role, 'customer');
});

test('both signals in one line stay uncertain instead of guessing', () => {
  const out = classifyLines(analysis([{ text: 'محمد، معك أحمد من فريق بولت.', side: 'left', tp: 30 }]), 'left', [], { customerName: 'محمد', agentName: 'أحمد' });
  assert.equal(out[0].role, 'uncertain-team');
});

test('without identity the side decides, as before', () => {
  const out = classifyLines(analysis([{ text: 'الطلب متأخر ساعة', side: 'left', tp: 40 }]), 'left', [], {});
  assert.equal(out[0].role, 'customer');
});
