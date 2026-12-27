import { sameWord } from './names.js';

/**
 * Extract a numeric rating from strings like "1523.45 ±12.3".
 * Returns 0 if input is falsy or no number is found.
 */
export function parseRating(s) {
  if (!s) return 0;
  const m = s.match(/([\d.]+)/);
  return m ? parseFloat(m[1]) : 0;
}

/**
 * Split a score string like "3-1" or "3–1" into its two numbers.
 *
 * Ratings Central always writes the score winner-first, so the first number
 * belongs to whoever won the match — not necessarily the player being viewed.
 * Use `parseSets` when you need the counts from the player's perspective.
 *
 * Returns { setsWon, setsLost } or null if the string is unparseable.
 */
export function parseScore(scoreStr) {
  if (!scoreStr) return null;
  // Only a complete "3-1" counts; "8 6 -6 10" (per-game points) must not match.
  const m = scoreStr.replace(/[−–—]/g, '-').match(/^\s*(\d+)(?:-| - )(\d+)\s*$/);
  if (!m) return null;
  const setsWon = parseInt(m[1], 10);
  const setsLost = parseInt(m[2], 10);
  return { setsWon, setsLost };
}

/**
 * Classify a rating-change string (e.g. "+5", "−3", "0") into a CSS class name.
 * Handles the Unicode minus sign "−" as well as the ASCII hyphen "-".
 * Returns 'positive', 'negative', or '' (neutral/unknown).
 */
export function classifyChange(changeStr) {
  if (!changeStr) return '';
  if (changeStr.startsWith('+')) return 'positive';
  if (changeStr.startsWith('-') || changeStr.startsWith('−')) return 'negative';
  return '';
}

/**
 * Set counts from the viewed player's perspective.
 *
 * Ratings Central records scores winner-first, so a loss like "3–1" means the
 * player won 1 set and lost 3. Returns null if the score is unparseable.
 */
export function parseSets(scoreStr, result) {
  const score = parseScore(scoreStr);
  if (!score) {
    // Per-game scores ("7 4 7 7") carry the set count implicitly.
    const games = parseGames(scoreStr, result);
    if (!games) return null;
    const setsWon = games.filter(g => g.own > g.opp).length;
    return { setsWon, setsLost: games.length - setsWon };
  }
  if (result === 'L') return { setsWon: score.setsLost, setsLost: score.setsWon };
  return score;
}

/**
 * Per-game points from the viewed player's perspective, e.g. a 3–1 win written
 * "8 6 -6 10" becomes 11:8, 11:6, 6:11, 12:10.
 *
 * Ratings Central lists game scores winner-first as the loser's points in each
 * game: a plain number is a game the match winner took, a negative number is a
 * game the match winner lost (and gives the winner's points). Games go to 11,
 * or two clear points after 10:10. Returns null when the string isn't in that
 * format (e.g. a set count like "3–1").
 */
export function parseGames(scoreStr, result) {
  if (!scoreStr) return null;
  const tokens = String(scoreStr).replace(/[−–—]/g, '-').trim().split(/\s+/);
  if (tokens.length === 0 || !tokens.every(tk => /^-?\d+$/.test(tk))) return null;
  const games = tokens.map(tk => {
    const lost = tk.startsWith('-');
    const n = Math.abs(parseInt(tk, 10));
    const other = n >= 10 ? n + 2 : 11;
    // From the match winner's side: [winner points, loser points].
    return lost ? [n, other] : [other, n];
  });
  const viewedLost = result === 'L';
  return games.map(([w, l]) => (viewedLost ? { own: l, opp: w } : { own: w, opp: l }));
}

/**
 * Render a score from the viewed player's perspective ("1–3" for a 3–1 loss).
 * Falls back to the original string when it cannot be parsed.
 */
export function formatScore(scoreStr, result) {
  const sets = parseSets(scoreStr, result);
  if (!sets) return scoreStr ?? '';
  return `${sets.setsWon}\u2013${sets.setsLost}`;
}

/**
 * Parse a date string from Ratings Central into a local-time Date.
 *
 * ISO dates ("2026-05-10") are parsed component-wise: `new Date(isoString)`
 * treats them as UTC midnight, which lands on the previous day for viewers
 * west of UTC and can push a match into the wrong season.
 * Returns null if the string is unparseable.
 */
export function parseDate(dateStr) {
  if (!dateStr) return null;
  const trimmed = String(dateStr).trim();

  const iso = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));

  const slashed = trimmed.split(/\s*\/\s*/);
  if (slashed.length === 3) {
    const [m, d, y] = slashed.map(Number);
    if ([m, d, y].every(n => !isNaN(n))) {
      return new Date(y + (y < 100 ? 2000 : 0), m - 1, d);
    }
  }

  const fallback = new Date(trimmed);
  return isNaN(fallback.getTime()) ? null : fallback;
}

/**
 * Split a Ratings Central rating like "3036±128" into its value and deviation.
 * Returns { value, deviation } with numbers, or null parts when missing.
 */
export function splitRating(s) {
  const m = String(s || '').replace(/​/g, '').match(/(\d+(?:\.\d+)?)\s*(?:±\s*(\d+(?:\.\d+)?))?/);
  if (!m) return { value: null, deviation: null };
  return { value: Number(m[1]), deviation: m[2] != null ? Number(m[2]) : null };
}

const nameTokens = (s) => String(s || '').split(/[\s,]+/).filter(Boolean);

/**
 * True when a search query names exactly this player, in any order:
 * "Ma Long" and "long ma" both match "Ma, Long", but not "Long, Mark".
 * Umlauts may be typed as "ö", "o" or "oe".
 */
export function isExactNameMatch(query, playerName) {
  const q = nameTokens(query);
  const n = nameTokens(playerName);
  if (q.length === 0 || q.length !== n.length) return false;
  return q.every((t) => {
    const i = n.findIndex((x) => sameWord(t, x));
    if (i < 0) return false;
    n.splice(i, 1);
    return true;
  });
}

/**
 * Human "x ago" for a past date in the given UI language ("vor 2 Jahren",
 * "3 months ago"). Returns '' for a missing or unparseable date.
 */
export function relativeTimeFrom(date, lang = 'en', now = new Date()) {
  if (!date) return '';
  const days = Math.max(0, Math.round((now - date) / 86400000));
  // "today", "yesterday", but "1 month ago" rather than the vaguer "last month".
  if (days < 7) return new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(-days, 'day');
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'always' });
  // Always rounded down, and in months up to two years: 18 months must not
  // read as "2 years ago".
  if (days < 60) return rtf.format(-Math.floor(days / 7), 'week');
  if (days < 731) return rtf.format(-Math.floor(days / 30.44), 'month');
  return rtf.format(-Math.floor(days / 365.25), 'year');
}
