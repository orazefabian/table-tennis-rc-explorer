import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRIES, countryName, filterByName, rankingHash, readFilters } from './rankings.js';

test('filters survive the way through the URL', () => {
  for (const f of [{ country: 'AUT', gender: '', months: '12' }, { country: 'GER', gender: 'F', months: '24' }]) {
    assert.deepEqual(readFilters(rankingHash(f).split('?')[1]), f);
  }
  assert.deepEqual(readFilters('country=x&gender=Z&months=99'), { country: 'AUT', gender: '', months: '12' });
});

test('country names follow the language', () => {
  assert.equal(countryName('AUT', 'de'), 'Österreich');
  assert.equal(countryName('AUT', 'en'), 'Austria');
  assert.equal(countryName('SWE', 'de'), 'SWE');
  for (const c of COUNTRIES) assert.notEqual(countryName(c.code, 'en'), c.code);
});

test('filtering by name keeps the ranks', () => {
  const players = [{ rank: 1, name: 'Berg, Max' }, { rank: 2, name: 'Köchler, Anna' }];
  assert.deepEqual(filterByName(players, 'anna koch').map(p => p.rank), [2]);
  assert.equal(filterByName(players, ' ').length, 2);
});
