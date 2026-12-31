// Run with `node scripts/player-picker.mjs` while `npm run dev` is up.
// Mocking the API keeps this independent of Ratings Central and the backend.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BASE = new URL(process.env.SMOKE_BASE || 'http://localhost:5173').origin;
const found = { id: '3', name: 'Sam Sample', rating: '1600' };

const browser = await chromium.launch();
try {
  for (const width of [1280, 390]) {
    const mobile = width === 390;
    const page = await browser.newPage({ viewport: { width, height: 800 }, hasTouch: mobile });
    const press = (target, options) => mobile ? target.tap(options) : target.click(options);
    page.setDefaultTimeout(5000);
    await page.route('**/*', route => {
      const { origin, pathname } = new URL(route.request().url());
      if (origin !== BASE) return route.abort();
      if (pathname === '/api/search') return route.fulfill({ json: [found] });
      if (pathname.endsWith('/history')) return route.fulfill({ json: [] });
      if (pathname.endsWith('/matches')) return route.fulfill({ json: { matches: [], headToHead: [] } });
      if (pathname.startsWith('/api/player/')) {
        const id = pathname.split('/').pop();
        return route.fulfill({ json: id === found.id ? found : { id, name: `Player ${id}`, rating: '1500' } });
      }
      return route.continue();
    });

    async function checkOutsideClick(selector) {
      const picker = page.locator(selector);
      const input = picker.locator('input');
      const result = picker.locator('.picker-results button');
      await input.fill('Sam');
      await result.waitFor();
      await press(page.locator('.footer'), { position: { x: 10, y: 10 } });
      await result.waitFor({ state: 'hidden' });
      assert.equal(await input.inputValue(), 'Sam');
      await input.focus();
      await result.waitFor();
      await input.press('Shift+Tab');
      await result.waitFor({ state: 'hidden' });
    }

    await page.goto(`${BASE}/#/player/1`);
    if (mobile) await page.locator('.header-search-toggle').tap();
    else await page.locator('.lang-toggle').click();
    await checkOutsideClick('.header-search');
    const input = page.locator('.header-search input');
    const result = page.locator('.header-search .picker-results button');
    await input.focus();
    await result.waitFor();
    await press(page.locator('[data-tab="season"]'));
    await page.waitForURL('**/#/player/1/season');
    await result.waitFor({ state: 'hidden' });

    // Change the route without moving focus or pressing anywhere outside.
    await input.focus();
    await result.waitFor();
    await page.evaluate(() => { window.location.hash = '/player/1/h2h'; });
    await result.waitFor({ state: 'hidden' });
    await checkOutsideClick('.h2h-search');
    await page.evaluate(() => { window.location.hash = '/compare/2?players=1'; });
    await checkOutsideClick('.compare-add');
    await input.focus();
    await result.waitFor();
    await page.goBack();
    await result.waitFor({ state: 'hidden' });

    await press(input);
    await result.waitFor();
    await input.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForURL('**/#/player/3');
    await page.close();
    console.log(`Player picker passed at ${width}px`);
  }
} finally {
  await browser.close();
}
