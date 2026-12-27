import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { getPlayerInfo, getEventNames } from './api.js';

let calls = [];
let respond;
beforeEach((t) => {
  calls = [];
  respond = (url) => ({ ok: true, json: async () => ({ url }) });
  globalThis.fetch = async (url) => { calls.push(url); return respond(url); };
});

test('a second request within five minutes is served from memory', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 });
  await getPlayerInfo('1');
  await getPlayerInfo('1');
  assert.equal(calls.length, 1);
  t.mock.timers.setTime(1000 + 5 * 60 * 1000 + 1);
  await getPlayerInfo('1');
  assert.equal(calls.length, 2);
});

test('parallel requests are shared', async () => {
  await Promise.all([getPlayerInfo('2'), getPlayerInfo('2')]);
  assert.equal(calls.length, 1);
});

test('errors are not kept', async () => {
  respond = () => ({ ok: false, status: 502 });
  await assert.rejects(getPlayerInfo('3'), { code: 'upstream' });
  respond = () => ({ ok: true, json: async () => ({ id: '3' }) });
  assert.deepEqual(await getPlayerInfo('3'), { id: '3' });
});

test('the number of kept responses is limited', async () => {
  for (let i = 100; i < 170; i++) await getPlayerInfo(String(i));
  calls = [];
  await getPlayerInfo('169');
  assert.equal(calls.length, 0);
  await getPlayerInfo('100');
  assert.equal(calls.length, 1);
});

test('event names are requested in parts the API accepts', async () => {
  respond = (url) => ({ ok: true, json: async () => Object.fromEntries(url.split('ids=')[1].split(',').map(i => [i, `E${i}`])) });
  const names = await getEventNames(Array.from({ length: 95 }, (_, i) => String(i + 1)));
  assert.equal(calls.length, 3);
  assert.equal(Object.keys(names).length, 95);
});
