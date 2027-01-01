import { recentForm } from './rating.js';

/** The figures shown side by side for one player. `history` is newest first. */
export function playerFigures(matches, history) {
  const wins = matches.filter(m => m.result === 'W').length;
  const losses = matches.filter(m => m.result === 'L').length;
  return {
    wins,
    losses,
    winPct: wins + losses ? Math.round((wins / (wins + losses)) * 100) : null,
    form: recentForm(history)?.total ?? null,
    lastActive: history[0]?.date || matches[0]?.date || '',
  };
}

/**
 * Opponents both players have met, with each player's record against them.
 * Matches between the two players themselves do not count. The opponents both
 * met most often come first.
 */
export function commonOpponents(matchesA, matchesB, idA, idB) {
  const recordsOf = (matches) => {
    const byId = new Map();
    for (const m of matches) {
      if (!m.opponentId || m.opponentId === idA || m.opponentId === idB) continue;
      const r = byId.get(m.opponentId) || { name: m.opponent, wins: 0, losses: 0 };
      if (m.result === 'W') r.wins++;
      else if (m.result === 'L') r.losses++;
      byId.set(m.opponentId, r);
    }
    return byId;
  };
  const a = recordsOf(matchesA);
  const b = recordsOf(matchesB);
  const played = (r) => r.wins + r.losses;
  return [...a]
    .filter(([id]) => b.has(id))
    .map(([id, record]) => ({ id, name: record.name, a: record, b: b.get(id) }))
    .sort((x, y) =>
      Math.min(played(y.a), played(y.b)) - Math.min(played(x.a), played(x.b)) ||
      played(y.a) + played(y.b) - played(x.a) - played(x.b) ||
      x.name.localeCompare(y.name));
}
