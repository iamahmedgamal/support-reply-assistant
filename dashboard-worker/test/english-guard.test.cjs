'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');

test('the English guard catches each defect and passes clean replies',async()=>{
  const {englishViolations}=await import('../scripts/check-english.mjs');
  const bad=[
    {id:'a',ready:{en:'Dear {{اسم العميل}},\nThis is أحمد from the Bolt team.'}},
    {id:'b',ready:{en:'Dear {{اسم العميل}},\nThis is Ahmed.\nbody starts lowercase.'}},
    {id:'c',ready:{en:'Dear {{اسم العميل}},\nThis is Ahmed.\nWe are glad to help.'}},
    {id:'d',ready:{en:'Dear {{اسم العميل}},\nBody.\n\nDear {{اسم العميل}},\nMore.'}},
  ];
  const kinds=englishViolations(bad).map(v=>v.kind).sort();
  assert.deepEqual(kinds,['arabic','double-greeting','lowercase','mixed-voice']);
  const good=[{id:'ok',ready:{en:'Dear {{اسم العميل}},\nThis is Ahmed from the Bolt team.\nThank you for contacting me.\n\nI am glad to help. Your trip was reviewed.\n\nBest regards,\nBolt Support Team'}}];
  assert.deepEqual(englishViolations(good),[]);
});
