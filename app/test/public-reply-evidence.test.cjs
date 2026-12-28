'use strict';

// All messages and names below are synthetic. Exercise the actual OCR→classifier→pending pipeline;
// no case content, screenshots, templates, credentials, or remote APIs are needed.
const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeBlocks } = require('../src/screen-ocr');
const { classifyLines, pendingReply } = require('../src/reader');

const identity = { customerName: 'Sample Rider', agentName: 'Support Example' };
const make = (rows, side = 'left') => {
  const lines = rows.map(([text, x, y, width]) => ({
    text, bbox: { x0: x, y0: y, x1: x + width, y1: y + 15 }, confidence: 95
  }));
  const analysis = analyzeBlocks([{ paragraphs: [{ lines }] }], { width: 1000, height: 600 });
  return classifyLines(analysis, side, [], identity);
};
const left = (text, y, width = 230) => [text, 40, y, width];
const right = (text, y, width = 230) => [text, 650, y, width];

test('a customer who starts with the Bolt brand is not silently removed as a bot', () => {
  for (const complaint of [
    'بولت خصمت مني مبلغ غلط',
    'Bolt charged me twice',
    'نظام التطبيق لا يعمل',
    'Assistant was not helpful',
  ]) {
    const out = make([left(complaint, 120)]);
    assert.equal(out.length, 1);
    assert.equal(out[0].role, 'customer', complaint);
    assert.equal(pendingReply(out).pending, true, complaint);
    assert.equal(pendingReply(out).target.text, complaint, complaint);
  }
});

test('customer mentioning team or agent name is still a customer turn', () => {
  for (const complaint of [
    'أنا تواصلت مع فريق بولت ومحتاج مساعدة',
    'Support Example did not answer my question',
    'فريق السلامة لم يرد حتى الآن',
  ]) {
    const out = make([left(complaint, 120)]);
    assert.equal(out[0].role, 'customer');
    assert.equal(pendingReply(out).pending, true);
  }
});

test('unmarked team-side text cannot close a customer turn even with a staff name or signature', () => {
  const out = make([
    left('I need assistance', 120),
    right('Support Example is assigned to the case', 180),
  ]);
  assert.deepEqual(out.map(x => x.role), ['customer', 'uncertain-team']);
  const reply = pendingReply(out);
  assert.equal(reply.pending, true);
  assert.equal(reply.uncertain, true);
  assert.equal(reply.reason, 'unverified-team');
});

test('confirmed public reply greeting the customer counts as a reply, not a new customer issue', () => {
  const out = make([
    left('I need assistance', 120),
    right('Hello Sample Rider, we received your request.', 180, 280),
    right('Agent · Today, 09:30 · Public reply', 208, 260),
  ]);
  assert.deepEqual(out.map(x => x.role), ['customer', 'team']);
  assert.equal(out[1].confirmedPublic, true);
  const v = pendingReply(out);
  assert.equal(v.pending, false);
  assert.equal(v.reason, 'answered');
});

test('a later mention of employee or team reopens a correctly answered case', () => {
  const out = make([
    left('I need assistance', 120),
    right('Hello Sample Rider, we received your request.', 180, 280),
    right('Agent · Today, 09:30 · Public reply', 208, 260),
    left('Support Example, I still need help.', 260),
  ]);
  assert.deepEqual(out.map(x => x.role), ['customer', 'team', 'customer']);
  const v = pendingReply(out);
  assert.equal(v.pending, true);
  assert.match(v.target.text, /still need help/);
});

test('an explicit bot label and private note still cannot count as customer or team reply', () => {
  const out = make([
    left('I need assistance', 120),
    right('Bot: This is an automated notice', 180),
    right('Internal triage only', 250),
    right('Agent · Today, 09:31 · Internal Note', 278, 260),
  ]);
  assert.deepEqual(out.map(x => x.role), ['customer', 'bot', 'internal']);
  assert.equal(pendingReply(out).pending, true);
});

test('reversed taught side still requires public evidence', () => {
  const out = make([
    right('Bolt charged me twice', 120),
    left('Hello Sample Rider, we received your request.', 180, 280),
    left('Agent · Today, 09:30 · Public reply', 208, 260),
  ], 'right');
  assert.deepEqual(out.map(x => x.role), ['customer', 'team']);
  assert.equal(pendingReply(out).pending, false);
});

test('a generic bot-prefixed word is not treated as a sender label', () => {
  const out = make([left('Botanical shop was the destination', 120)]);
  assert.equal(out[0].role, 'customer');
  assert.equal(out[0].text, 'Botanical shop was the destination');
});
