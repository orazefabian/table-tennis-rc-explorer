import express, { Request, Response } from 'express';
import cors from 'cors';
import fetch from 'node-fetch';
import { registerRankings } from '../backend/rankings.js';

import {
  MAX_EVENT_NAMES,
  MAX_PARALLEL,
  MAX_SEARCH_LENGTH,
  MAX_SEARCH_WORDS,
  badRequest,
  isAllowedOrigin,
  isId,
  mapLimit,
  requireId
} from '../backend/limits.js';
import { nameContains, searchVariants } from '../src/lib/names.js';
import {
  fetchPage,
  BASE_URL,
  parsePlayerRows,
  parsePlayerInfo,
  parsePlayerHistory,
  parseMatches,
  parseEventDetail,
  parseEventName,
  isRedisConfigured,
  initRedis,
  UPSTREAM_TIMEOUT,
  UpstreamError
} from '../backend/scraper/index.js';

const app = express();

app.use(cors({ origin: (origin, done) => done(null, !!origin && isAllowedOrigin(origin)) }));
app.param('id', requireId);

/**
 * Send a successful response that Vercel's edge may reuse for five minutes.
 * Browsers revalidate, so a reload is never served from their own cache.
 */
function sendData(res: Response, data: unknown): void {
  res.set('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');
  res.json(data);
}

/**
 * Translate a thrown scrape error into a response.
 *
 * A 404 from Ratings Central means the requested player or event does not
 * exist, which is a client error here — not a server failure. Upstream URLs
 * are kept out of the response body; they only go to the log.
 */
function sendError(res: Response, err: unknown, context: string, notFoundMessage: string): void {
  console.error(`${context}:`, err);
  res.set('Cache-Control', 'no-store');
  if (err instanceof UpstreamError && err.status === 404) {
    res.status(404).json({ error: notFoundMessage });
    return;
  }
  if (err instanceof UpstreamError) {
    res.status(502).json({ error: 'Ratings Central is currently unavailable' });
    return;
  }
  res.status(500).json({ error: 'Something went wrong' });
}

if (isRedisConfigured) {
  initRedis().then(() => {
    console.log('Redis cache initialized');
  });
}

app.get('/api/search', async (req: Request, res: Response): Promise<void> => {
  try {
    const raw = String(req.query.name || '').trim();
    if (!raw) { res.json([]); return; }

    if (raw.length > MAX_SEARCH_LENGTH) { badRequest(res, 'Search text is too long'); return; }

    const words = raw.split(/[\s,]+/).filter(Boolean);
    const lookups = [...new Set(words.slice(0, MAX_SEARCH_WORDS).flatMap(searchVariants))];

    const resultSets = await mapLimit(lookups, MAX_PARALLEL, async (word) => {
      const url = `${BASE_URL}/PlayerList.php?PlayerName=${encodeURIComponent(word)}&PlayerSport=Any&SortOrder=Name`;
      return parsePlayerRows(await fetchPage(url));
    });

    // Ratings Central's own answer to a single word is kept as it is; only
    // results of the extra spellings have to prove that they match.
    const direct = new Set(words.length === 1 ? resultSets[0].map(p => p.id) : []);
    const seen = new Set<string>();
    const players = resultSets.flat().filter(p => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return direct.has(p.id) || words.every(word => nameContains(p.name, word));
    });
    if (lookups.length > 1) players.sort((a, b) => a.name.localeCompare(b.name, 'de'));

    sendData(res, players);
  } catch (err) {
    sendError(res, err, 'Search error', 'No players found');
  }
});

app.get('/api/player/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const url = `${BASE_URL}/PlayerInfo.php?PlayerID=${id}`;
    const html = await fetchPage(url);
    const info = parsePlayerInfo(html, id);
    sendData(res, info);
  } catch (err) {
    sendError(res, err, 'Player info error', 'Player not found');
  }
});

app.get('/api/player/:id/history', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const url = `${BASE_URL}/PlayerHistory.php?PlayerID=${id}`;
    const html = await fetchPage(url);
    const history = parsePlayerHistory(html);
    sendData(res, history);
  } catch (err) {
    sendError(res, err, 'History error', 'Player not found');
  }
});

app.get('/api/player/:id/matches', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const url = `${BASE_URL}/MatchList.php?PlayerID=${id}&PlayerSport=Any`;
    const html = await fetchPage(url);
    const data = parseMatches(html);
    sendData(res, data);
  } catch (err) {
    sendError(res, err, 'Matches error', 'Player not found');
  }
});

app.get('/api/events/names', async (req: Request, res: Response): Promise<void> => {
  try {
    const eventIds = req.query.ids as string;
    if (!eventIds) { res.json({}); return; }

    const ids = [...new Set(String(eventIds).split(',').filter(Boolean))];
    if (!ids.every(isId)) { badRequest(res, 'Invalid ID'); return; }
    if (ids.length > MAX_EVENT_NAMES) {
      badRequest(res, `At most ${MAX_EVENT_NAMES} events per request`); return;
    }
    const cache: Record<string, string> = {};

    await mapLimit(ids, MAX_PARALLEL, async (eventId) => {
      try {
        const eventUrl = `${BASE_URL}/EventDetail.php?EventID=${eventId}`;
        const eventHtml = await fetchPage(eventUrl);
        cache[eventId] = parseEventName(eventHtml);
      } catch {
        cache[eventId] = `Event ${eventId}`;
      }
    });

    sendData(res, cache);
  } catch (err) {
    sendError(res, err, 'Event names error', 'Event not found');
  }
});

app.get('/api/event/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const playerId = req.query.playerID as string;
    if (playerId && !isId(playerId)) { badRequest(res, 'Invalid ID'); return; }
    const url = `${BASE_URL}/EventDetail.php?EventID=${id}`;
    const html = await fetchPage(url);
    const data = parseEventDetail(html, id, playerId || null);

    if ('error' in data) {
      res.set('Cache-Control', 'no-store');
      res.status(404).json({ error: data.error }); return;
    }
    sendData(res, data);
  } catch (err) {
    sendError(res, err, 'Event detail error', 'Event not found');
  }
});

app.get('/api/player/:id/graph', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const url = `${BASE_URL}/GraphImage.php?PlayerID=${id}`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RCScraper/1.0)' },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT),
    });
    if (!response.ok) throw new UpstreamError(response.status);
    res.set('Content-Type', 'image/jpeg');
    res.set('Cache-Control', 'public, max-age=300');
    const buffer = await response.arrayBuffer();
    res.send(Buffer.from(buffer));
  } catch (err) {
    sendError(res, err, 'Graph error', 'Rating graph not found');
  }
});

registerRankings(app, sendError);

export default app;
