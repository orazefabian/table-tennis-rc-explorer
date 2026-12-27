import type { Request, Response, NextFunction } from 'express';

/** Most event IDs one /api/events/names request may ask for. */
export const MAX_EVENT_NAMES = 40;
/** Most words of a search that are looked up; further words only filter. */
export const MAX_SEARCH_WORDS = 4;
/** Longest search text that is accepted. */
export const MAX_SEARCH_LENGTH = 100;
/** Requests to Ratings Central one API call may have open at a time. */
export const MAX_PARALLEL = 5;

/** Ratings Central IDs are plain numbers; anything else never reaches it. */
export function isId(value: unknown): value is string {
  return typeof value === 'string' && /^\d{1,9}$/.test(value);
}

export function badRequest(res: Response, message: string): void {
  res.set('Cache-Control', 'no-store');
  res.status(400).json({ error: message });
}

/** Rejects routes whose `:id` is not a Ratings Central ID. */
export function requireId(_req: Request, res: Response, next: NextFunction, value: string): void {
  if (isId(value)) next();
  else badRequest(res, 'Invalid ID');
}

/** Like Promise.all(items.map(fn)), with at most `limit` calls running at once. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker(): Promise<void> {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

const DEFAULT_ORIGINS = ['https://rc-explorer.fabseit.net'];

/**
 * Websites whose browser code may read API responses. The app itself is served
 * from the same origin as the API and needs no entry; ALLOWED_ORIGINS (comma
 * separated) replaces the default list. Localhost is always allowed.
 */
export function isAllowedOrigin(origin: string, configured = process.env.ALLOWED_ORIGINS): boolean {
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  const list = configured ? configured.split(',').map(s => s.trim()).filter(Boolean) : DEFAULT_ORIGINS;
  return list.includes(origin);
}
