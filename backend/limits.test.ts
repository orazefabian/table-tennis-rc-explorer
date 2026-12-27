import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import app from '../api/index.js';
import { isAllowedOrigin, isId, mapLimit } from './limits.js';

let server: Server;
let base = '';
before(async () => {
  server = app.listen(0);
  await new Promise(r => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => { server.close(); });

test('IDs must be plain numbers', () => {
  for (const ok of ['1', '156683']) assert.ok(isId(ok));
  for (const bad of ['', 'abc', '1&PlayerSport=Any', '1 2', '-1', '1234567890', undefined, ['1']]) assert.ok(!isId(bad));
});

// These would need Ratings Central if they got past validation.
for (const path of [
  '/api/player/abc',
  '/api/player/1%26PlayerSport%3DAny/history',
  '/api/player/1x/matches',
  '/api/player/1x/graph',
  '/api/event/12?playerID=1%26x%3D1',
  '/api/events/names?ids=1,abc',
  `/api/events/names?ids=${Array.from({ length: 41 }, (_, i) => i + 1).join(',')}`,
  `/api/search?name=${'a'.repeat(101)}`,
]) {
  test(`400 for ${path.slice(0, 50)}`, async () => {
    const res = await fetch(base + path);
    assert.equal(res.status, 400);
    assert.equal(res.headers.get('cache-control'), 'no-store');
  });
}

test('only known websites may read responses', async () => {
  assert.ok(isAllowedOrigin('https://rc-explorer.fabseit.net'));
  assert.ok(isAllowedOrigin('http://localhost:5173'));
  assert.ok(!isAllowedOrigin('https://example.com'));
  assert.ok(!isAllowedOrigin('http://localhost.example.com'));
  assert.ok(isAllowedOrigin('https://a.example', 'https://a.example, https://b.example'));
  const get = (origin: string) => fetch(`${base}/api/search?name=`, { headers: { origin } });
  assert.equal((await get('https://example.com')).headers.get('access-control-allow-origin'), null);
  assert.equal((await get('http://localhost:5173')).headers.get('access-control-allow-origin'), 'http://localhost:5173');
});

test('mapLimit keeps order and never exceeds the limit', async () => {
  let running = 0;
  let max = 0;
  const out = await mapLimit([5, 1, 4, 2, 3, 6], 2, async (n) => {
    max = Math.max(max, ++running);
    await new Promise(r => setTimeout(r, n));
    running--;
    return n * 10;
  });
  assert.deepEqual(out, [50, 10, 40, 20, 30, 60]);
  assert.equal(max, 2);
});
