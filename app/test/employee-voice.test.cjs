'use strict';
/*
  الرد بيتكلم بصوت الموظف مش الشركة: «تواصلك معنا» → «تواصلك معي».
  والسطور اللي فيها ترقيم لوحده مش بتوصل للنص المنسوخ.
*/
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../src/renderer/app.js'), 'utf8');

function load(startMarker, endMarker, name) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, 'markers not found: ' + startMarker);
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(source.slice(start, end) + `\nthis.${name} = ${name};`, ctx);
  return ctx;
}

test('the reply speaks as the employee', () => {
  const ctx = load('function employeeVoice(text) {', 'function reword(raw) {', 'employeeVoice');
  const out = ctx.employeeVoice('حياك الله عزيزي محمد، شكرًا لتواصلك معنا.\nمعك أحمد من فريق بولت.');
  assert.match(out, /شكرًا لتواصلك معي\./);
  assert.doesNotMatch(out, /تواصلك معنا/);
  assert.match(out, /معك أحمد من فريق بولت/);
});

test('blank punctuation-only lines are dropped, real blank lines kept', () => {
  const ctx = load('function tidyReply(text) {', 'function renderCards() {', 'tidyReply');
  const out = ctx.tidyReply('حياك الله عزيزي محمد،\n،\nشكرًا لتواصلك معي.\n\n\nتشرفنا بخدمتك، فريق بولت');
  assert.doesNotMatch(out, /\n،/);
  assert.doesNotMatch(out, /\n{3,}/);
  assert.match(out, /شكرًا لتواصلك معي\.\n\nتشرفنا بخدمتك/);
});
