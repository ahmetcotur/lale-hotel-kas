import { chromium, webkit } from 'playwright-core';
import assert from 'node:assert/strict';

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4175';
const runWebKit = process.env.QA_BROWSER === 'webkit';
const browser = await (runWebKit ? webkit : chromium).launch({
  ...(runWebKit ? { executablePath: process.env.WEBKIT_BIN } : { executablePath: process.env.CHROME_BIN }),
  headless: true,
});
try {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 950 }]) {
    const mobile = viewport.width < 500;
    const page = await browser.newPage({ viewport, deviceScaleFactor: mobile ? 3 : 1, isMobile: mobile, hasTouch: mobile });
    const requested = [];
    page.on('response', res => { if (res.status() === 200) requested.push(res.url()); });
    const response = await page.goto(base + '/tr/');
    assert.equal(response.status(), 200);
    const hero = page.locator('.hero .hero-image img');
    await hero.evaluate(img => img.decode());
    assert.match(await hero.evaluate(img => img.currentSrc), /kas-kiyi-drone-fast-(800|1280|1920)\.webp$/);
    assert.equal(await page.locator('link[rel="preload"][imagesrcset*="kas-kiyi-drone-fast"]').count(), 1);
    assert.ok(!requested.some(url => /kas-kiyi-drone\.jpg|lale-hotel-kas-v2\.png/.test(url)));
    const search = page.locator('.home-search .dates-field .search-control');
    await search.click();
    await page.locator('.home-search .calendar-panel').waitFor();
    await page.keyboard.press('Escape');
    const runway = page.locator('.home-rooms[data-scroll-active="true"]');
    await runway.waitFor({ state: 'attached' });
    const offset = await runway.evaluate(el => el.getBoundingClientRect().top + scrollY);
    await page.evaluate(y => scrollTo(9999, y), offset + 600);
    await page.waitForFunction(() => document.querySelector('.room-rail-track')?.getBoundingClientRect().left < -10);
    const sideScroll = await page.evaluate(() => [scrollX, document.documentElement.scrollWidth - document.documentElement.clientWidth]);
    assert.deepEqual(sideScroll, [0, 0]);
    await page.close();
  }
  console.log('Home: responsive cover, early preload, calendar, room runway and page-width checks passed.');
} finally {
  await browser.close();
}
