import { chromium, webkit } from 'playwright-core';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { canonicalPaths, matchRoute, pathFor, titles } from '../src/lib/routes.js';
import { local, rooms, physicalRooms } from '../src/data/hotel.js';
import { todayInKas, shiftDay } from '../src/lib/booking.js';

assert.equal(rooms.length, 9);
assert.equal(physicalRooms.length, 18);
assert.equal(new Set(physicalRooms.map(room => room.number)).size, 18);
assert.equal(physicalRooms.find(room => room.number === 203).mappingStatus, 'assumed-needs-hms-verification');

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4175';
const artifacts = process.env.QA_ARTIFACTS || join(tmpdir(), 'lale-site-qa');
await mkdir(artifacts, { recursive: true });
const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const executablePath = process.env.CHROME_BIN || (existsSync(macChrome) ? macChrome : undefined);
const browser = process.env.QA_BROWSER === 'webkit'
  ? await webkit.launch({ headless: true })
  : await chromium.launch({ executablePath, headless: true });
const require = createRequire(import.meta.url);
const knownPaths = new Set(canonicalPaths);
try {
  const cases = [
    { width: 1440, height: 950 },
    { width: 900, height: 940 },
    { width: 390, height: 844 },
    { width: 320, height: 720 },
  ];
  for (const viewport of cases) {
    const page = await browser.newPage({ viewport, reducedMotion: viewport.width === 320 ? 'reduce' : 'no-preference' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.url().includes('/assets/') && response.status() >= 400) errors.push(response.status() + ' ' + response.url());
    });
    for (const route of canonicalPaths) {
      const result = await page.goto(base + route, { waitUntil: 'domcontentloaded' });
      assert.equal(result.status(), 200, route);
      assert.equal(await page.locator('h1').count(), 1, route);
      const matched = matchRoute(route);
      if (matched.page === 'room' || matched.page === 'post') {
        const parent = matched.page === 'room' ? 'rooms' : 'blog';
        const breadcrumb = page.locator('.breadcrumbs');
        assert.equal(await breadcrumb.locator('[aria-current="page"]').textContent(), local(matched.item.title, matched.locale), route);
        assert.equal(await breadcrumb.getByRole('link', { name: local(titles[parent], matched.locale), exact: true }).getAttribute('href'), pathFor(matched.locale, parent), route);
      }
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://lalehotelkas.com' + route);
      assert.equal(await page.locator('link[rel="alternate"][hreflang]').count(), 4);
      const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
      assert.ok(schema['@graph'].some(node => node['@type'] === 'Hotel' && node.telephone === '+90 242 836 10 74'));
      assert.ok(schema['@graph'].every(node => !['Offer', 'AggregateRating'].includes(node['@type'])));
      for (const href of await page.locator('a[href^="/"]').evaluateAll(links => links.map(link => new URL(link.href).pathname))) {
        assert.ok(knownPaths.has(href), route + ' → ' + href);
      }
      const audit = await page.evaluate(async () => {
        const broken = await Promise.all([...document.images].map(async img => {
          img.loading = 'eager';
          try { await img.decode(); return null; } catch { return img.currentSrc; }
        }));
        return { over: document.documentElement.scrollWidth > innerWidth, broken: broken.filter(Boolean) };
      });
      assert.deepEqual(audit, { over: false, broken: [] }, route + ' ' + viewport.width);
    }
    await page.goto(base + '/tr/');
    await page.locator('.hero-image img').evaluate(image => image.decode());
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(artifacts, 'home-' + viewport.width + '.png'), animations: 'disabled' });
    if (viewport.width <= 1040) {
      await page.getByRole('button', { name: 'Menü' }).click();
      await page.getByRole('dialog', { name: 'Menü' }).waitFor();
      await page.keyboard.press('Escape');
      assert.equal(await page.getByRole('dialog', { name: 'Menü' }).count(), 0);
    }
    await page.goto(base + '/tr/galeri/');
    await page.locator('.photo-open').first().click();
    await page.locator('.lightbox[open] img').evaluate(img => img.decode());
    await page.keyboard.press('ArrowRight');
    await page.locator('.lightbox[open] img').evaluate(img => img.decode());
    assert.match(await page.locator('.lightbox[open] .lightbox-controls').innerText(), /2\//);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.lightbox[open]').count(), 0);
    if (viewport.width === 1440 || viewport.width === 390) {
      for (const route of ['/tr/', '/en/rooms/', '/de/zimmer/superior-doppelzimmer-meerblick/', '/tr/galeri/', '/tr/iletisim/', '/tr/rezervasyon/']) {
        await page.goto(base + route);
        if (route.includes('rezervasyon')) await page.locator('.dates-field button').click();
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const violations = await page.evaluate(async () => {
          const result = await window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
          return result.violations.map(violation => [violation.id, violation.nodes.map(node => node.target)]);
        });
        assert.deepEqual(violations, [], route + ' at ' + viewport.width + 'px');
      }
      await page.goto(base + '/tr/');
      const slotBottom = await page.locator('.home-search-slot').evaluate(el => el.getBoundingClientRect().bottom + window.scrollY);
      await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), slotBottom + 200);
      await page.locator('.booking-docked').waitFor();
      await page.locator('.booking-docked .dates-field .search-control').click();
      await page.locator('.booking-docked .calendar-panel').waitFor();
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const dockedViolations = await page.evaluate(async () => {
        const result = await window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
        return result.violations.map(violation => [violation.id, violation.nodes.map(node => node.target)]);
      });
      assert.deepEqual(dockedViolations, [], 'docked booking bar on /tr/ at ' + viewport.width + 'px');
    }
    assert.deepEqual(errors, [], viewport.width + 'px');
    console.log(canonicalPaths.length + ' routes, images and gallery passed at ' + viewport.width + 'px');
    await page.close();
  }

  const today = todayInKas();
  for (const viewport of [cases[0], cases[2]]) {
    const heroCheck = await browser.newPage({ viewport });
    await heroCheck.goto(base + '/tr/');
    await heroCheck.locator('.hero-actions a').first().waitFor();
    const heroBounds = await heroCheck.evaluate(() => {
      const h1 = document.querySelector('.hero h1').getBoundingClientRect();
      const buttons = [...document.querySelectorAll('.hero-actions a')].map(el => el.getBoundingClientRect());
      return { vh: window.innerHeight, h1, buttons };
    });
    assert.ok(heroBounds.h1.top >= 0 && heroBounds.h1.bottom <= heroBounds.vh + 1, 'hero h1 out of first screen at ' + viewport.width);
    assert.equal(heroBounds.buttons.length, 2);
    for (const btn of heroBounds.buttons) {
      assert.ok(btn.top >= 0 && btn.bottom <= heroBounds.vh + 1, 'hero CTA out of first screen at ' + viewport.width + ': ' + JSON.stringify(btn));
    }
    assert.equal(await heroCheck.locator('.hero-wordmark').count(), 0);
    await heroCheck.close();
  }

  const scrollAuditPage = await browser.newPage({ viewport: cases[0], reducedMotion: 'no-preference' });
  await scrollAuditPage.goto(base + '/tr/', { waitUntil: 'networkidle' });
  await scrollAuditPage.locator('[data-scroll-watermark]').waitFor();
  assert.match(await scrollAuditPage.locator('[data-scroll-watermark]').textContent(), /LALE HOTEL KAŞ/);
  const watermarkStart = await scrollAuditPage.evaluate(() => {
    const tr = getComputedStyle(document.querySelector('[data-watermark-track]')).transform;
    return tr && tr !== 'none' ? new DOMMatrix(tr).m41 : 0;
  });
  await scrollAuditPage.evaluate(() => {
    const r = document.querySelector('[data-scroll-watermark]').getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top - 180, behavior: 'instant' });
  });
  await scrollAuditPage.waitForFunction(start => {
    const tr = getComputedStyle(document.querySelector('[data-watermark-track]')).transform;
    const tx = tr && tr !== 'none' ? new DOMMatrix(tr).m41 : 0;
    return tx < start - 20;
  }, watermarkStart);
  const traps = await scrollAuditPage.evaluate(() => {
    return [...document.querySelectorAll('*')].filter(el => {
      if (el === document.documentElement || el === document.body) return false;
      const cs = getComputedStyle(el);
      return (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1;
    }).map(el => el.tagName + '.' + el.className);
  });
  assert.deepEqual(traps, [], 'unexpected vertical scroll traps: ' + JSON.stringify(traps));
  await scrollAuditPage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await scrollAuditPage.mouse.move(720, 480);
  for (let i = 0; i < 60; i++) {
    const { before, maxScroll } = await scrollAuditPage.evaluate(() => ({
      before: window.scrollY,
      maxScroll: document.documentElement.scrollHeight - window.innerHeight,
    }));
    if (before >= maxScroll - 2) break;
    await scrollAuditPage.mouse.wheel(0, 320);
    await scrollAuditPage.waitForTimeout(35);
    const after = await scrollAuditPage.evaluate(() => window.scrollY);
    assert.ok(after > before, 'wheel scroll stalled at tick ' + i + ' y=' + before + ' -> ' + after);
  }
  const finalScroll = await scrollAuditPage.evaluate(() => ({
    y: window.scrollY,
    maxScroll: document.documentElement.scrollHeight - window.innerHeight,
    scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
  }));
  assert.equal(finalScroll.scrollBehavior, 'auto');
  assert.ok(finalScroll.y >= finalScroll.maxScroll - 5, 'did not reach page bottom via wheel: ' + JSON.stringify(finalScroll));
  await scrollAuditPage.close();
  console.log('Scroll watermark, zero-trap check, and continuous wheel scroll past #odalarimiz passed.');

  for (const sceneCfg of [{ viewport: cases[0], offset: 220, label: 'desktop 1440px' }, { viewport: cases[2], offset: 410, label: 'mobile 390px' }]) {
    const scenePage = await browser.newPage({ viewport: sceneCfg.viewport, reducedMotion: 'no-preference' });
    await scenePage.goto(base + '/tr/');
    await scenePage.locator('[data-day-scene][data-scroll-ready]').waitFor();
    const branch = scenePage.locator('.garden-transition');
    await branch.evaluate(el => window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - 680, behavior: 'instant' }));
    await scenePage.waitForFunction(() => document.querySelector('.garden-transition').style.getPropertyValue('--garden-y') !== '');
    const firstBranchY = await branch.evaluate(el => el.style.getPropertyValue('--garden-y'));
    await branch.evaluate(el => window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - 355, behavior: 'instant' }));
    await scenePage.waitForFunction(initial => document.querySelector('.garden-transition').style.getPropertyValue('--garden-y') !== initial, firstBranchY);
    await scenePage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    assert.equal(await scenePage.locator('.day-stage-visual').isVisible(), true, sceneCfg.label);
    assert.equal(await scenePage.locator('.day-step-photo').first().isVisible(), false, sceneCfg.label);
    assert.equal(await scenePage.locator('[data-day-step="0"]').getAttribute('data-active'), 'true', sceneCfg.label);
    await scenePage.evaluate(off => {
      const step1 = document.querySelector('[data-day-step="1"]');
      const r = step1.getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + r.top - off, behavior: 'instant' });
    }, sceneCfg.offset);
    await scenePage.waitForFunction(() => document.querySelector('[data-day-step="1"]')?.getAttribute('data-active') === 'true');
    const step1State = await scenePage.evaluate(() => ({
      clip1: getComputedStyle(document.querySelector('[data-day-frame="1"]')).clipPath,
      visualY: document.querySelector('.day-stage-visual').getBoundingClientRect().top,
      headerBottom: document.querySelector('.site-header').getBoundingClientRect().bottom,
      dockedTop: document.querySelector('.booking-docked')?.getBoundingClientRect().top ?? 0,
      dockedBottom: document.querySelector('.booking-docked')?.getBoundingClientRect().bottom ?? 0,
    }));
    assert.doesNotMatch(step1State.clip1, /^inset\(100%/);
    if (sceneCfg.viewport.width > 760) {
      assert.ok(step1State.visualY >= step1State.dockedBottom - 2, 'sticky stage overlapped docked bar: ' + JSON.stringify(step1State));
    } else {
      assert.ok(step1State.visualY >= step1State.headerBottom - 2, 'mobile sticky stage overlapped header: ' + JSON.stringify(step1State));
    }
    await scenePage.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const sceneAxe = await scenePage.evaluate(async () => {
      const result = await window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
      return result.violations.map(violation => [violation.id, violation.nodes.map(node => node.target)]);
    });
    assert.deepEqual(sceneAxe, [], 'day scene axe violations at ' + sceneCfg.label);
    await scenePage.evaluate(off => {
      const step2 = document.querySelector('[data-day-step="2"]');
      const r = step2.getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + r.top - off, behavior: 'instant' });
    }, sceneCfg.offset);
    await scenePage.waitForFunction(() => document.querySelector('[data-day-step="2"]')?.getAttribute('data-active') === 'true');
    const clip2Forward = await scenePage.locator('[data-day-frame="2"]').evaluate(el => getComputedStyle(el).clipPath);
    assert.doesNotMatch(clip2Forward, /^inset\(100%/);
    await scenePage.evaluate(() => {
      const step0 = document.querySelector('[data-day-step="0"]');
      const r = step0.getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + r.top - 450, behavior: 'instant' });
    });
    await scenePage.waitForFunction(() => document.querySelector('[data-day-step="0"]')?.getAttribute('data-active') === 'true');
    const clip2Reversed = await scenePage.locator('[data-day-frame="2"]').evaluate(el => getComputedStyle(el).clipPath);
    assert.match(clip2Reversed, /^inset\(100% 0% 0%( 0%)?\)$/);
    await scenePage.close();
  }

  for (const cfg of [{ viewport: cases[3], reducedMotion: 'reduce', label: 'mobile 320px reduced' }, { viewport: cases[0], reducedMotion: 'reduce', label: 'reduced-motion 1440px' }]) {
    const fallbackScene = await browser.newPage({ viewport: cfg.viewport, reducedMotion: cfg.reducedMotion });
    await fallbackScene.goto(base + '/tr/');
    assert.equal(await fallbackScene.locator('.day-stage-visual').isVisible(), false, cfg.label + ' should hide sticky stage');
    assert.equal(await fallbackScene.locator('.day-step-photo').count(), 3);
    for (let i = 0; i < 3; i++) {
      assert.equal(await fallbackScene.locator('.day-step-photo').nth(i).isVisible(), true, cfg.label + ' step photo ' + i);
    }
    assert.equal(await fallbackScene.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, cfg.label + ' overflow');
    await fallbackScene.close();
  }
  console.log('Hero first-screen, sticky storyboard (desktop + mobile 390px + reduced-motion) passed.');

  const desktopRooms = await browser.newPage({ viewport: cases[0], reducedMotion: 'no-preference' });
  await desktopRooms.goto(base + '/tr/');
  await desktopRooms.locator('[data-rooms-runway][data-scroll-active="true"]').waitFor();
  const runwayBounds = await desktopRooms.evaluate(() => {
    const el = document.querySelector('[data-rooms-runway]');
    const rect = el.getBoundingClientRect();
    const startY = window.scrollY + rect.top - 146;
    const travel = Math.max(0, el.offsetHeight - (window.innerHeight - 146));
    return { startY, travel };
  });
  assert.ok(runwayBounds.travel > 400, 'desktop rooms runway travel too small: ' + runwayBounds.travel);
  await desktopRooms.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), runwayBounds.startY + runwayBounds.travel * 0.6);
  await desktopRooms.waitForFunction(() => {
    const counter = document.querySelector('[data-rooms-counter]')?.textContent;
    const tr = getComputedStyle(document.querySelector('[data-rooms-track]')).transform;
    const tx = tr && tr !== 'none' ? new DOMMatrix(tr).m41 : 0;
    return counter && !counter.startsWith('01') && tx < -400;
  });
  const roomsMidState = await desktopRooms.evaluate(() => ({
    stickyTop: document.querySelector('.home-rooms-sticky').getBoundingClientRect().top,
    dockedBottom: document.querySelector('.booking-docked')?.getBoundingClientRect().bottom ?? 0,
    counter: document.querySelector('[data-rooms-counter]').textContent,
    tx: new DOMMatrix(getComputedStyle(document.querySelector('[data-rooms-track]')).transform).m41,
  }));
  assert.ok(roomsMidState.stickyTop >= roomsMidState.dockedBottom - 2, 'rooms sticky overlapped docked bar: ' + JSON.stringify(roomsMidState));
  assert.ok(roomsMidState.tx < -400, 'rooms track did not scroll horizontally: ' + JSON.stringify(roomsMidState));
  const cardPhotoFit = await desktopRooms.evaluate(() => {
    return [...document.querySelectorAll('[data-rooms-track] [data-room-card]')].every(card => {
      const cardRect = card.getBoundingClientRect();
      const boxRect = card.querySelector('.card-photo').getBoundingClientRect();
      const imgRect = card.querySelector('.card-photo img').getBoundingClientRect();
      return Math.abs(boxRect.width - cardRect.width) <= 2 && Math.abs(imgRect.width - cardRect.width) <= 2;
    });
  });
  assert.equal(cardPhotoFit, true, 'room card photo width did not fill card');
  await desktopRooms.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const roomsAxe = await desktopRooms.evaluate(async () => {
    const result = await window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    return result.violations.map(violation => [violation.id, violation.nodes.map(node => node.target)]);
  });
  assert.deepEqual(roomsAxe, [], 'desktop rooms runway axe violations');
  await desktopRooms.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), runwayBounds.startY + runwayBounds.travel);
  await desktopRooms.waitForFunction(() => document.querySelector('[data-rooms-counter]')?.textContent === '09 / 09');
  const lastRoomBox = await desktopRooms.evaluate(() => {
    const last = document.querySelector('[data-rooms-track] [data-room-card]:last-child').getBoundingClientRect();
    return { left: last.left, right: last.right, vw: window.innerWidth };
  });
  assert.ok(lastRoomBox.left >= 0 && lastRoomBox.right <= lastRoomBox.vw + 1, '9th card offscreen at end of runway: ' + JSON.stringify(lastRoomBox));
  await desktopRooms.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), Math.max(0, runwayBounds.startY - 220));
  await desktopRooms.waitForFunction(() => {
    const counter = document.querySelector('[data-rooms-counter]')?.textContent;
    const tr = getComputedStyle(document.querySelector('[data-rooms-track]')).transform;
    const tx = tr && tr !== 'none' ? new DOMMatrix(tr).m41 : 0;
    return counter === '01 / 09' && Math.abs(tx) < 5;
  });
  await desktopRooms.getByRole('button', { name: 'Sonraki oda' }).click();
  await desktopRooms.waitForFunction(minY => window.scrollY > minY, Math.max(0, runwayBounds.startY - 200));
  await desktopRooms.close();

  const reducedRooms = await browser.newPage({ viewport: cases[0], reducedMotion: 'reduce' });
  await reducedRooms.goto(base + '/tr/');
  assert.equal(await reducedRooms.locator('[data-rooms-runway][data-scroll-active="true"]').count(), 0);
  await reducedRooms.close();

  const mobileRooms = await browser.newPage({ viewport: cases[2], reducedMotion: 'no-preference' });
  await mobileRooms.goto(base + '/tr/');
  await mobileRooms.locator('[data-rooms-runway][data-scroll-active="true"]').waitFor();
  const mobileRunway = await mobileRooms.evaluate(() => {
    const el = document.querySelector('[data-rooms-runway]');
    const sticky = el.querySelector('.home-rooms-sticky');
    const stickyTop = parseFloat(getComputedStyle(sticky).top) || 68;
    const startY = window.scrollY + el.getBoundingClientRect().top - stickyTop;
    const travel = Math.max(0, el.offsetHeight - sticky.offsetHeight);
    return { startY, travel };
  });
  assert.ok(mobileRunway.travel > 300, 'mobile rooms runway travel too small: ' + mobileRunway.travel);
  await mobileRooms.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), mobileRunway.startY + mobileRunway.travel * 0.55);
  await mobileRooms.waitForFunction(() => {
    const counter = document.querySelector('[data-rooms-counter]')?.textContent;
    const tr = getComputedStyle(document.querySelector('[data-rooms-track]')).transform;
    const tx = tr && tr !== 'none' ? new DOMMatrix(tr).m41 : 0;
    return counter && !counter.startsWith('01') && tx < -300;
  });
  const mobileMid = await mobileRooms.evaluate(() => {
    const card = document.querySelector('[data-rooms-track] [data-room-card]').getBoundingClientRect();
    const header = document.querySelector('.site-header').getBoundingClientRect();
    const docked = document.querySelector('.booking-docked')?.getBoundingClientRect();
    return {
      headerBottom: header.bottom,
      cardTop: card.top,
      cardBottom: card.bottom,
      dockedTop: docked?.top ?? window.innerHeight,
    };
  });
  assert.ok(mobileMid.cardTop >= mobileMid.headerBottom - 2, 'mobile room card overlapped header: ' + JSON.stringify(mobileMid));
  assert.ok(mobileMid.cardBottom <= mobileMid.dockedTop + 2, 'mobile room card overlapped docked bar: ' + JSON.stringify(mobileMid));
  await mobileRooms.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const mobileRoomsAxe = await mobileRooms.evaluate(async () => {
    const result = await window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    return result.violations.map(violation => [violation.id, violation.nodes.map(node => node.target)]);
  });
  assert.deepEqual(mobileRoomsAxe, [], 'mobile rooms runway axe violations');
  await mobileRooms.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), mobileRunway.startY + mobileRunway.travel);
  await mobileRooms.waitForFunction(() => document.querySelector('[data-rooms-counter]')?.textContent === '09 / 09');
  const mobileLastCard = await mobileRooms.evaluate(() => {
    const last = document.querySelector('[data-rooms-track] [data-room-card]:last-child').getBoundingClientRect();
    return { left: last.left, right: last.right, vw: window.innerWidth };
  });
  assert.ok(mobileLastCard.left >= 0 && mobileLastCard.right <= mobileLastCard.vw + 1, 'mobile 9th card offscreen: ' + JSON.stringify(mobileLastCard));
  await mobileRooms.close();
  console.log('Desktop & Mobile 390px scroll-driven rooms runway passed.');

  for (const viewport of [cases[0], cases[2], cases[3]]) {
    const sticky = await browser.newPage({ viewport });
    await sticky.goto(base + '/tr/');
    assert.equal(await sticky.locator('.booking-docked').count(), 0);
    assert.equal(await sticky.locator('.mobile-booking').count(), 0);
    await sticky.locator('.home-search .dates-field .search-control').click();
    await sticky.locator('[data-date="' + today + '"]').click();
    const pickedText = await sticky.locator('.home-search .dates-field .search-control strong').textContent();
    await sticky.keyboard.press('Escape');
    const slotBottom = await sticky.locator('.home-search-slot').evaluate(el => el.getBoundingClientRect().bottom + window.scrollY);
    await sticky.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), slotBottom + 250);
    await sticky.locator('.booking-docked').waitFor();
    await sticky.locator('.booking-docked').evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
    const headerHeight = await sticky.locator('.site-header').evaluate(el => el.getBoundingClientRect().height);
    const box = await sticky.locator('.booking-docked').boundingBox();
    if (viewport.width > 760) {
      assert.ok(Math.abs(box.y - headerHeight) <= 2, 'desktop docked y=' + box.y + ' header=' + headerHeight);
    } else {
      assert.ok(box.y + box.height <= viewport.height + 1, 'mobile docked bottom=' + (box.y + box.height) + ' at ' + viewport.width);
    }
    assert.equal(await sticky.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'sticky overflow at ' + viewport.width);
    assert.equal(await sticky.locator('.booking-docked .dates-field .search-control strong').textContent(), pickedText);
    await sticky.locator('.booking-docked .dates-field .search-control').click();
    await sticky.locator('.booking-docked .calendar-panel').waitFor();
    await sticky.locator('.booking-docked .calendar-panel').evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
    const calendar = await sticky.locator('.booking-docked .calendar-panel').boundingBox();
    assert.ok(
      calendar.x >= 0 && calendar.x + calendar.width <= viewport.width + 1 &&
      calendar.y >= 0 && calendar.y + calendar.height <= viewport.height + 1,
      'calendar bounds ' + JSON.stringify(calendar) + ' at ' + viewport.width
    );
    await sticky.keyboard.press('Escape');
    await sticky.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await sticky.waitForFunction(() => !document.querySelector('.booking-docked'));
    await sticky.close();
  }
  console.log('Sticky home booking bar passed at 1440px, 390px and 320px');

  const flow = [
    { locale: 'tr', route: '/tr/', booking: '/tr/rezervasyon/', verify: 'Müsaitliği kontrol et' },
    { locale: 'en', route: '/en/', booking: '/en/booking/', verify: 'Check availability' },
    { locale: 'de', route: '/de/', booking: '/de/buchung/', verify: 'Verfügbarkeit prüfen' },
  ];
  const start = shiftDay(today, 1);
  const end = shiftDay(start, 3);
  for (const [index, labels] of flow.entries()) {
    const viewport = cases[index === 0 ? 0 : index === 1 ? 2 : 3];
    const page = await browser.newPage({ viewport, reducedMotion: index === 2 ? 'reduce' : 'no-preference' });
    await page.goto(base + labels.route);
    await page.locator('.dates-field .search-control').click();
    await page.locator('[data-date="' + today + '"]').waitFor();
    assert.equal(await page.locator('.calendar-month-1').isVisible(), viewport.width > 670);
    const active = await page.evaluate(() => document.activeElement.dataset.date);
    assert.equal(active, today);
    if (today.slice(-2) !== '01') assert.equal(await page.locator('[data-date="' + shiftDay(today, -1) + '"]').getAttribute('aria-disabled'), 'true');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.date), start);
    await page.keyboard.press('Enter');
    if (!(await page.locator('[data-date="' + end + '"]').isVisible())) await page.locator('.calendar-heading button').last().click();
    await page.locator('[data-date="' + end + '"]').click();
    await page.locator('.guests-panel').waitFor();
    await page.locator('.guest-row').last().locator('button').last().click();
    const multiRoom = index !== 1;
    if (multiRoom) {
      const moreAdults = page.locator('.guest-row').first().locator('button').last();
      for (let guestCount = 3; guestCount < 6; guestCount++) await moreAdults.click();
      assert.equal(await moreAdults.isDisabled(), true);
    }
    await page.locator('.age-field input').fill('7');
    if (multiRoom) {
      await page.locator('.guests-panel .button').click();
    } else {
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.guests-panel').count(), 0);
      await page.getByRole('button', { name: labels.verify }).click();
    }
    await page.waitForURL('**' + labels.booking + '?search=1');
    await page.locator('.booking-demo-banner').waitFor();
    await page.locator('.room-choice').first().waitFor();
    assert.match(await page.locator('.stay-summary').innerText(), /3 (gece|nights|Nächte)/);
    assert.equal(await page.locator('.room-choices').count(), multiRoom ? 2 : 1);
    assert.ok((await page.locator('.soldout-demo-section .soldout-card').count()) >= 1, 'expected demo sold-out category on default window');
    await page.locator('.room-choice').first().click();
    const continueBtn = page.locator('.booking-continue');
    const handoff = page.locator('.booking-handoff a.whatsapp-handoff');
    if (multiRoom) {
      assert.equal(await continueBtn.count(), 0);
      const second = page.locator('.room-choices').nth(1).locator('.room-choice');
      await second.nth(index === 0 ? 1 : 0).click();
      assert.equal(await page.locator('.summary-room').count(), 2);
    } else {
      assert.equal(await page.locator('.summary-room').count(), 1);
    }
    await continueBtn.waitFor();
    await handoff.waitFor();
    const href = await handoff.getAttribute('href');
    assert.ok(href?.startsWith('https://wa.me/'), href);
    assert.ok((await page.locator('.summary-total-final').textContent())?.trim().length > 0);
    if (index < 2) {
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const step1Axe = await page.evaluate(async () => {
        const result = await window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
        return result.violations.map(violation => [violation.id, violation.nodes.map(node => node.target)]);
      });
      assert.deepEqual(step1Axe, [], labels.booking + ' Step 1 axe violations at ' + viewport.width);
    }
    await page.screenshot({ path: join(artifacts, 'booking-' + viewport.width + '.png') });

    await continueBtn.click();
    await page.locator('input[name="guestName"]').waitFor();
    await page.locator('input[name="guestName"]').fill('Ayse Yilmaz');
    await page.locator('input[name="guestEmail"]').fill('ayse@example.com');
    await page.locator('input[name="guestPhone"]').fill('+90 532 000 00 00');
    if (index === 0) {
      await page.locator('.payment-option input[value="card"]').click();
      await page.locator('.demo-autofill-btn').click();
      assert.ok((await page.locator('input[name="cardNumber"]').inputValue()).includes('4543'));
    }
    await page.locator('.terms-check input[type="checkbox"]').check();
    if (index === 0) {
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const step2Axe = await page.evaluate(async () => {
        const result = await window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
        return result.violations.map(violation => [violation.id, violation.nodes.map(node => node.target)]);
      });
      assert.deepEqual(step2Axe, [], labels.booking + ' Step 2 axe violations at ' + viewport.width);
    }
    await page.locator('.booking-submit-demo').click();
    await page.locator('.booking-confirmed').waitFor();
    const demoCode = (await page.locator('.confirmed-code').textContent())?.trim();
    assert.match(demoCode, /^DEMO-LALE-\d{4}-\d{4}$/, 'unexpected demo code: ' + demoCode);
    const confirmWaHref = await page.locator('.confirmed-actions a').getAttribute('href');
    assert.ok(confirmWaHref?.startsWith('https://wa.me/'), confirmWaHref);
    if (index === 0) {
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const step3Axe = await page.evaluate(async () => {
        const result = await window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
        return result.violations.map(violation => [violation.id, violation.nodes.map(node => node.target)]);
      });
      assert.deepEqual(step3Axe, [], labels.booking + ' Step 3 axe violations at ' + viewport.width);
    }
    console.log(labels.booking + ' Awwwards demo booking (all steps + WCAG) passed at ' + viewport.width + 'px');
    await page.close();
  }

  const roomPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await roomPage.goto(base + '/tr/odalar/superior-deniz-manzarali-iki-kisilik/');
  await roomPage.locator('.room-date-search .dates-field .search-control').click();
  await roomPage.locator('.room-date-search .calendar-panel').waitFor();
  const roomCalendar = await roomPage.locator('.room-date-search .calendar-panel').boundingBox();
  assert.ok(roomCalendar.x >= 0 && roomCalendar.x + roomCalendar.width <= 391, 'room calendar bounds ' + JSON.stringify(roomCalendar));
  await roomPage.locator('.room-date-search [data-date="' + today + '"]').click();
  const roomEnd = shiftDay(today, 2);
  if (!(await roomPage.locator('.room-date-search [data-date="' + roomEnd + '"]').isVisible())) {
    await roomPage.locator('.room-date-search .calendar-heading button').last().click();
  }
  await roomPage.locator('.room-date-search [data-date="' + roomEnd + '"]').click();
  await roomPage.keyboard.press('Escape');
  await roomPage.locator('.room-date-search .search-submit').click();
  await roomPage.waitForURL('**/tr/rezervasyon/?search=1&room=sea-islands');
  await roomPage.locator('.room-results').waitFor();
  assert.equal(await roomPage.locator('.room-choices input[type="radio"]:checked').inputValue(), 'sea-islands');
  assert.match(await roomPage.locator('.stay-summary').innerText(), /Superior Deniz Manzaralı İki Kişilik/);
  await roomPage.close();
  console.log('Room detail date-selection handoff passed at 390px');

  const compactDesktopRooms = await browser.newPage({ viewport: cases[1], reducedMotion: 'no-preference' });
  await compactDesktopRooms.goto(base + '/tr/');
  await compactDesktopRooms.locator('[data-rooms-runway][data-scroll-active="true"]').waitFor();
  const compactRoomBox = await compactDesktopRooms.evaluate(() => {
    const sticky = document.querySelector('.home-rooms-sticky').getBoundingClientRect();
    const card = document.querySelector('[data-rooms-track] [data-room-card]').getBoundingClientRect();
    return { stickyTop: sticky.top, stickyBottom: sticky.bottom, cardTop: card.top, cardBottom: card.bottom };
  });
  assert.ok(compactRoomBox.cardTop >= compactRoomBox.stickyTop - 2 && compactRoomBox.cardBottom <= compactRoomBox.stickyBottom + 2, '900px runway card clipped: ' + JSON.stringify(compactRoomBox));
  await compactDesktopRooms.evaluate(() => document.querySelector('.home-guide')?.scrollIntoView({ behavior: 'instant', block: 'center' }));
  await compactDesktopRooms.evaluate(() => document.querySelector('.location-strip')?.scrollIntoView({ behavior: 'instant', block: 'center' }));
  await compactDesktopRooms.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const lowerAxe = await compactDesktopRooms.evaluate(async () => {
    const result = await window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    return result.violations.map(violation => [violation.id, violation.nodes.map(node => node.target)]);
  });
  assert.deepEqual(lowerAxe, [], 'lower-page scroll sections axe violations');
  await compactDesktopRooms.close();

  const carousel = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await carousel.goto(base + '/tr/');
  const rail = carousel.locator('.room-rail');
  assert.equal(await rail.locator('.room-card').count(), 9);
  assert.equal(await carousel.locator('.breakfast-photos img').count(), 3);
  await rail.scrollIntoViewIfNeeded();
  assert.equal(await carousel.getByRole('button', { name: /Kaydırmayı (başlat|durdur)/ }).count(), 0);
  await carousel.getByRole('button', { name: 'Sonraki oda' }).click();
  await carousel.waitForFunction(() => document.querySelector('.room-rail').scrollLeft > 0);
  await carousel.close();

  const noJs = await browser.newPage({ javaScriptEnabled: false });
  await noJs.goto(base + '/de/zimmer/superior-doppelzimmer-meerblick/');
  assert.equal(await noJs.locator('h1').textContent(), 'Superior Doppelzimmer mit Meerblick');
  await noJs.close();
  const page = await browser.newPage();
  await page.goto(base + '/tr/blog/');
  await page.locator('input[type=search]').fill('kekova');
  assert.equal(await page.locator('.journal-card').count(), 1);
  await page.locator('.journal-card h2 a').click();
  await page.waitForURL('**/tr/blog/kekova-tekne-rotasi/');
  await page.goto(base + '/tr/iletisim/');
  await page.locator('input[name=name]').fill('Ayse Yilmaz');
  await page.locator('input[name=email]').fill('ayse@example.com');
  await page.locator('textarea[name=message]').fill('Konaklama bilgisi');
  await page.getByRole('button', { name: 'Mesaj Gönder' }).click();
  await page.locator('.surface-form [role=status]').waitFor();
  assert.equal(await page.locator('.surface-form [role=status] a[href^="mailto:info@lalehotelkas.com"]').count(), 1);
  await page.locator('.between-us-form textarea').fill('Kahvaltı çok güzeldi.');
  await page.getByRole('button', { name: 'Sessizce Bize İlet' }).click();
  await page.locator('.between-us-form p[role=status]').waitFor();
  const response = await page.request.get(base + '/odalar', { maxRedirects: 0 });
  assert.equal(response.status(), 301);
  assert.equal(response.headers().location, '/tr/odalar/');
  const legacyRoom = await page.request.get(base + '/de/zimmer/meer-und-inselblick/', { maxRedirects: 0 });
  assert.equal(legacyRoom.status(), 301);
  assert.equal(legacyRoom.headers().location, '/de/zimmer/superior-doppelzimmer-meerblick/');
  assert.equal((await page.goto(base + '/en/does-not-exist/')).status(), 404);
  assert.equal(await page.locator('h1').textContent(), 'Page not found');
  assert.equal(await page.locator('.breadcrumbs [aria-current="page"]').textContent(), 'Page not found');
  console.log('No-JS HTML, article search, contact form, legacy redirect and localized 404 passed.');

  const fallback = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await fallback.route('**/assets/photos/kas-kiyi-drone*.webp', route => route.fulfill({ status: 404, body: '' }));
  await fallback.goto(base + '/tr/');
  await fallback.waitForFunction(() => {
    const photo = document.querySelector('.hero-image img');
    return photo?.currentSrc.endsWith('.jpg') && photo.naturalWidth > 0;
  });
  await fallback.route('**/assets/hotel/kas-kiyi-drone.jpg', route => route.fulfill({ status: 404, body: '' }));
  await fallback.reload();
  await fallback.locator('.hero-image.photo-fallback').waitFor();
  await fallback.close();
  console.log('WebP → JPEG → accessible fallback passed.');
  console.log('Screenshots: ' + artifacts);
} finally {
  await browser.close();
}
