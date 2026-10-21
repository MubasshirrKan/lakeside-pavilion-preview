import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { previewServer } from './serve-preview.mjs';

const server = previewServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  const channel = process.env.BROWSER_CHANNEL || (existsSync('/Applications/Microsoft Edge.app') ? 'msedge' : undefined);
  browser = await chromium.launch({ channel, headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await context.route('**/*', route => {
    const url = route.request().url();
    return url.startsWith(origin) || /^(data:|blob:)/.test(url) ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  const errors = [], failures = [], api = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) failures.push({url: r.url(), status: r.status()}); });
  page.on('request', r => { if (new URL(r.url()).pathname.startsWith('/api/')) api.push(r.url()); });
  await page.goto(origin + '/', { waitUntil: 'load' });
  assert.equal(await page.locator('[data-missing]').count(), 0);
  const start = await page.locator('[data-platform="register"]').first().getAttribute('href');
  assert.equal(new URL(start).pathname, '/app/');
  assert.equal(new URL(start).searchParams.get('as'), 'investor');
  assert.equal(new URL(await page.locator('[data-viewer-link]').first().getAttribute('href')).pathname, '/viewer/');
  console.log('PASS landing, image slots, portal and viewer links');

  await page.goto(start, { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('nav') && document.body.innerText.includes('Rahim'));
  assert.equal(new URL(page.url()).pathname, '/app/');
  console.log('PASS investor demo entry');
  await page.goto(origin + '/app/market', { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  assert.equal(new URL(page.url()).pathname, '/app/market');
  await page.reload({ waitUntil: 'load' });
  assert.equal(new URL(page.url()).pathname, '/app/market');
  console.log('PASS portal deep link and refresh');

  await page.goto(origin + '/app/admin?as=admin', { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.innerText.includes('Farhana'));
  assert.equal(new URL(page.url()).pathname, '/app/admin');
  await page.goto(origin + '/app/admin/kyc', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  assert.equal(new URL(page.url()).pathname, '/app/admin/kyc');
  console.log('PASS admin demo entry and nested route');

  await page.goto(origin + '/app/market/hotel-suites-tower-a?as=investor', { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  // Standalone viewer plus its embedded mode use the same origin and sanitized root assets.
  await page.goto(origin + '/viewer/?unit=suite&embed=1&private=1', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__peopleStats?.animated === true, undefined, { timeout: 60000 });
  assert.equal(await page.evaluate(() => window.__peopleStats.localOnly), false);
  assert.equal((await context.request.get(origin + '/models/human-local/human-0-high.glb')).status(), 404);
  console.log('PASS viewer, embedded mode, private model exclusion');

  await page.setViewportSize({width: 390, height: 844});
  await page.goto(origin + '/', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 2, `Mobile overflow: ${overflow}px`);
  assert.deepEqual(errors, [], 'Browser JavaScript errors');
  assert.deepEqual(failures, [], 'Missing local resources');
  assert.deepEqual(api, [], 'Frontend preview must not call a backend');
  console.log('PASS mobile layout, no JS errors, no missing resources, no API requests');
} finally {
  if (browser) await browser.close();
  server.closeAllConnections();
  await new Promise(r => server.close(r));
}
