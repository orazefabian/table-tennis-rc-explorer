import test from 'node:test';
import assert from 'node:assert/strict';
import { ratingExtremes, recentForm } from './rating.js';
import { timeTicks } from './timeAxis.js';
import { formatDate } from './format.js';
import { relativeTimeFrom } from './utils.js';

const history = (...finals) => finals.map(finalRating => ({ finalRating }));

test('early uncertain ratings do not count as peak or lowest', () => {
  assert.deepEqual(ratingExtremes(history('773±50', '797±77', '601±54', '778±83', '869±98', '1306±164', '1087±173')),
    { peak: 797, lowest: 601, provisional: false, excluded: true });
});

test('only uncertain ratings still give a value, marked provisional', () => {
  assert.deepEqual(ratingExtremes(history('900±120', '1100±170')),
    { peak: 1100, lowest: 900, provisional: true, excluded: false });
  assert.equal(ratingExtremes([]), null);
});

test('time ticks: evenly aligned, never more than fit', () => {
  const at = (y, m, d = 1) => new Date(y, m - 1, d).getTime();
  assert.deepEqual(timeTicks(at(2024, 9, 29), at(2026, 12, 20), 2, 'de-DE').map(x => x.label), ['2025', '2026']);
  assert.ok(timeTicks(at(2024, 9, 29), at(2026, 12, 20), 16, 'de-DE').length > 5);
  for (const max of [3, 5, 8, 16]) {
    const ticks = timeTicks(at(2000, 9), at(2026, 12), max, 'de-DE');
    assert.ok(ticks.length <= max && ticks.length > 1, `${ticks.length} of ${max}`);
    assert.equal(new Set(ticks.map(x => x.label)).size, ticks.length);
  }
  assert.deepEqual(timeTicks(5, 5, 5, 'de-DE'), []);
});

test('dates follow the UI language', () => {
  assert.equal(formatDate('2026-12-20', 'de'), '20.12.2026');
  assert.equal(formatDate('2026-12-20', 'en'), '20 Dec 2026');
  assert.equal(formatDate('unbekannt', 'de'), 'unbekannt');
  assert.equal(formatDate('', 'de'), '');
});

test('relative dates never overstate', () => {
  const now = new Date(2026, 11, 25);
  const ago = (y, m, d, lang = 'de') => relativeTimeFrom(new Date(y, m - 1, d), lang, now);
  assert.equal(ago(2026, 12, 25), 'heute');
  assert.equal(ago(2026, 12, 24), 'gestern');
  assert.equal(ago(2026, 12, 14), 'vor 1 Woche');
  assert.equal(ago(2026, 10, 1), 'vor 2 Monaten');
  assert.equal(ago(2025, 6, 15), 'vor 18 Monaten');
  assert.equal(ago(2025, 6, 15, 'en'), '18 months ago');
  assert.equal(ago(2024, 12, 24), 'vor 2 Jahren');
  assert.equal(ago(2024, 1, 10), 'vor 2 Jahren');
});

const ev = (initialRating, change) => ({ initialRating, change });

test('form ignores events that started from an unsettled rating', () => {
  // newest first: a newcomer whose first events started at ±190 and above
  assert.deepEqual(recentForm([ev('982±105', '+35'), ev('1042±130', '−60'), ev('862±190', '+180'), ev('450', '+412')]),
    { total: null, up: 0, down: 0 });
  assert.deepEqual(recentForm([ev('1000±70', '+20'), ev('990±75', '−5'), ev('862±190', '+180')]),
    { total: 15, up: 1, down: 1 });
  assert.deepEqual(recentForm([ev('1500±40', '−14'), ev('1510±40', '+2')]), { total: -12, up: 1, down: 1 });
  assert.equal(recentForm([]), null);
});
