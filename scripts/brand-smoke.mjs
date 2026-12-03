import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const origin = process.env.MIRBAHCE_TEST_ORIGIN;
const logo = '/seed/mirbahce-logo-v2.webp';
const favicon = '/seed/mirbahce-mark-32-v2.png';
const touch = '/seed/mirbahce-mark-180-v2.png';
function publicFile(path) { return new URL('../public' + path, import.meta.url).pathname; }
const logoImage = sharp(publicFile(logo));
assert.equal((await logoImage.metadata()).hasAlpha, true);
assert.ok((await logoImage.stats()).channels[3].min < 16);
for (const [asset, size] of [[favicon, 32], [touch, 180]]) {
  const meta = await sharp(publicFile(asset)).metadata();
  assert.equal(meta.width, size);
  assert.equal(meta.height, size);
  assert.equal(meta.hasAlpha, true);
  assert.equal((await sharp(publicFile(asset)).stats()).channels[3].min, 0);
}
if (origin) {
  const raw = await fetch(origin + '/tr');
  assert.ok(raw.ok);
  const html = await raw.text();
  assert.ok(html.includes(favicon) && html.includes(touch) && html.includes(logo));
  assert.ok(html.includes('property="og:image"'));
  assert.match(html, /"logo":"[^"]*mirbahce-logo-v2\.webp"/);
}
if (origin && process.env.MIRBAHCE_TEST_CHROME) {
  const browser = await chromium.launch({ executablePath: process.env.MIRBAHCE_TEST_CHROME });
  try {
    for (const width of [320, 390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: width > 600 ? 1000 : 810 } });
      await page.goto(origin + '/tr');
      const image = page.locator('header .brand img');
      await image.waitFor();
      await image.evaluate(node => node.decode());
      assert.ok((await image.getAttribute('src')).includes('mirbahce-logo-v2'));
      const boxes = await page.evaluate(() => {
        const brand = document.querySelector('header .brand').getBoundingClientRect();
        const tools = document.querySelector('header .nav-tools').getBoundingClientRect();
        return { right: brand.right, tools: tools.left, width: document.documentElement.scrollWidth };
      });
      assert.ok(boxes.right <= boxes.tools && boxes.width === width, JSON.stringify(boxes));
      if (process.env.MIRBAHCE_TEST_ARTIFACTS && width >= 390) {
        await page.screenshot({ path: process.env.MIRBAHCE_TEST_ARTIFACTS + '/mirbahce-logo-' + width + '.png' });
      }
      const footer = page.locator('footer .brand img');
      await footer.scrollIntoViewIfNeeded();
      await footer.evaluate(node => node.decode());
      assert.equal(await footer.evaluate(node => getComputedStyle(node).backgroundColor), 'rgba(0, 0, 0, 0)');
      assert.equal(await footer.evaluate(node => getComputedStyle(node).padding), '0px');
      if (process.env.MIRBAHCE_TEST_ARTIFACTS && width === 1440) {
        await page.locator('footer').screenshot({ path: process.env.MIRBAHCE_TEST_ARTIFACTS + '/mirbahce-logo-footer.png' });
      }
      await page.close();
    }
  } finally { await browser.close(); }
}
console.log('Original logo transparency, favicon crops, brand metadata, and responsive logo layout verified.');
