# RC Explorer - Project Context

## Overview
RC Explorer is a fast, clean player lookup tool for [Ratings Central](https://www.ratingscentral.com) — the international table tennis rating system. It allows searching 128,000+ rated players, exploring their rating history, match results, head-to-head records, and event breakdowns. Available in English and German.

## Data Source
All data is scraped from [Ratings Central](https://www.ratingscentral.com) using Cheerio for HTML parsing. The base URL is `https://www.ratingscentral.com`. Key endpoints used:
- `PlayerList.php` - Player search
- `PlayerInfo.php` - Player details
- `PlayerHistory.php` - Rating history
- `MatchList.php` - Match results and head-to-head
- `EventDetail.php` - Event details
- `GraphImage.php` - Rating graph images

### Caching
- **Local dev**: In-memory Map with 5-minute TTL
- **Production (Vercel)**: Optional Redis (Upstash) via `REDIS_URL` env var
- Cache TTL configurable via `CACHE_TTL` env var (default: 300000ms)
- In memory at most `CACHE_MAX_ENTRIES` pages are kept (default: 200)
- **Edge and browser**: successful API responses carry `s-maxage=300`; `src/lib/api.js` keeps
  responses in memory for 5 minutes, never errors

### API limits (`backend/limits.ts`)
- IDs must be numeric (400 otherwise, no upstream request)
- `/api/events/names`: at most 40 IDs per request; `getEventNames` splits longer lists
- `/api/search`: at most 100 characters; the first 4 words are looked up, the rest only filter
- At most 5 parallel upstream requests per API call, each limited by `UPSTREAM_TIMEOUT` (15000ms)
- CORS: only the app's own domain and localhost; `ALLOWED_ORIGINS` overrides the list

## Architecture

### Backend (Express + Cheerio)
- **`server.js`** - Local development server (port 3001)
- **`api/index.js`** - Express app exported for Vercel serverless
- **`backend/`** - Everything the API uses: `limits.ts` and `scraper/` (cache, fetcher, parsers).
  Never add helpers or tests to `api/`: Vercel turns every file there into a serverless function,
  and more than 12 make the deployment fail

#### Scraping Module Structure
```
backend/scraper/
├── index.js       # Main exports + BASE_URL
├── cache.js       # Caching (in-memory or Redis)
├── fetcher.js     # HTTP fetching
└── parsers/
    ├── search.js  # Player search parsing
    ├── player.js  # Player info parsing
    ├── history.js # Rating history parsing
    ├── matches.js # Match results + H2H parsing
    └── event.js   # Event detail parsing
```

API Endpoints:
| Endpoint | Description |
|---|---|
| `GET /api/search?name=` | Search players (supports multi-token) |
| `GET /api/player/:id` | Player profile (name, rating, country, club) |
| `GET /api/player/:id/history` | Rating history with event progression |
| `GET /api/player/:id/matches` | Match results + head-to-head summary |
| `GET /api/event/:id?playerID=` | Event details (optional player filter) |
| `GET /api/player/:id/graph` | Rating graph image proxy |
| `GET /api/rankings?country=&gender=&months=` | Active players of a country by rating (`backend/rankings.ts`, cached 6 hours) |

### Frontend (Svelte 5 + Vite)
- **`src/App.svelte`** - Root layout, hash-based routing, language toggle
- **`src/pages/Search.svelte`** - Player search page
- **`src/pages/Player.svelte`** - Player profile with tabs (Overview, History, Matches, H2H)
- **`src/pages/Event.svelte`** - Event detail page
- **`src/pages/Compare.svelte`** - Player comparison: two players side by side (ratings, curves, common opponents), plus several players' records against the opponent
- **`src/components/`** - Reusable UI (RatingChart, HistoryTable, MatchTable, HeadToHead, PlayerPicker)
- **`src/lib/api.js`** - Fetch wrappers for all endpoints
- **`src/lib/i18n.js`** - EN/DE translations with localStorage persistence
- **`src/lib/router.js`** - Hash-based client-side router

### Routing
- `#/search` - Search page (default); other pages have the same search in the header (`HeaderSearch`).
  A query of digits only is looked up as a player ID
- `#/player/:id[/:tab]` - Player profile; `:tab` is `matches`, `history`, `season` or `h2h` (none = overview).
  Switching tabs uses `location.replace`, so Back leaves the profile instead of stepping through tabs
- `#/event/:eventId/:playerId` - Event detail with player context
- `#/event/:eventId` - All participants of an event
- `#/compare/:opponentId?players=<baseId>,<id>,…` - Comparison against one opponent; the first
  player is the pinned base. Adding/removing players rewrites the URL with `replaceState`
  (no `hashchange`), so `Compare.svelte` keeps the list locally and resyncs on route changes
- `#/rankings?country=AUT&gender=F&months=24` - Ranking of a country's active players. The filters
  are kept in the URL; `gender` and `months` (12 or 24) are optional

## Tech Stack
| Layer | Technology |
|---|---|
| Frontend | Svelte 5 (runes mode), Vite 6 |
| Charts | Chart.js + svelte-chartjs |
| Backend | Express 4, Cheerio, node-fetch |
| Linting | ESLint (flat config) + eslint-plugin-svelte |
| Deployment | Vercel (static frontend + serverless API) |
| CI/CD | GitHub Actions |

## Available Scripts
| Script | Description |
|---|---|
| `npm run dev` | Start Vite dev server (port 5173) |
| `npm run server` | Start Express API (port 3001) |
| `npm run dev:all` | Run both concurrently |
| `npm run build` | Build frontend to `dist/` |
| `npm run lint` | Run ESLint |
| `npm test` | Run the unit tests (`*.test.js`, `*.test.ts`) |
| `npm run smoke` | Playwright smoke test of the main flows (needs `dev:all` running) |
| `npm run preview` | Preview production build |

## Deployment
- **Vercel** hosts both static frontend and serverless API
- `vercel.json` disables GitHub auto-deploy; uses tagged releases instead
- **`ci.yml`** - Runs lint, typecheck, tests and build on every push/PR to main
- **`deploy.yml`** - Deploys to Vercel on `v*` tag push (e.g., `v1.2.0`)

## Key Conventions
- Svelte 5 runes mode (`$state`, `$effect`, `$derived`)
- Hash-based routing (no server-side routing needed)
- i18n via Svelte stores with EN/DE translations
- In-memory caching (5 min TTL) for scraped pages
- Show dates through `formatDate` (`src/lib/format.js`), never as the raw ISO string
- Peak and lowest rating only use settled ratings (`SETTLED_DEVIATION` in `src/lib/rating.js`)
- Cheerio selectors target `.Bordered` tables and `.Detailed` lists from Ratings Central HTML
- All scraping logic centralized in `backend/scraper/` module
- Many match scores are per-game points (`"8 6 -6 10"`), also winner-first: each number is the
  loser's points in a game, negative for a game the match winner lost. `parseGames` turns them
  into per-game scores from the viewed player's side, and `parseSets` falls back to it
- Wins/losses are coloured blue/orange (`--win`, `--loss` in `app.css`), never green/red, and always
  carry a W/L label or sign
- Ratings Central writes match scores **winner-first**, so a loss reads `3–1`
  from the winner's side; use `parseSets`/`formatScore` in `src/lib/utils.js`
  to get the viewed player's perspective
- Opponent links in match and event tables are in-page anchors (`#P<id>`), not
  `PlayerID=` query parameters; use `extractPlayerId` in `backend/scraper/parsers/util.ts`
- Ratings Central exposes no venue, host, or fixture data, so home/away splits
  are not derivable from this source
