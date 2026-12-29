/**
 * Browser smoke test for the local dev server.
 *
 * Walks the main flows (search → player → tabs → event) against live data and
 * reports anything that looks broken: console errors, dead links, missing or
 * malformed values. Run with `npm run smoke` while `npm run dev:all` is up.
 */
import { chromium } from 'playwright';

const BASE = process.env.SMOKE_BASE || 'http://localhost:5173';
const PLAYER = '156683';

const failures = [];
const notes = [];
function check(label, ok, detail = '') {
  if (ok) notes.push(`  ok   ${label}`);
  else failures.push(`  FAIL ${label}${detail ? ` — ${detail}` : ''}`);
}

/** Run a group of checks; a thrown error fails the group instead of the run. */
async function step(label, fn) {
  try {
    await fn();
  } catch (e) {
    failures.push(`  FAIL ${label} — ${String(e.message || e).split('\n')[0]}`);
  }
}

// Tabs are labelled in the active language, so address them by position.
const TAB = { overview: 'overview', season: 'season', history: 'history', matches: 'matches', h2h: 'h2h' };
const tab = key => `.tabs a[data-tab="${key}"]`;

const browser = await chromium.launch();
const page = await browser.newPage();

const consoleErrors = [];
// The unknown-player step deliberately provokes a 404; ignore errors from it.
let expectingErrors = false;
page.on('console', m => {
  if (m.type() === 'error' && !expectingErrors) consoleErrors.push(m.text());
});
page.on('pageerror', e => {
  if (!expectingErrors) consoleErrors.push(`pageerror: ${e.message}`);
});

// --- Search ---
await step('search', async () => {
  await page.goto(`${BASE}/#/search`);
  await page.fill('.search-box input', 'Oraze Fabian');
  await page.click('.search-box button');
  await page.waitForSelector('a.result-row', { timeout: 30000 });
  const rows = await page.locator('a.result-row').count();
  check('search returns results', rows > 0, `${rows} rows`);
  check('search query is in the URL', page.url().includes('q=Oraze'), page.url());
});

// --- Reload keeps the query (iteration 2 fix) ---
await step('reload', async () => {
  await page.reload();
  await page.waitForSelector('a.result-row', { timeout: 30000 });
  const inputAfterReload = await page.inputValue('.search-box input');
  check('query survives reload', inputAfterReload === 'Oraze Fabian', `got "${inputAfterReload}"`);
});

// --- Navigate to player, then Back ---
await step('back-navigation', async () => {
  await page.click('a.result-row');
  await page.waitForSelector('.player-header h1', { timeout: 30000 });
  const name = await page.textContent('.player-header h1');
  check('player page loads', /Oraze/.test(name || ''), name || '');

  await page.goBack();
  await page.waitForSelector('a.result-row', { timeout: 30000 });
  const backRows = await page.locator('a.result-row').count();
  check('Back restores search results', backRows > 0, `${backRows} rows`);
});

// --- Player tabs ---
await step('player tabs', async () => {
  await page.goto(`${BASE}/#/player/${PLAYER}`);
  await page.waitForSelector('.player-header h1', { timeout: 30000 });

  const rating = await page.textContent('.big-rating');
  check('rating renders with deviation', /\d+±\d+/.test(rating || ''), rating || '');

  // Matches tab: opponent links (iteration 1 fix) and score orientation
  await page.click(tab(TAB.matches));
  // The overview has match rows too; the filters exist on this tab only.
  await page.waitForSelector('.match-controls', { timeout: 30000 });
  await page.waitForSelector('.match-row', { timeout: 30000 });
  check('matches tab is in the URL', page.url().endsWith(`/player/${PLAYER}/matches`), page.url());
  const oppLinks = await page.locator('.opponent-cell a').count();
  check('opponent names are links', oppLinks > 0, `${oppLinks} links`);
  const eventLinks = await page.locator('.date-cell a').count();
  check('match dates link to events', eventLinks > 0, `${eventLinks} links`);

  const lossScores = await page.locator('.match-row.loss .score-cell').allTextContents();
  const badLoss = lossScores.filter(s => {
    const [a, b] = s.split(/[–-]/).map(Number);
    return !isNaN(a) && !isNaN(b) && a > b;
  });
  check('losses show player-perspective scores', badLoss.length === 0, `${badLoss.length} losses still winner-first: ${badLoss.slice(0,3)}`);

  // Season tab: tiles, and a rating change that matches the ratings next to it
  await page.click(tab(TAB.season));
  await page.waitForSelector('.season-tiles', { timeout: 30000 });
  const splitCount = await page.locator('[data-tile="stronger"], [data-tile="weaker"]').count();
  check('opponent-strength split renders', splitCount === 2, `${splitCount} items`);
  const setsText = await page.locator('[data-tile="sets"] .kpi-value').textContent();
  check('season sets render', /^\d+:\d+$/.test(setsText || ''), setsText || '');
  const changeText = (await page.locator('[data-tile="rating"] .kpi-value').textContent()) || '';
  const spanText = (await page.locator('[data-tile="rating"] .kpi-sub').first().textContent()) || '';
  const [from, to] = spanText.split('→').map(Number);
  check('season rating change equals end minus start',
    Number(changeText.replace('−', '-').replace('±', '')) === to - from, `${changeText} (${spanText})`);
});

// --- Event page ---
await step('event page', async () => {
  await page.goto(`${BASE}/#/player/${PLAYER}`);
  await page.waitForSelector('.player-header h1', { timeout: 30000 });
  await page.click(tab(TAB.history));
  await page.waitForSelector('.event-link', { timeout: 30000 });
  await page.click('.event-link');
  await page.waitForSelector('.event-player-card', { timeout: 30000 });

  const initial = await page.textContent('.event-player-card .event-stat:nth-child(1) .event-stat-value');
  check('event initial rating is not truncated', /^\d{3,4}±\d+$/.test((initial || '').trim()), initial || '');
  const evtOppLinks = await page.locator('.event-table .player-link').count();
  check('event opponents are links', evtOppLinks > 0, `${evtOppLinks} links`);
});

// --- Unknown player shows a friendly error (iteration 1 fix) ---
// --- A deep-linked event must not send the user out of the app ---
await step('deep-linked back button', async () => {
  const fresh = await browser.newPage();
  try {
    await fresh.goto(`${BASE}/#/event/60476/${PLAYER}`);
    await fresh.waitForSelector('.event-player-card', { timeout: 30000 });
    await fresh.click('.back-btn');
    await fresh.waitForTimeout(1500);
    check('Back from a shared event link stays in the app',
      fresh.url().includes(`#/player/${PLAYER}`), fresh.url());
  } finally {
    await fresh.close();
  }
});

// --- Short queries explain themselves ---
await step('short query hint', async () => {
  await page.goto(`${BASE}/#/search`);
  await page.waitForSelector('.search-box input', { timeout: 30000 });
  await page.fill('.search-box input', 'a');
  await page.waitForTimeout(400);
  const hint = await page.textContent('.hint').catch(() => '');
  check('a one-character query explains the minimum', !!hint && hint.trim().length > 0, String(hint));
  check('search button is disabled below the minimum',
    await page.locator('.search-box button').isDisabled());
});

// --- Keyboard accessibility ---
await step('keyboard access', async () => {
  await page.goto(`${BASE}/#/search?q=Oraze`);
  await page.waitForSelector('a.result-row', { timeout: 30000 });
  const nameLinks = await page.locator('a.result-row[href^="#/player/"]').count();
  check('search results are reachable as links', nameLinks > 0, `${nameLinks} links`);

  // Each whole result row is the link, so Enter on a focused row opens the player.
  await page.locator('a.result-row').first().focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('.player-header h1', { timeout: 30000 });
  check('Enter on a result row opens the player', page.url().includes('#/player/'), page.url());

  await page.goto(`${BASE}/#/player/${PLAYER}`);
  await page.waitForSelector('.player-header h1', { timeout: 30000 });
  await page.click(tab(TAB.h2h));
  await page.waitForSelector('.h2h-section tbody tr', { timeout: 30000 });

  const sortButtons = await page.locator('.h2h-section th button.sortable').count();
  check('sort headers are buttons', sortButtons === 5, `${sortButtons} buttons`);

  // Sorting via the keyboard must actually reorder the table.
  const firstBefore = await page.textContent('.h2h-section tbody tr:first-child .opponent-cell');
  await page.locator('.h2h-section th button.sortable').first().press('Enter');
  await page.waitForTimeout(300);
  const firstAfter = await page.textContent('.h2h-section tbody tr:first-child .opponent-cell');
  check('keyboard sorting reorders the table', firstBefore !== firstAfter, `${firstBefore} -> ${firstAfter}`);

  const ariaSort = await page.locator('.h2h-section th').first().getAttribute('aria-sort');
  check('sorted column exposes aria-sort', ariaSort && ariaSort !== 'none', String(ariaSort));
  const names = (await page.locator('.h2h-section tbody tr .opponent-cell').allTextContents()).map((n) => n.trim());
  const sortedAsc = [...names].sort((x, y) => x.localeCompare(y));
  check('first tap on the opponent column sorts A to Z', names.join('|') === sortedAsc.join('|'), names.slice(0, 3).join(', '));
});

// --- Head-to-head comparison page ---
await step('comparison page', async () => {
  await page.goto(`${BASE}/#/player/${PLAYER}`);
  await page.waitForSelector('.player-header h1', { timeout: 30000 });
  await page.click(tab(TAB.h2h));
  await page.waitForSelector('.h2h-section tbody tr', { timeout: 30000 });

  const firstRow = page.locator('.h2h-section tbody tr').first();
  const h2hWins = Number(await firstRow.locator('.wins-cell').textContent());
  const h2hLosses = Number(await firstRow.locator('.losses-cell').textContent());
  await firstRow.locator('.opponent-cell a').click();

  await page.waitForSelector('.compare-table tbody tr .wins-cell, .compare-table .row-note', { timeout: 30000 });
  check('opponent link opens the comparison', /#\/compare\/\d+\?players=156683$/.test(page.url()), page.url());
  const base = page.locator('.compare-table tbody tr.base-row');
  const wins = Number(await base.locator('.wins-cell').textContent());
  const losses = Number(await base.locator('.losses-cell').textContent());
  check('comparison record matches the H2H row', wins === h2hWins && losses === h2hLosses,
    `H2H ${h2hWins}-${h2hLosses}, comparison ${wins}-${losses}`);
  check('base player cannot be removed', (await base.locator('.remove-btn').count()) === 0);
  const listed = await page.locator('.compare-matches').first().locator('.match-row').count();
  check('match list shows every match', listed === wins + losses, `${listed} rows`);

  await page.waitForSelector('.compare-chart canvas', { timeout: 30000 });
  check('both players are shown side by side', (await page.locator('.compare-side .big-rating').count()) === 2);

  // Add another player through the search box, then remove them again.
  await page.fill('.compare-add .player-picker input', 'Oraze');
  await page.waitForSelector('.picker-results button', { timeout: 30000 });
  await page.locator('.picker-results button').first().click();
  await page.waitForFunction(() => document.querySelectorAll('.compare-table tbody tr').length === 2);
  check('added player is in the URL', /players=156683,\d+$/.test(page.url()), page.url());

  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('.compare-table tbody tr').length === 2, null, { timeout: 30000 });
  check('comparison survives reload', true);

  await page.locator('.compare-table .remove-btn').first().click();
  await page.waitForFunction(() => document.querySelectorAll('.compare-table tbody tr').length === 1);
  check('removed player leaves the URL', /players=156683$/.test(page.url()), page.url());

  await page.click('.back-btn');
  await page.waitForSelector('.player-header h1', { timeout: 30000 });
  check('Back returns to the player page', page.url().endsWith(`#/player/${PLAYER}`), page.url());

  // Searching from the H2H tab opens a comparison against any player.
  await page.click(tab(TAB.h2h));
  await page.fill('.h2h-search .player-picker input', 'Oraze Kasimir');
  await page.waitForSelector('.picker-results button', { timeout: 30000 });
  await page.locator('.picker-results button').first().click();
  await page.waitForSelector('.compare-table tbody tr', { timeout: 30000 });
  check('H2H search opens a comparison', /#\/compare\/\d+\?players=156683$/.test(page.url()), page.url());
});

expectingErrors = true;
await step('unknown player', async () => {
  await page.goto(`${BASE}/#/player/99999999`);
  await page.waitForSelector('.error, .player-header', { timeout: 30000 });
  const errText = (await page.textContent('.error').catch(() => '')) || '';
  check('unknown player shows a clean error', /not found|nicht gefunden/i.test(errText) && !errText.includes('http'), errText);
});

expectingErrors = false;

check('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 4).join(' | '));

await browser.close();

console.log(notes.join('\n'));
if (failures.length) {
  console.log('\n' + failures.join('\n'));
  console.log(`\n${failures.length} failing check(s)`);
  process.exit(1);
}
console.log(`\nAll ${notes.length} checks passed`);
