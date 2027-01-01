import { splitRating } from './utils.js';

/**
 * Above this uncertainty a rating is still being worked out: a newcomer starts
 * at ±450 and can jump by hundreds of points. Such ratings neither count as a
 * player's peak nor as their lowest rating.
 */
export const SETTLED_DEVIATION = 80;

export function isSettled(ratingStr) {
  const { value, deviation } = splitRating(ratingStr);
  return value !== null && deviation !== null && deviation <= SETTLED_DEVIATION;
}

/**
 * Highest and lowest rating after an event, from settled ratings only. Players
 * without any settled rating get their extremes from all events, marked as
 * provisional. Returns null without a usable history.
 */
export function ratingExtremes(history) {
  const all = history.filter(e => splitRating(e.finalRating).value !== null);
  if (all.length === 0) return null;
  const settled = all.filter(e => isSettled(e.finalRating));
  const values = (settled.length ? settled : all).map(e => splitRating(e.finalRating).value);
  return {
    peak: Math.round(Math.max(...values)),
    lowest: Math.round(Math.min(...values)),
    provisional: settled.length === 0,
    excluded: settled.length > 0 && settled.length < all.length,
  };
}

/** "−12" or "+5" as a number; null when there is none. */
function changeNumber(change) {
  const m = String(change || '').replace(/[−–—]/g, '-').match(/[+-]?\d+/);
  return m ? Number(m[0]) : null;
}

/**
 * Form: the summed rating change of the last five events (`history` is newest
 * first). Events that started from an unsettled rating only show the system
 * finding a newcomer's level, so they do not count. Returns null without any
 * event; `total` is null when none of the five counts (still provisional).
 */
export function recentForm(history) {
  const last = history.slice(0, 5).map(e => ({ n: changeNumber(e.change), settled: isSettled(e.initialRating) }));
  const usable = last.filter(e => e.n !== null);
  if (usable.length === 0) return null;
  const counted = usable.filter(e => e.settled).map(e => e.n);
  return {
    total: counted.length ? counted.reduce((a, b) => a + b, 0) : null,
    up: counted.filter(n => n > 0).length,
    down: counted.filter(n => n < 0).length,
  };
}
