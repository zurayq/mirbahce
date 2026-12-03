import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const origin = process.env.MIRBAHCE_TEST_ORIGIN;
const out = process.env.MIRBAHCE_TEST_ARTIFACTS;
const browser = await chromium.launch({ executablePath: process.env.MIRBAHCE_TEST_CHROME });
const fit = image => image.evaluate(async node => {
  await node.decode();
  const style = getComputedStyle(node);
  return [style.objectFit, style.padding, style.mixBlendMode];
});
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
    for (const slug of ['zara-chair', 'tokyo-set-spg-t035']) {
      await page.goto(origin + '/tr/urun/' + slug);
      const gallery = page.locator('.product-detail .gallery');
      const stage = gallery.locator('.gallery-stage');
      const thumbs = gallery.locator('.gallery-thumbs button');
      const image = stage.locator('img');
      await stage.waitFor({ state: "visible" });
      assert.equal((await fit(image))[0], 'contain');
      assert.equal(await thumbs.first().getAttribute('aria-pressed'), 'true');
      const original = await stage.boundingBox();
      const lifestyle = thumbs.locator('img').last();
      assert.deepEqual(await fit(lifestyle), ['cover', '0px', 'normal']);
      await thumbs.last().click();
      assert.deepEqual(await fit(image), ['cover', '0px', 'normal']);
      const after = await stage.boundingBox();
      assert.deepEqual([after.width, after.height], [original.width, original.height]);
      if (out && slug === 'zara-chair') await gallery.screenshot({ path: out + '/mirbahce-zara-lifestyle-' + width + '.png' });
      await stage.locator('.gallery-zoom').click();
      const zoom = gallery.locator('dialog[open] .zoom-image img');
      assert.equal((await fit(zoom))[0], 'contain');
      await page.keyboard.press('Escape');
      await thumbs.first().click();
      assert.equal((await fit(image))[0], 'contain');
    }
    await page.close();
  }
  console.log('Studio, edge-to-edge lifestyle, stable frame and full zoom verified at 390px and 1440px.');
} finally { await browser.close(); }
