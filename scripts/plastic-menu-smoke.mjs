import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const origin = process.env.MIRBAHCE_TEST_ORIGIN;
const browser = await chromium.launch({ executablePath: process.env.MIRBAHCE_TEST_CHROME });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  for (const [locale, label] of [['tr', 'Plastik Ürünler'], ['en', 'Plastic products']]) {
    await page.goto(origin + '/' + locale);
    const trigger = page.locator('.mb-mega').getByRole('button', { name: label, exact: true });
    await trigger.hover();
    await page.waitForFunction(() => document.querySelector('.mb-mega-panel[data-open="true"]'));
    const panel = page.locator('.mb-mega-panel[data-open="true"]');
    const photo = panel.locator('.mb-mega-pictures a').first();
    assert.equal(await photo.getAttribute('href'), '/' + locale + '/urun/ck-500-240-litre-tekerlekli-cop-konteyneri');
    await photo.locator('img').evaluate(img => img.decode());
    assert.match(await photo.locator('img').getAttribute('src'), /ck-500-240-litre-tekerlekli-cop-konteyneri/);
    assert.equal(await panel.locator('.mb-mega-heading').getAttribute('href'), '/' + locale + '/kategori/plastik-urunler');
    if (locale === 'tr' && process.env.MIRBAHCE_TEST_ARTIFACTS) {
      await panel.screenshot({ path: process.env.MIRBAHCE_TEST_ARTIFACTS + '/mirbahce-plastic-dropdown.png' });
    }
    await photo.click();
    await page.waitForURL('**/urun/ck-500-240-litre-tekerlekli-cop-konteyneri');
  }
  console.log('Plastic Products dropdown keeps its label and leads with the 240 L bin in Turkish and English.');
} finally { await browser.close(); }
