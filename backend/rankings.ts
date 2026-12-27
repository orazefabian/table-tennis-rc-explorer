import type { Express, Request, Response } from 'express';
import * as cheerio from 'cheerio';
import fetch from 'node-fetch';
import { BASE_URL, UpstreamError } from './scraper/index.js';
import { extractPlayerId } from './scraper/parsers/util.js';

export interface RankedPlayer {
  rank: number;
  id: string;
  name: string;
  rating: string;
  lastPlayed: string;
}

/** Ratings with a larger uncertainty are left out of a ranking. */
export const MAX_DEVIATION = 100;

const TTL = 6 * 60 * 60 * 1000;
const MAX_ENTRIES = 12;
const TIMEOUT = 25000;

/**
 * Parse a player list sorted by rating. Unlike the list sorted by name it
 * starts with a rank column; without results it has one empty row.
 */
export function parseRanking(html: string): RankedPlayer[] {
  const $ = cheerio.load(html);
  const players: RankedPlayer[] = [];
  $('table.Bordered tbody tr').each((_, row) => {
    const cells = $(row).find('td');
    if (cells.length < 5) return;
    const text = (i: number) => $(cells[i]).text().replace(/\u200B/g, '').trim();
    const id = extractPlayerId($(cells[2]).find('a').attr('href') || '');
    const rank = parseInt(text(0), 10);
    if (id && rank) players.push({ rank, id, rating: text(1), name: text(2), lastPlayed: text(4) });
  });
  return players;
}

export interface RankingQuery {
  country: string;
  gender: '' | 'M' | 'F';
  months: 12 | 24;
}

/** Validated query, or null when a value is not allowed. */
export function readQuery(query: Record<string, unknown>): RankingQuery | null {
  const country = String(query.country ?? '');
  const gender = String(query.gender ?? '');
  const months = Number(query.months ?? 12);
  // A country is required: the ranking of all countries would be far too long.
  if (!/^[A-Z]{3}$/.test(country)) return null;
  if (gender !== '' && gender !== 'M' && gender !== 'F') return null;
  if (months !== 12 && months !== 24) return null;
  return { country, gender, months };
}

export function rankingUrl({ country, gender, months }: RankingQuery): string {
  const params = new URLSearchParams({
    PlayerSport: 'Any',
    PlayerCountry: country,
    PlayerGender: gender,
    LastPlayedWindow: String(months === 12 ? 365 : 730),
    MaxCurrentStDev: String(MAX_DEVIATION),
    SortOrder: 'Rating',
  });
  return `${BASE_URL}/PlayerList.php?${params}`;
}

// Parsed rankings, kept apart from the page cache: these pages are several
// megabytes long, too large for Redis, and change slowly.
const cache = new Map<string, { ts: number; players: Promise<RankedPlayer[]> }>();

async function load(url: string): Promise<RankedPlayer[]> {
  let res;
  let html;
  try {
    res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RCScraper/1.0)' },
      signal: AbortSignal.timeout(TIMEOUT),
    });
    html = await res.text();
  } catch {
    throw new UpstreamError(503);
  }
  if (!res.ok) throw new UpstreamError(res.status);
  return parseRanking(html);
}

function getRanking(url: string): Promise<RankedPlayer[]> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.ts < TTL) return hit.players;
  const entry = { ts: Date.now(), players: load(url) };
  cache.delete(url);
  cache.set(url, entry);
  entry.players.catch(() => { if (cache.get(url) === entry) cache.delete(url); });
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  return entry.players;
}

type SendError = (res: Response, err: unknown, context: string, notFoundMessage: string) => void;

/** GET /api/rankings?country=AUT&gender=M|F&months=12|24 */
export function registerRankings(app: Express, sendError: SendError): void {
  app.get('/api/rankings', async (req: Request, res: Response): Promise<void> => {
    const query = readQuery(req.query);
    if (!query) { res.status(400).json({ error: 'Invalid ranking filter' }); return; }
    try {
      const players = await getRanking(rankingUrl(query));
      res.set('Cache-Control', 'public, max-age=0, s-maxage=21600, stale-while-revalidate=86400');
      res.json({ ...query, players });
    } catch (err) {
      sendError(res, err, 'Rankings error', 'Ranking not found');
    }
  });
}
