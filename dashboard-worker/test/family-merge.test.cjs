'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');

function line(startText){
  const i=src.indexOf(startText);
  if(i<0) throw new Error('missing '+startText);
  const j=src.indexOf('\n',i);
  return src.slice(i, j<0?src.length:j);
}
function slice(name){
  const start=src.indexOf('function '+name+'(');
  if(start<0) throw new Error('missing '+name);
  const end=src.indexOf('\n}',start)+2;
  return src.slice(start,end);
}
const curated=line('const curatedFamilies = [');
const combines=src.slice(src.indexOf('const combineFamilies='), src.indexOf('const relatedCases = ['));
const related=src.slice(src.indexOf('const relatedCases = ['), src.indexOf('// Families are explicit'));
const ctx={};
vm.createContext(ctx);
vm.runInContext(curated+'\n'+combines+'\n'+related+'\n'+slice('familyKey')+'\nthis.key=familyKey;',ctx);
const key=ctx.key;

test('the same situation on both sides is one family',()=>{
  for(const [a,b] of [['p637','p354'],['p416','p521'],['p33','p78'],['p37-2','p72'],['p197','p449']]){
    assert.equal(key({id:a}),key({id:b}),`${a} and ${b} should share a family`);
  }
});

test('the merged families keep every member they had before',()=>{
  assert.equal(key({id:'p293'}),key({id:'p78'}),'p293 stays with the phone-number case');
  assert.equal(key({id:'p189'}),key({id:'p33'}),'the captain phone-number cases stay together');
  assert.equal(key({id:'p297'}),key({id:'p72'}),'p297 stays with account deletion');
  assert.equal(key({id:'p746'}),key({id:'p37-2'}),'the captain deletion cases stay together');
  assert.equal(key({id:'p692'}),key({id:'p197'}),'p692 stays with the email case');
});

test('unrelated cases are not folded together',()=>{
  assert.notEqual(key({id:'p55'}),key({id:'p614'}));
  assert.notEqual(key({id:'p79'}),key({id:'s11-16'}));
  assert.equal(key({id:'p999-none'}),'p999-none');
});
