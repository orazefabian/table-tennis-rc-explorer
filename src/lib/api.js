const BASE = '/api';

/** Error carrying a stable `code` so the UI can show it in the selected language. */
export class ApiError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function codeForStatus(status) {
  if (status === 404) return 'notFound';
  if (status === 502 || status === 503 || status === 504) return 'upstream';
  return 'generic';
}

// Responses are kept in memory for a few minutes so that going back to a page
// shows it at once. Requests still running are shared too, failed ones are
// dropped so that a retry asks the server again. A page reload clears it all.
const CACHE_TTL = 5 * 60 * 1000;
const CACHE_MAX = 60;
const cache = new Map();

function getJson(url) {
  const hit = cache.get(url);
  cache.delete(url);
  if (hit && Date.now() - hit.ts < CACHE_TTL) {
    cache.set(url, hit); // keeps the Map ordered by last use
    return hit.promise;
  }
  const entry = { ts: Date.now(), promise: requestJson(url) };
  cache.set(url, entry);
  entry.promise.catch(() => {
    if (cache.get(url) === entry) cache.delete(url);
  });
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
  return entry.promise;
}

/** Fetch JSON from the API; failures throw an ApiError with a language-neutral code. */
async function requestJson(url) {
  let res;
  try {
    res = await fetch(url);
  } catch {
    throw new ApiError('network');
  }
  if (!res.ok) throw new ApiError(codeForStatus(res.status));
  return res.json();
}

export async function searchPlayers(name) {
  return getJson(`${BASE}/search?name=${encodeURIComponent(name)}`);
}

export async function getRankings({ country, gender, months }) {
  return getJson(`${BASE}/rankings?${new URLSearchParams({ country, gender, months })}`);
}

export async function getPlayerInfo(id) {
  return getJson(`${BASE}/player/${id}`);
}

export async function getPlayerHistory(id) {
  return getJson(`${BASE}/player/${id}/history`);
}

export async function getPlayerMatches(id) {
  return getJson(`${BASE}/player/${id}/matches`);
}

export async function getEventDetails(eventId, playerId) {
  const url = playerId ? `${BASE}/event/${eventId}?playerID=${playerId}` : `${BASE}/event/${eventId}`;
  return getJson(url);
}

// The API answers at most this many events per request (MAX_EVENT_NAMES).
const EVENT_NAMES_PER_REQUEST = 40;

export async function getEventNames(eventIds) {
  const names = {};
  for (let i = 0; i < eventIds.length; i += EVENT_NAMES_PER_REQUEST) {
    const ids = eventIds.slice(i, i + EVENT_NAMES_PER_REQUEST);
    Object.assign(names, await getJson(`${BASE}/events/names?ids=${ids.join(',')}`));
  }
  return names;
}
