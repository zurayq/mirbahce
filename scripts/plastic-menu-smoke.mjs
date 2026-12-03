import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const origin = process.env.MIRBAHCE_TEST_ORIGIN;
const browser = await chromium.launch({ executablePath: process.env.MIRBAHCE_TEST_CHROME });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  for (const [locale, label] of [['tr', 'Plastik Ürünler'], ['en', 'Plastic products']]) {
    await page.goto(origin + '/' + locale);
    const trigger = page.locator('.mb-mega').getByRole('button', { name: label, exact: true });
    await trigger.hover();
    await trigger.press('ArrowDown');
    await page.waitForFunction(() => document.querySelector('.mb-mega-panel[data-open="true"]'));
    const panel = page.locator('.mb-mega-panel[data-open="true"]');
    const photos = panel.locator('.mb-mega-pictures a');
    assert.equal(await photos.count(), 2);
    const photo = photos.first();
    assert.equal(await photo.getAttribute('href'), '/' + locale + '/urun/ck-500-240-litre-tekerlekli-cop-konteyneri');
    assert.equal(await photos.nth(1).getAttribute('href'), '/' + locale + '/kategori/plastik-urunler');
    for (const [i, path] of [
      [0, '/assets/catalogue-staging/ck-500-240-litre-tekerlekli-cop-konteyneri/green/studio.webp'],
      [1, '/assets/categories/beige-crate.webp'],
    ]) {
      const link = photos.nth(i);
      const img = link.locator('img');
      await img.evaluate(node => node.decode());
      assert.ok(decodeURIComponent(await img.getAttribute('src')).includes(path));
      assert.equal(await img.evaluate(node => getComputedStyle(node).objectFit), 'contain');
      assert.equal(await link.evaluate(node => getComputedStyle(node).backgroundColor), 'rgba(0, 0, 0, 0)');
      assert.ok((await link.boundingBox()).height >= 240);
      const source = await fetch(origin + path);
      assert.ok(source.ok);
      assert.equal((await sharp(Buffer.from(await source.arrayBuffer())).metadata()).hasAlpha, true);
    }
    assert.equal(await panel.locator('.mb-mega-heading').getAttribute('href'), '/' + locale + '/kategori/plastik-urunler');
    if (locale === 'tr' && process.env.MIRBAHCE_TEST_ARTIFACTS) {
      await panel.screenshot({ path: process.env.MIRBAHCE_TEST_ARTIFACTS + '/mirbahce-plastic-dropdown.png' });
    }
    await photo.click();
    await page.waitForURL('**/urun/ck-500-240-litre-tekerlekli-cop-konteyneri');
  }
  console.log('Both large transparent cutouts keep their proportions and work in Turkish and English.');
} finally { await browser.close(); }
