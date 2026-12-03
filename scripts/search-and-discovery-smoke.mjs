import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const origin = process.env.MIRBAHCE_TEST_ORIGIN ?? 'http://127.0.0.1:3309';
const check = (response, label) => { assert.ok(response.ok, label + ': ' + response.status); return response; };
const search = async (query, locale = 'tr') => check(await fetch(origin + '/api/search?' + new URLSearchParams({ q: query, lang: locale })), query).json();
const has = (result, slug) => assert.ok(result.products.some(item => item.slug === slug), slug);

assert.equal((await search('Zara')).products[0].slug, 'zara-chair');
assert.equal((await search('ZC-101')).products[0].slug, 'zara-chair');
has(await search('sezlong'), 'miami-sun-lounger');
has(await search('MAVİ CADIR'), 'blue-pop-up-gazebo');
has(await search('vneus'), 'venus-armchair');
has(await search('zara white', 'en'), 'zara-chair');
assert.ok((await search('sandalyeler')).categories.some(item => item.slug === 'sandalye'));
assert.equal((await search('zxkqzzv')).total, 0);
assert.equal((await search('Zara', 'fake')).total, 0);
assert.ok((await search('garden chair', 'en')).total > 1);
const phrase = await search('mavi cadir');
const resultsPage = await check(await fetch(origin + '/tr/urunler?q=mavi%20cadir'), 'full results').text();
assert.match(resultsPage, /noindex/);
assert.match(resultsPage, /blue-pop-up-gazebo/);
assert.ok(phrase.total > 0);

const home = await check(await fetch(origin + '/tr'), 'home').text();
assert.match(home, /property="og:image" content="[^"]*mirbahce-preview-v1\.jpg"/);
assert.match(home, /property="og:image:width" content="1200"/);
const card = await check(await fetch(origin + '/assets/social/mirbahce-preview-v1.jpg'), 'share asset');
assert.match(card.headers.get('content-type') ?? '', /image\/jpeg/);
const product = await check(await fetch(origin + '/tr/urun/zara-chair'), 'product').text();
assert.match(product, /"@type":"ProductGroup"/);
assert.match(product, /#product/);
assert.match(product, /property="og:image" content="[^"]*zara-chair/);
const robots = await check(await fetch(origin + '/robots.txt'), 'robots').text();
const overview = await fetch(origin + '/llms.txt');
if (process.env.INDEXING_DISABLED === 'true') {
  assert.match(robots, /Disallow: \/\s/);
  assert.equal(overview.status, 404);
} else {
  assert.match(robots, /Sitemap: .*\/sitemap.xml/);
  assert.match(robots, /Disallow: \/admin/);
  const text = await check(overview, 'AI discovery overview').text();
  assert.match(text, /\/tr\/urun\/zara-chair/);
  assert.doesNotMatch(text, /\/(?:admin|api|odeme|siparis)\b/);
  const sitemap = await check(await fetch(origin + '/sitemap.xml'), 'sitemap').text();
  assert.match(sitemap, /\/tr\/urun\/zara-chair/);
  assert.doesNotMatch(sitemap, /[?&]q=/);
}

if (process.env.MIRBAHCE_TEST_CHROME) {
  const browser = await chromium.launch({ executablePath: process.env.MIRBAHCE_TEST_CHROME });
  try {
    for (const [width, height] of [[375, 812], [1280, 900]]) {
      const page = await browser.newPage({ viewport: { width, height } });
      await page.goto(origin + '/tr');
      await page.getByRole('button', { name: 'Ürün ara', exact: true }).first().click();
      const dialog = page.getByRole('dialog', { name: 'Ürün ara' });
      const field = dialog.getByRole('searchbox');
      await field.fill('mavi cadir');
      await dialog.getByRole('link', { name: /şeffaf pencereli/i }).waitFor();
      assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
      if (process.env.MIRBAHCE_TEST_ARTIFACTS) await page.screenshot({
        path: process.env.MIRBAHCE_TEST_ARTIFACTS + '/mirbahce-search-' + width + '.png',
      });
      await field.fill('zxkqzzv');
      await dialog.getByText(/Sonuç bulunamadı/).waitFor();
      await field.fill('vneus');
      await dialog.getByRole('link', { name: /Venüs/i }).first().waitFor();
      await Promise.all([page.waitForURL('**/urunler?q=vneus'), field.press('Enter')]);
      await page.getByRole('main').getByRole('link', { name: /Venüs/ }).first().waitFor({ state: 'visible' });
      await page.close();
    }
  } finally { await browser.close(); }
}
console.log('Ranked search, locale, typo, SKU, no results, product metadata, share image, robots, sitemap, and browser flow checked.');
