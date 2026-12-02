import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import nextEnv from '@next/env';
import mysql from 'mysql2/promise';
import { chromium } from '@playwright/test';

nextEnv.loadEnvConfig(process.cwd(), true);
const origin = process.env.MIRBAHCE_TEST_ORIGIN || 'http://localhost:3000';
const local = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
if (
  !local.test(origin) ||
  !local.test(process.env.APP_ORIGIN || origin) ||
  !/^(localhost|127\.0\.0\.1)$/.test(process.env.DB_HOST || '127.0.0.1')
)
  throw new Error('Run the visual fixture on localhost.');
const cx = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});
const id = randomUUID(),
  slug = 'visual-qa-' + id.slice(0, 8);
const name = 'QA Visual Fixture';
const studio = '/seed/logo.webp',
  lifestyle = '/seed/terrace.webp',
  variantPhoto = '/seed/about.webp';
const t = (value = '') => ({ tr: value, en: value, ar: value, ru: value });
const asset = (src) => ({
  src,
  alt: t(name),
  focal: { desktop: { x: 23, y: 63 }, mobile: { x: 68, y: 47 } },
});
const colours = ['#314635', '#8b4736', '#e7d2a6', '#3d5378', '#707070'].map(
  (hex, i) => ({
    id: 'tone-' + (i + 1),
    name: t('Colour ' + (i + 1)),
    hex,
    sku: 'QA-' + (i + 1),
    published: true,
    gallery: [asset(i === 1 ? variantPhoto : studio)],
    lifestyle: asset(lifestyle),
  }),
);
const data = {
  name: t(name),
  studio: asset(studio),
  lifestyle: asset(lifestyle),
  gallery: [],
  variants: colours,
  availability: 'in-stock',
  sku: 'QA',
  short: t('QA only'),
  description: t('QA only'),
  specs: [{ label: t('Test'), value: t('Fixture') }],
  placeholder: false,
  seo: { title: t(), description: t(), image: '', index: false, canonical: '' },
};
let browser;
const outputs = '.runtime/storefront';
await mkdir(outputs, { recursive: true });
try {
  await cx.execute(
    "INSERT INTO products (id,slug,status,data) VALUES (?,?,'published',?)",
    [id, slug, JSON.stringify(data)],
  );
  await cx.execute(
    "INSERT INTO inventory (product_id,variant,quantity,threshold,tracking,exact_public) VALUES (?,'tone-5',0,2,1,1)",
    [id],
  );
  browser = await chromium.launch({
    executablePath: process.env.MIRBAHCE_TEST_CHROME || undefined,
  });
  const desktop = await browser.newPage({
    viewport: { width: 1440, height: 1050 },
    baseURL: origin,
  });
  const errors = [];
  desktop.on('pageerror', (error) => errors.push(error.message));
  await desktop.goto('/tr/urunler?q=' + encodeURIComponent(name));
  const card = desktop.locator('.product-card').filter({ hasText: name });
  const stage = card.locator('.card-media');
  await stage.waitFor();
  await desktop.evaluate(() => document.fonts.ready.then(() => undefined));
  const position = () =>
    stage.evaluate((node) => {
      const box = node.getBoundingClientRect();
      return [box.x + scrollX, box.y + scrollY, box.width, box.height];
    });
  const box = await position();
  await stage.hover();
  await desktop.waitForFunction(
    () =>
      document.querySelector('.card-media')?.getAttribute('data-photo') ===
      'lifestyle',
  );
  await desktop.waitForFunction(() =>
    ['inset(0%)', 'inset(0% 0% 0% 0%)'].includes(
      document.querySelector('.card-lifestyle')?.style.clipPath,
    ),
  );
  assert.deepEqual(await position(), box);
  await desktop.screenshot({ path: outputs + '/card-reveal.png' });
  await desktop.locator('h1').hover();
  await desktop.waitForFunction(() =>
    ['inset(0% 0% 100%)', 'inset(0% 0% 100% 0%)'].includes(
      document.querySelector('.card-lifestyle')?.style.clipPath,
    ),
  );
  await card.getByRole('button', { name: 'Colour 2', exact: true }).click();
  await desktop.waitForFunction(() =>
    document
      .querySelector('.product-picture > img')
      ?.getAttribute('src')
      ?.includes('about.webp'),
  );
  assert.equal(
    await card.getByRole('link', { name: 'Seçenek +1', exact: true }).count(),
    1,
  );
  await card.getByRole('heading', { name }).getByRole('link').click();
  await desktop.waitForURL('**?variant=tone-2');
  await desktop.getByText('QA-2', { exact: true }).waitFor();
  await desktop
    .getByRole('button', { name: 'Görseli büyüt', exact: true })
    .click();
  const zoom = desktop.getByRole('dialog', {
    name: 'Görseli büyüt',
    exact: true,
  });
  await zoom.waitFor();
  assert.equal(Math.round((await zoom.boundingBox()).width), 1440);
  await desktop.keyboard.press('Escape');
  await zoom.waitFor({ state: 'hidden' });
  await desktop.getByText('Teknik özellikler', { exact: true }).click();
  await desktop.getByText('Fixture', { exact: true }).waitFor();
  await desktop.getByRole('button', { name: /Colour 5/ }).click();
  assert.equal(
    await desktop
      .getByRole('button', { name: 'Çantaya ekle', exact: true })
      .isDisabled(),
    true,
  );
  await desktop.getByRole('button', { name: /Colour 2/ }).click();
  await desktop
    .getByRole('button', { name: 'Çantaya ekle', exact: true })
    .click();
  await desktop
    .getByRole('button', { name: 'Alışveriş çantası', exact: true })
    .click();
  const drawer = desktop.getByRole('dialog', { name: 'Alışveriş çantası' });
  await drawer.getByText(/Colour 2/).waitFor();
  await desktop.keyboard.press('Escape');
  await drawer.waitFor({ state: 'hidden' });

  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    baseURL: origin,
    reducedMotion: 'reduce',
  });
  const mobile = await context.newPage();
  mobile.on('pageerror', (error) => errors.push(error.message));
  await mobile.goto('/tr/urunler?q=' + encodeURIComponent(name));
  const link = mobile.locator('.product-picture');
  await link.locator(':scope > img').first().waitFor();
  assert.equal(
    await link
      .locator(':scope > img').first()
      .evaluate((node) => getComputedStyle(node).objectPosition),
    '68% 47%',
  );
  await link.dispatchEvent('pointerdown', {
    pointerType: 'touch',
    clientX: 155,
    clientY: 50,
  });
  await link.dispatchEvent('pointerup', {
    pointerType: 'touch',
    clientX: 70,
    clientY: 51,
  });
  await mobile.waitForFunction(
    () =>
      document.querySelector('.card-media')?.getAttribute('data-photo') ===
      'lifestyle',
  );
  await mobile
    .getByRole('button', { name: 'Fotoğrafı değiştir', exact: true })
    .tap();
  await mobile.waitForFunction(
    () =>
      document.querySelector('.card-media')?.getAttribute('data-photo') ===
      'studio',
  );
  await mobile.getByRole('button', { name: 'Menü', exact: true }).tap();
  const menu = mobile.getByRole('dialog', { name: 'Menü' });
  await menu.waitFor();
  await menu.getByRole('link', { name: 'Tüm ürünler', exact: true }).waitFor();
  await mobile.screenshot({ path: outputs + '/mobile-menu.png' });
  await menu.getByRole('button', { name: 'Kapat', exact: true }).tap();
  await menu.waitFor({ state: 'hidden' });
  await mobile.getByRole('button', { name: 'Ürün ara', exact: true }).tap();
  const search = mobile.getByRole('dialog', { name: 'Ürün ara' });
  await search.getByRole('searchbox').fill(name);
  await search.getByRole('link', { name, exact: true }).waitFor();
  for (const lang of ['tr', 'en', 'ar', 'ru']) {
    for (const [page, width] of [
      [desktop, 1440],
      [mobile, 390],
    ]) {
      await page.goto('/' + lang);
      await page.locator('.hero h1').waitFor();
      await page.locator('.hero-image img').evaluate((image) => image.decode());
      await page.waitForFunction(() =>
        [...document.querySelectorAll('.hero-copy > *')].every(
          (node) => getComputedStyle(node).opacity === '1',
        ),
      );
      assert.equal(
        await page.locator('html').getAttribute('dir'),
        lang === 'ar' ? 'rtl' : 'ltr',
      );
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        lang + ' ' + width,
      );
      if (lang === 'tr' || lang === 'ar')
        await page.screenshot({
          path: outputs + '/' + lang + '-' + width + '.png',
        });
    }
  }
  const withoutLifestyle = structuredClone(data);
  delete withoutLifestyle.lifestyle;
  for (const variant of withoutLifestyle.variants) delete variant.lifestyle;
  await cx.execute('UPDATE products SET data=? WHERE id=?', [JSON.stringify(withoutLifestyle), id]);
  await desktop.goto('/tr/urunler?q=' + encodeURIComponent(name));
  const unconfigured = desktop.locator('.product-card').filter({ hasText: name }).locator('.card-media');
  await unconfigured.hover();
  assert.equal(await unconfigured.locator('.card-lifestyle').count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    'Storefront smoke passed: GSAP reveal and reverse, stable card size, variant deep link and stock, bag, swipe, fullscreen navigation and search, missing lifestyle fallback, four locales.',
  );
} finally {
  await browser?.close();
  await cx.execute('DELETE FROM products WHERE id=?', [id]);
  await cx.end();
}
