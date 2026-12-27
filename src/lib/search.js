import { getPlayerInfo, searchPlayers } from './api.js';

/** True for a query that is a Ratings Central player ID rather than a name. */
export function isPlayerId(query) {
  return /^\d{1,9}$/.test(query.trim());
}

/** Find players by name, or the one player with that ID. */
export async function findPlayers(query) {
  const q = query.trim();
  if (!isPlayerId(q)) return searchPlayers(q);
  try {
    const { id, name, rating, country } = await getPlayerInfo(q);
    return name ? [{ id, name, rating, country, lastPlayed: '' }] : [];
  } catch (e) {
    if (e.code === 'notFound') return [];
    throw e;
  }
}

/** Players without a match for longer than this count as inactive. */
const ACTIVE_MONTHS = 24;

export function isActive(lastPlayed, now = new Date()) {
  if (!lastPlayed) return false;
  return lastPlayed >= new Date(now.getFullYear(), now.getMonth() - ACTIVE_MONTHS, now.getDate());
}
