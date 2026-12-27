import fetch, { RequestInit } from 'node-fetch';
import { getCached, setCache } from './cache.js';

/** Error carrying the upstream HTTP status so routes can map it to their own. */
class UpstreamError extends Error {
  status: number;
  constructor(status: number) {
    super(`Upstream responded with HTTP ${status}`);
    this.name = 'UpstreamError';
    this.status = status;
  }
}

/** How long Ratings Central may take before a request counts as failed. */
const UPSTREAM_TIMEOUT = parseInt(process.env.UPSTREAM_TIMEOUT || '15000', 10);

interface FetchOptions extends RequestInit {
  headers?: Record<string, string>;
}

const DEFAULT_HEADERS: Record<string, string> = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.5',
};

async function fetchPage(url: string, options: FetchOptions = {}): Promise<string> {
  const cached = await getCached(url);
  if (cached) return cached;

  const headers = { ...DEFAULT_HEADERS, ...options.headers };
  let res;
  let html;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT), ...options, headers });
    html = await res.text();
  } catch (e) {
    // No usable answer (timeout, connection refused, DNS): the site is down for us.
    console.warn('Ratings Central request failed:', (e as Error).message);
    throw new UpstreamError(503);
  }
  if (!res.ok) throw new UpstreamError(res.status);
  await setCache(url, html);
  return html;
}

export { fetchPage, UpstreamError, UPSTREAM_TIMEOUT };
