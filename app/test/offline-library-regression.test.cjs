'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeLibrary, casesForAudience } = require('../src/library');
const { browse } = require('../src/manual');

const reply = (id, en, review = false, enReview = false) => ({
  id, kind: 'rider', review, ready: { m: 'Sample', f: 'Sample', en, en_review: enReview }
});

test('offline normalization preserves family ordering, provenance and token', () => {
  const input = { format: 'bolt-support-library', schema: 1, name_token: '{{example}}', cases: [
    { id: 'a', title: 'Item', family_id: 'group', family_rank: 4, replies: [
      { ...reply('a1', null), workflow_rank: 20 },
      { ...reply('a2', 'English'), workflow_rank: 10, prov: 'draft' }
    ] },
    { id: 'b', title: 'Item follow-up', family_id: 'group', family_rank: 4, replies: [
      { ...reply('b1', 'English'), workflow_rank: 1, compensation: { example: { m: 'Example', f: 'Example' } } }
    ] }
  ] };
  const online = normalizeLibrary(input);
  const offline = normalizeLibrary(JSON.parse(JSON.stringify(online)));
  assert.equal(offline.nameToken, '{{example}}');
  assert.equal(offline.cases[0].familyRank, 4);
  assert.equal(offline.cases[0].replies[1].prov, 'draft');
  assert.equal(offline.cases[1].replies[0].hasCompensation, true);
  assert.deepEqual(casesForAudience(offline.cases, 'customer', { groupFamilies: true })[0].replies.map(r => r.id),
    ['b1', 'a2', 'a1', 'b1-comp-1']);
});

test('missing English counts only cases without an eligible reviewed translation', () => {
  const library = normalizeLibrary({ cases: [
    { id: 'a', title: 'A', replies: [reply('a1', null), reply('a2', 'English')] },
    { id: 'b', title: 'B', replies: [reply('b1', null), reply('b2', 'Unreviewed', false, true)] },
    { id: 'c', title: 'C', replies: [reply('c1', 'Restricted', true)] }
  ] });
  const result = browse(library, { language: 'en' });
  assert.equal(result.englishMissing, 1);
  assert.deepEqual(result.cards.map(c => c.replyId), ['a2']);
});
