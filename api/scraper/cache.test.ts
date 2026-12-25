import test from 'node:test';
import assert from 'node:assert/strict';
import { CACHE_MAX_ENTRIES, clearCache, getCached, setCache } from './cache.js';

test('the in-memory cache drops the least recently used page first', async () => {
  await clearCache();
  for (let i = 0; i < CACHE_MAX_ENTRIES; i++) await setCache(`k${i}`, `v${i}`);
  assert.equal(await getCached('k0'), 'v0'); // now the most recently used
  await setCache('new', 'v');
  assert.equal(await getCached('k0'), 'v0');
  assert.equal(await getCached('k1'), null);
  assert.equal(await getCached('new'), 'v');
});
