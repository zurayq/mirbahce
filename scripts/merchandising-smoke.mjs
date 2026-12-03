import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const origin = process.env.MIRBAHCE_TEST_ORIGIN;
const screenshots = process.env.MIRBAHCE_TEST_ARTIFACTS;
const categories = JSON.parse(await readFile(new URL('../data/catalogue/categories.json', import.meta.url)));
const products = JSON.parse(await readFile(new URL('../data/catalogue/products.json', import.meta.url)));
const oldSlugs = ['pedalli-cop-kovalari', 'tekerlekli-konteynerler'];
const waste = 'cop-konteynerleri';
const plastics = 'plastik-urunler';
const bins = products.filter(row => row.category === waste);
assert.equal(bins.length, 3);
assert.equal(categories.find(row => row.slug === waste)?.parent, plastics);
assert.ok(!categories.some(row => oldSlugs.includes(row.slug)));
const screenshot = async (locator, name) => {
  if (screenshots) await locator.screenshot({ path: screenshots + '/' + name + '.png' });
};
const browser = await chromium.launch({ executablePath: process.env.MIRBAHCE_TEST_CHROME });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  for (const [lang, plasticLabel] of [['tr', 'Plastik Ürünler'], ['en', 'Plastic products'], ['ar', 'المنتجات البلاستيكية'], ['ru', 'Пластиковые изделия']]) {
    const category = slug => '/' + lang + '/kategori/' + slug;
    await page.goto(origin + '/' + lang);
    const strip = page.locator('#categories .mb-shortcut-grid');
    const links = await strip.locator('a').evaluateAll(anchors => anchors.map(anchor => anchor.getAttribute('href')));
    assert.equal(links.length, new Set(links).size);
    for (const slug of ['sandalye', 'setler', 'sezlong', 'masa', plastics, waste]) assert.ok(links.includes(category(slug)), slug);
    assert.ok(!oldSlugs.some(slug => links.includes(category(slug))));
    if (lang === 'en') {
      await screenshot(page.locator('#categories'), 'mirbahce-shop-by-category');
      const featured = page.locator('#featured');
      assert.match(await featured.locator('.price strong').first().innerText(), /500/);
      await screenshot(featured, 'mirbahce-home-product-prices');
      await screenshot(page.locator('footer'), 'mirbahce-footer-transparent');
    }
    const nav = page.locator('.mb-mega');
    assert.equal(await nav.locator('.mb-mega-heading[href="' + category(waste) + '"]').count(), 0);
    const trigger = nav.getByRole('button', { name: plasticLabel, exact: true });
    await trigger.hover();
    await trigger.press('ArrowDown');
    const panel = nav.locator('[data-open="true"]');
    assert.equal(await panel.locator('.mb-mega-links a[href="' + category(waste) + '"]').count(), 1);
    if (lang === 'en') await screenshot(panel, 'mirbahce-plastic-dropdown');
    await Promise.all([page.waitForURL('**' + category(waste)),
      panel.locator('.mb-mega-links a[href="' + category(waste) + '"]').click()]);
    for (const bin of bins) {
      assert.ok(await page.locator('main a[href="/' + lang + '/urun/' + bin.slug + '"]').count(), bin.slug);
    }
    for (const old of oldSlugs) {
      const redirect = await fetch(origin + category(old), { redirect: 'manual' });
      assert.equal(redirect.status, 308);
      assert.equal(new URL(redirect.headers.get('location'), origin).pathname, category(waste));
    }
  }
  const mobile = await browser.newPage({ viewport:{ width:390, height:844 }, isMobile:true, hasTouch:true, reducedMotion:'reduce' });
  await mobile.goto(origin + '/en');
  await mobile.locator('.mobile-menu > button').click();
  const menu = mobile.locator('.mobile-nav-dialog');
  await menu.locator('summary').getByText('Plastic products').click();
  assert.equal(await menu.locator('a[href="/en/kategori/cop-konteynerleri"]').count(), 1);
  assert.equal(await menu.locator('nav > a[href="/en/kategori/cop-konteynerleri"]').count(), 0);
  const product = products.find(row => row.slug === 'perforated-plastic-crate');
  await page.goto(origin + '/en/urun/' + product.slug);
  assert.match(await page.locator('main.product-page').innerText(), /(?:₺|TRY)\s*500/);
  const items = [{ id: product.id, variant: product.data.variants[0].id, quantity: 1 }];
  for (const [method, region, shipping, total] of [['pickup', '', '0.00', '500.00'], ['delivery', 'Ankara', '200.00', '700.00']]) {
    const response = await fetch(origin + '/api/checkout', {
      method: 'PUT', headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ locale: 'en', method, region, items }),
    });
    assert.equal(response.status, 200, await response.clone().text());
    const { summary } = await response.json();
    assert.equal(summary.subtotal, '500.00');
    assert.equal(summary.shipping, shipping);
    assert.equal(summary.total, total);
  }
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.goto(origin + '/en/odeme');
  await page.getByRole('radio', { name: 'Pay on delivery' }).check();
  await page.locator('select').filter({ has: page.locator('option', { hasText: 'Ankara' }) }).selectOption('Ankara');
  await page.locator('input[name="name"]').fill('Demo Customer');
  await page.locator('input[name="phone"]').fill('5555555555');
  await page.locator('input[name="email"]').fill('demo@example.invalid');
  await page.locator('input[name="district"]').fill('Çankaya');
  await page.locator('textarea[name="address"]').fill('Demo Street 12');
  await page.getByRole('button', { name: 'Review order' }).click();
  const summary = page.locator('.quote-summary');
  await summary.getByText(/700/).waitFor();
  assert.match(await summary.innerText(), /200/);
  await screenshot(summary, 'mirbahce-checkout-delivery');
  const merchant = await fetch(origin + '/merchant.xml').then(response => response.text());
  assert.doesNotMatch(merchant, /500\.00/);
  console.log('One waste category, three bins, curated home shortcuts, desktop and mobile menus, legacy redirects, ₺500 products, ₺200 delivery, and no demo prices in Merchant Center.');
} finally { await browser.close(); }
