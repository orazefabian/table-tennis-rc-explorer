// Ratings Central uses the Olympic country codes. Listed are the countries whose
// code was checked against its player search; any other code works in the URL.
export const COUNTRIES = [
  { code: 'AUT', region: 'AT' },
  { code: 'AUS', region: 'AU' },
  { code: 'GER', region: 'DE' },
  { code: 'SLO', region: 'SI' },
];

export const DEFAULT_FILTERS = { country: 'AUT', gender: '', months: '12' };

export function countryName(code, lang) {
  const region = COUNTRIES.find(c => c.code === code)?.region;
  return region ? new Intl.DisplayNames([lang], { type: 'region' }).of(region) : code;
}

/** Filters from a URL query string; invalid values fall back to the defaults. */
export function readFilters(queryString) {
  const q = new URLSearchParams(queryString || '');
  const pick = (key, valid) => (valid.test(q.get(key) || '') ? q.get(key) : DEFAULT_FILTERS[key]);
  return { country: pick('country', /^[A-Z]{3}$/), gender: pick('gender', /^[MF]$/), months: pick('months', /^(12|24)$/) };
}

export function rankingHash({ country, gender, months }) {
  const q = new URLSearchParams({ country });
  if (gender) q.set('gender', gender);
  if (months !== DEFAULT_FILTERS.months) q.set('months', months);
  return `#/rankings?${q}`;
}

const fold = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Players whose name contains every typed word; accents are optional. */
export function filterByName(players, text) {
  const words = fold(text).split(/[\s,]+/).filter(Boolean);
  return words.length ? players.filter(p => words.every(w => fold(p.name).includes(w))) : players;
}
