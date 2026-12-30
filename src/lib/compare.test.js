import test from 'node:test';
import assert from 'node:assert/strict';
import { commonOpponents, playerFigures } from './compare.js';

const m = (opponentId, result) => ({ opponentId, opponent: `P${opponentId}`, result, date: '2026-01-01' });

test('common opponents: both records, each other left out, most met first', () => {
  const a = [m('1', 'W'), m('2', 'W'), m('2', 'L'), m('9', 'L'), m('3', 'W')];
  const b = [m('2', 'W'), m('2', 'W'), m('1', 'L'), m('8', 'W'), m('4', 'W')];
  const list = commonOpponents(a, b, '8', '9');
  assert.deepEqual(list.map(o => o.id), ['2', '1']);
  assert.deepEqual([list[0].a.wins, list[0].a.losses, list[0].b.wins, list[0].b.losses], [1, 1, 2, 0]);
});

test('no common opponents', () => {
  assert.deepEqual(commonOpponents([m('1', 'W')], [m('2', 'W')], '8', '9'), []);
});

test('figures', () => {
  const history = ['+5', '−12', '0', '+1', '+2', '+100'].map((change, i) => ({ change, date: `2026-01-0${6 - i}` }));
  assert.deepEqual(playerFigures([m('1', 'W'), m('2', 'L'), m('3', 'W')], history),
    { wins: 2, losses: 1, winPct: 67, form: -4, lastActive: '2026-01-06' });
  assert.deepEqual(playerFigures([], []), { wins: 0, losses: 0, winPct: null, form: null, lastActive: '' });
});

test('shortLabels: surname, initial, full name, ID', async () => {
  const { shortLabels } = await import('./compare.js');
  assert.deepEqual(shortLabels([{ id: 1, name: 'Muster, Max' }, { id: 2, name: 'Beispiel, Eva' }]), ['Muster', 'Beispiel']);
  assert.deepEqual(shortLabels([{ id: 1, name: 'Testmann, Paula' }, { id: 2, name: 'Testmann, Hanna' }]), ['Testmann P.', 'Testmann H.']);
  assert.deepEqual(shortLabels([{ id: 1, name: 'Testmann, Paula' }, { id: 2, name: 'Testmann, Petra' }]), ['Testmann, Paula', 'Testmann, Petra']);
  assert.deepEqual(shortLabels([{ id: 1, name: 'Testmann, Paula' }, { id: 2, name: 'Testmann, Paula' }]), ['Testmann, Paula (#1)', 'Testmann, Paula (#2)']);
});
