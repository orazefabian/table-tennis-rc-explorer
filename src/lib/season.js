import { parseDate, parseRating, parseSets } from './utils.js';

// Seasons run from 1 September to 31 August and are labelled "2026/2027".

export function seasonOf(date) {
  const start = date.getMonth() >= 8 ? date.getFullYear() : date.getFullYear() - 1;
  return `${start}/${start + 1}`;
}

export function seasonRange(label) {
  const start = Number(label.split('/')[0]);
  return { start: new Date(start, 8, 1), end: new Date(start + 1, 7, 31) };
}

export function previousSeason(label) {
  const start = Number(label.split('/')[0]) - 1;
  return `${start}/${start + 1}`;
}

const inSeason = (dateStr, label) => {
  const date = parseDate(dateStr);
  return date !== null && seasonOf(date) === label;
};

/** All seasons a player has matches in, newest first. */
export function seasonsOf(matches) {
  const labels = matches.map(m => parseDate(m.date)).filter(Boolean).map(seasonOf);
  return [...new Set(labels)].sort((a, b) => b.localeCompare(a));
}

/** The rating history entries of one season, in their original order (newest first). */
export function seasonHistory(history, label) {
  return history.filter(e => inSeason(e.date, label));
}

/** "−12" or "+5" as a number; null when there is none. */
export function pointsOf(pointChange) {
  const m = String(pointChange || '').replace(/[−–—]/g, '-').match(/[+-]?\d+/);
  return m ? Number(m[0]) : null;
}

/** Record, sets and match points of a list of matches. */
export function tally(matches) {
  const sum = { wins: 0, losses: 0, setsWon: 0, setsLost: 0, points: null };
  for (const m of matches) {
    if (m.result === 'W') sum.wins++;
    else if (m.result === 'L') sum.losses++;
    const sets = parseSets(m.score, m.result);
    if (sets) {
      sum.setsWon += sets.setsWon;
      sum.setsLost += sets.setsLost;
    }
    const points = pointsOf(m.pointChange);
    if (points !== null) sum.points = (sum.points ?? 0) + points;
  }
  return sum;
}

/**
 * How a player's rating moved over a season, from the rating history: the
 * rating carried into the season's first event and the one after its last.
 *
 * Adding up the points of single matches gives a different number. They are
 * rounded one by one, and ratings also move between two events.
 */
export function ratingSpan(history, label) {
  const events = seasonHistory(history, label);
  if (events.length === 0) return null;
  const start = Math.round(parseRating(events[events.length - 1].initialRating));
  const end = Math.round(parseRating(events[0].finalRating));
  if (!start || !end) return null;
  return { start, end, change: end - start };
}

/**
 * Everything the season tab shows about one season, or null without matches.
 *
 * Opponents count as stronger or weaker by the ratings both held at that match.
 * Ratings Central has no venue or fixture data, so a home/away split is not
 * possible; this is the closest meaningful one.
 */
export function summarizeSeason(matches, history, label) {
  const own = matches.filter(m => inSeason(m.date, label));
  if (own.length === 0) return null;
  const rated = own.filter(m => parseRating(m.rating) && parseRating(m.opponentRating));
  const isStronger = m => parseRating(m.opponentRating) > parseRating(m.rating);
  return {
    matches: own,
    ...tally(own),
    rating: ratingSpan(history, label),
    stronger: tally(rated.filter(isStronger)),
    weaker: tally(rated.filter(m => !isStronger(m))),
  };
}

/** Whole-number win percentage, or null without decided matches. */
export function winRate({ wins, losses }) {
  return wins + losses > 0 ? Math.round((wins / (wins + losses)) * 100) : null;
}
