import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRanking, rankingUrl, readQuery } from './rankings.js';

const table = (rows: string) => `<table class="Bordered"><thead><tr><th>Rank</th></tr></thead><tbody>${rows}</tbody></table>`;

test('reads ranked rows', () => {
  const html = table(`<tr><td>1</td><td>2374±55</td><td><a href="Player.php?PlayerID=900006">Fern, Paula</a></td><td>900006</td>
    <td><a href="EventDetail.php?EventID=1#P900006">2026-11-16</a></td></tr>`);
  assert.deepEqual(parseRanking(html), [{ rank: 1, id: '900006', name: 'Fern, Paula', rating: '2374±55', lastPlayed: '2026-11-16' }]);
});

test('no results give an empty list', () => {
  assert.deepEqual(parseRanking(table('<tr><td></td></tr>')), []);
});

test('filters are validated', () => {
  assert.deepEqual(readQuery({ country: 'AUT' }), { country: 'AUT', gender: '', months: 12 });
  assert.deepEqual(readQuery({ country: 'GER', gender: 'F', months: '24' }), { country: 'GER', gender: 'F', months: 24 });
  for (const bad of [{}, { country: 'aut' }, { country: 'AUT&x' }, { country: 'AUT', gender: 'X' }, { country: 'AUT', months: '600' }, { country: ['AUT', 'GER'] }]) {
    assert.equal(readQuery(bad), null, JSON.stringify(bad));
  }
});

test('the upstream request asks for active players with a settled rating', () => {
  const p = new URL(rankingUrl({ country: 'AUT', gender: 'F', months: 24 })).searchParams;
  assert.deepEqual([p.get('PlayerCountry'), p.get('PlayerGender'), p.get('LastPlayedWindow'), p.get('MaxCurrentStDev'), p.get('SortOrder')],
    ['AUT', 'F', '730', '100', 'Rating']);
});
