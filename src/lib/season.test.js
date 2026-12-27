import test from 'node:test';
import assert from 'node:assert/strict';
import { ratingSpan, seasonOf, seasonsOf, summarizeSeason, winRate } from './season.js';

const event = (date, initialRating, change, finalRating) => ({ date, initialRating, change, finalRating });
const match = (date, result, pointChange, score = '3–1', rating = '700±50', opponentRating = '800±50') =>
  ({ date, result, pointChange, score, rating, opponentRating });

// A season whose match points add up to +32 although the rating rose by 35.
const history = [
  event('2026-12-20', '745±50', '+28', '773±50'),
  event('2026-11-29', '735±49', '+10', '745±46'),
  event('2026-11-22', '703±49', '+32', '735±48'),
  event('2026-11-15', '697±55', '+5', '702±48'),
  event('2026-11-08', '693±57', '+3', '696±54'),
  event('2026-10-18', '657±54', '+35', '692±53'),
  event('2026-10-11', '738±75', '−81', '657±53'),
  event('2026-05-10', '739±60', '−4', '735±54'),
  event('2025-10-05', '660±76', '+24', '684±73'),
];

test('the change is always end minus start', () => {
  assert.deepEqual(ratingSpan(history, '2026/2027'), { start: 738, end: 773, change: 35 });
});

test('a past season ends at the final rating of its last event', () => {
  assert.deepEqual(ratingSpan(history, '2025/2026'), { start: 660, end: 735, change: 75 });
  assert.equal(ratingSpan(history, '2020/2021'), null);
});

test('match points stay separate from the rating change', () => {
  const matches = [match('2026-12-20', 'W', '+32'), match('2026-10-11', 'L', '−2', '3–0', '700±50', '600±50')];
  const s = summarizeSeason(matches, history, '2026/2027');
  assert.equal(s.points, 30);
  assert.equal(s.rating.change, 35);
  assert.deepEqual([s.wins, s.losses, s.setsWon, s.setsLost], [1, 1, 3, 4]);
  assert.deepEqual([s.stronger.wins, s.stronger.losses, s.weaker.wins, s.weaker.losses], [1, 0, 0, 1]);
  assert.equal(winRate(s), 50);
  assert.equal(summarizeSeason(matches, history, '2019/2020'), null);
});

test('without a rating history there is no rating, but still a record', () => {
  const s = summarizeSeason([match('2026-12-20', 'W', '')], [], '2026/2027');
  assert.equal(s.rating, null);
  assert.equal(s.points, null);
  assert.equal(s.wins, 1);
});

test('seasons switch on 1 September', () => {
  assert.equal(seasonOf(new Date(2026, 7, 31)), '2025/2026');
  assert.equal(seasonOf(new Date(2026, 8, 1)), '2026/2027');
  assert.deepEqual(seasonsOf([match('2026-08-31', 'W', ''), match('2026-09-01', 'W', '')]), ['2026/2027', '2025/2026']);
});
