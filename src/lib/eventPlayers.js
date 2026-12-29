import { parseRating } from './utils.js';
import { nameContains } from './names.js';

/** "−12" or "+5" as a number; 0 when there is none. */
export function changeOf(change) {
  const m = String(change || '').replace(/[−–—]/g, '-').match(/[+-]?\d+/);
  return m ? Number(m[0]) : 0;
}

const byName = (a, b) => a.name.localeCompare(b.name, 'de');

const ORDERS = {
  rating: (a, b) => parseRating(b.final) - parseRating(a.final),
  gain: (a, b) => changeOf(b.change) - changeOf(a.change),
  loss: (a, b) => changeOf(a.change) - changeOf(b.change),
  name: byName,
};

/** An event's participants, filtered by name (accents optional) and sorted. */
export function listPlayers(players, { filter = '', sort = 'rating' } = {}) {
  const words = String(filter || '').split(/[\s,]+/).filter(Boolean);
  return players
    .filter(p => words.every(w => nameContains(p.name, w)))
    .sort((a, b) => ORDERS[sort](a, b) || byName(a, b));
}
