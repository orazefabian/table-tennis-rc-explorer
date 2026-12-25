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
