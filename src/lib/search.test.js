import test from 'node:test';
import assert from 'node:assert/strict';
import { findPlayers, isActive, isPlayerId } from './search.js';

test('only digits are an ID', () => {
  assert.ok(isPlayerId(' 156683 '));
  for (const q of ['Muster', '12a', '1 2', '', '1234567890']) assert.ok(!isPlayerId(q));
});

test('an ID is looked up directly, an unknown one gives no results', async () => {
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(url);
    return url.endsWith('/900001')
      ? { ok: true, json: async () => ({ id: '900001', name: 'Muster, Max', rating: '700±40', country: 'Austria (AUT)' }) }
      : { ok: false, status: url.endsWith('/5') ? 502 : 404 };
  };
  assert.deepEqual(await findPlayers('900001'),
    [{ id: '900001', name: 'Muster, Max', rating: '700±40', country: 'Austria (AUT)', lastPlayed: '' }]);
  assert.deepEqual(await findPlayers('42'), []);
  await assert.rejects(findPlayers('5'), { code: 'upstream' });
  assert.deepEqual(calls, ['/api/player/900001', '/api/player/42', '/api/player/5']);
});

test('active means a match within 24 months', () => {
  const now = new Date(2026, 11, 25);
  assert.ok(isActive(new Date(2024, 11, 25), now));
  assert.ok(!isActive(new Date(2024, 11, 24), now));
  assert.ok(!isActive(null, now));
});
