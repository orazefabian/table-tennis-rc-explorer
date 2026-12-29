import test from 'node:test';
import assert from 'node:assert/strict';
import { listPlayers } from './eventPlayers.js';

const p = (name, final, change) => ({ name, final, change });
const players = [p('Auer, Lena', '700±40', '−12'), p('Köchler, Anna', '900±40', '+5'), p('Berg, Max', '900±50', '+30'), p('Zach, Eva', '500±40', '')];
const names = (o) => listPlayers(players, o).map(x => x.name.split(',')[0]);

test('sorting, with ties by name', () => {
  assert.deepEqual(names({ sort: 'rating' }), ['Berg', 'Köchler', 'Auer', 'Zach']);
  assert.deepEqual(names({ sort: 'gain' }), ['Berg', 'Köchler', 'Zach', 'Auer']);
  assert.deepEqual(names({ sort: 'loss' }), ['Auer', 'Zach', 'Köchler', 'Berg']);
  assert.deepEqual(names({ sort: 'name' }), ['Auer', 'Berg', 'Köchler', 'Zach']);
});

test('filtering by parts of the name, in any order and without accents', () => {
  assert.deepEqual(names({ filter: 'anna koch' }), ['Köchler']);
  assert.deepEqual(names({ filter: 'Koechler' }), ['Köchler']);
  const special = [p('Strauß, Eva', '1', ''), p('Łukasik, Jan', '1', ''), p('Sørensen, Bo', '1', '')];
  const found = (filter) => listPlayers(special, { filter }).map(x => x.name.split(',')[0]);
  assert.deepEqual(found('Strauss'), ['Strauß']);
  assert.deepEqual(found('Lukasik'), ['Łukasik']);
  assert.deepEqual(found('Sorensen'), ['Sørensen']);
  assert.deepEqual(names({ filter: 'qq' }), []);
  assert.equal(names({ filter: '  ' }).length, 4);
});

test('the given list is not changed', () => {
  listPlayers(players, { sort: 'name' });
  assert.equal(players[1].name, 'Köchler, Anna');
});
