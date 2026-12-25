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

/** Fetch JSON from the API; failures throw an ApiError with a language-neutral code. */
async function getJson(url) {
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

export async function getEventNames(eventIds) {
  return getJson(`${BASE}/events/names?ids=${eventIds.join(',')}`);
}
