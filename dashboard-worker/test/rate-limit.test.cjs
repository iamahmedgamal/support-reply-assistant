'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

async function limiter() {
  const mod = await import('../src/worker.js');
  const store = new Map();
  const state = { storage: { get: async (k) => store.get(k), put: async (k, v) => { store.set(k, v); } } };
  const lim = new mod.RateLimiter(state);
  const call = async (op, extra = {}) => {
    const res = await lim.fetch(new Request('https://rate/', {
      method: 'POST',
      body: JSON.stringify({ op, key: '1.2.3.4', limit: 5, windowMs: 600000, ...extra }),
    }));
    return res.json();
  };
  return { call };
}

test('five failed attempts are allowed, the sixth is blocked', async () => {
  const { call } = await limiter();
  for (let i = 0; i < 5; i++) assert.equal((await call('fail')).allowed, true, 'attempt ' + (i + 1));
  assert.equal((await call('check')).allowed, false);
});

test('a different IP keeps its own counter', async () => {
  const { call } = await limiter();
  for (let i = 0; i < 5; i++) await call('fail');
  assert.equal((await call('check', { key: '5.6.7.8' })).allowed, true);
});

test('the window resets the counter', async () => {
  const { call } = await limiter();
  for (let i = 0; i < 5; i++) await call('fail', { windowMs: 1 });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal((await call('check', { windowMs: 1 })).allowed, true);
});
