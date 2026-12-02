import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { chromium, request } from '@playwright/test';
import nextEnv from '@next/env';
import { checkReleaseCatalogue } from './catalogue-release.mjs';

nextEnv.loadEnvConfig(process.cwd(), true);
const origin = process.env.MIRBAHCE_TEST_ORIGIN;
const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, MAIL_CRON_SECRET } = process.env;
assert(/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin || ''));
assert(/^(?:localhost|127\.0\.0\.1)$/.test(DB_HOST || '127.0.0.1'));
assert.match(DB_NAME, /\bmirbahce_\w*(?:qa|test)\b/, 'Use a disposable local test database');
const output = '.runtime/repository-audit';
await mkdir(output, { recursive: true });
const [db, api, browser] = await Promise.all([
  mysql.createConnection({ host: DB_HOST, port: Number(DB_PORT || 3306), database: DB_NAME, user: DB_USER, password: DB_PASSWORD, charset: 'utf8mb4' }),
  request.newContext({ baseURL: origin, extraHTTPHeaders: { Origin: origin } }),
  chromium.launch({ executablePath: process.env.MIRBAHCE_TEST_CHROME || undefined }),
]);
const quoteId = randomUUID();
let mediaId;
let savedSite;
let savedDraft;
let adminId;

async function success(response, expected = 200) {
  assert.equal(response.status(), expected, (await response.text()).slice(0, 800));
  return response;
}
async function rendered(page, route, width = 1365, shot) {
  await page.setViewportSize({ width, height: 880 });
  await success(await page.goto(route, { waitUntil: 'domcontentloaded' }));
  await page.locator('h1').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route + ' overflows at ' + width);
  if (shot) await page.screenshot({ path: output + '/' + shot + '.png' });
}
async function pdf(page, destination) {
  await page.locator('.print-document img').evaluateAll(async images => {
    for (const image of images) image.loading = 'eager';
    await Promise.all(images.map(image => image.decode()));
  });
  await page.pdf({ path: output + '/' + destination + '.pdf', format: 'A4', printBackground: true });
}
try {
  const assetCounts = await checkReleaseCatalogue();
  assert.equal(assetCounts.products, 48);
  assert(assetCounts.paths >= 309);
  const [[{ data }]] = await db.execute('SELECT data FROM site WHERE id=1');
  savedSite = typeof data === 'string' ? data : JSON.stringify(data);
  const settings = JSON.parse(savedSite);
  settings.analytics = 'G-TEST123456';
  await db.execute('UPDATE site SET data=? WHERE id=1', [JSON.stringify(settings)]);
  const page = await browser.newPage({ baseURL: origin });
  let tags = 0;
  await page.route('https://www.googletagmanager.com/**', route => { tags++; return route.fulfill({ body: '' }); });
  await rendered(page, '/en/urun/zara-chair?variant=white&ref=a%2Fb#specs', 390);
  assert.equal(tags, 0);
  await success(await page.request.post('/api/activity', {
    headers: { 'sec-fetch-site': 'same-origin' }, data: { kind: 'bag-add', subject: 'zara-chair' },
  }), 403);
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('button', { name: 'Essential only' }).click(),
  ]);
  assert.equal(tags, 0);
  const swatches = page.locator('.product-swatch');
  assert.equal(await swatches.count(), 7);
  await swatches.nth(2).click();
  assert.equal(new URL(page.url()).searchParams.get('variant'), 'cappuccino');
  await page.locator('.product-actions button.button-dark').click();
  await page.locator('header .mobile-menu > button').click();
  await page.locator('header .mobile-menu .language-menu summary').click();
  await page.locator('header .mobile-menu .language-menu a[hreflang="ru"]').click();
  await page.waitForURL(/\/ru\/urun\/zara-chair/);
  assert.equal(new URL(page.url()).searchParams.get('variant'), 'cappuccino');
  assert.equal(new URL(page.url()).searchParams.get('ref'), 'a/b');
  assert.equal(new URL(page.url()).hash, '#specs');
  assert.equal(await page.locator('.product-swatch[aria-pressed="true"]').count(), 1);
  assert.match(await page.locator('.product-swatch[aria-pressed="true"]').getAttribute('aria-label'), /капучино/i);
  await page.getByRole('button', { name: 'Корзина', exact: true }).click();
  await page.getByRole('dialog').locator('a[href*="/zara-chair?variant=cappuccino"]').first().waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.screenshot({ path: output + '/mobile-ru-product.png' });
  await page.getByRole('button', { name: 'Настройки конфиденциальности' }).click();
  await Promise.all([
    page.waitForResponse('https://www.googletagmanager.com/**'),
    page.getByRole('button', { name: 'Разрешить аналитику' }).click(),
  ]);
  assert(tags >= 1);
  await success(await page.request.post('/api/activity', {
    headers: { 'sec-fetch-site': 'same-origin' }, data: { kind: 'bag-add', subject: 'zara-chair' },
  }), 204);
  await page.getByRole('button', { name: 'Корзина', exact: true }).click();
  const requestView = page.getByRole('dialog').locator('a[href="/ru/teklif"]');
  const allowedTags = tags;
  await requestView.click();
  await page.waitForURL('**/ru/teklif');
  assert.equal(await page.locator('.privacy-dock').count(), 0);
  assert.equal(tags, allowedTags);
  await page.goto('/ru/urun/zara-chair?variant=cappuccino');
  await page.getByRole('button', { name: 'Настройки конфиденциальности' }).click();
  const beforeRevoke = tags;
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Только необходимые' }).click()]);
  await success(await page.request.post('/api/activity', {
    headers: { 'sec-fetch-site': 'same-origin' }, data: { kind: 'bag-add', subject: 'zara-chair' },
  }), 403);
  assert.equal(tags, beforeRevoke);

  await rendered(page, '/tr', 1440, 'desktop-tr-home');
  await rendered(page, '/ru/kategori/cadirlar', 390, 'mobile-ru-category');
  await page.getByRole('heading', { name: 'Тенты', exact: true, level: 1 }).waitFor();
  await rendered(page, '/ar/karsilastir?p=zara-chair&p=pm307-premium-table', 390);
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  assert.equal(await page.locator('.comparison thead th').count(), 3);
  const photo = await page.locator('.comparison .document-photo img').first().boundingBox();
  assert(photo.width <= 192 && photo.height <= 192, 'Comparison photos stay inside their cells');
  for (const language of ['tr', 'en', 'ar', 'ru']) {
    await rendered(page, '/' + language + '/katalog');
    assert.equal(await page.locator('.document-catalogue-grid article').count(), 48);
    assert.equal(await page.locator('.print-action').count(), 1);
  }
  const cover = await page.locator('.document-photo img').first().boundingBox();
  assert(cover.width < 110 && cover.height < 110, 'Catalogue photos stay inside their cards');
  await pdf(page, 'catalogue-ru');
  await rendered(page, '/en/urun/pm307-premium-table/qr?variant=dark-green');
  assert.match(await page.locator('.document-qr img').getAttribute('src'), /^data:image\/png;base64,/);
  assert.match(await page.locator('.document-qr article a').getAttribute('href'), /variant=dark-green/);
  await pdf(page, 'product-qr');

  await success(await api.post('/api/admin/login', { data: { email: process.env.MIRBAHCE_TEST_EMAIL, password: process.env.MIRBAHCE_TEST_PASSWORD } }));
  const admin = await browser.newPage({ baseURL: origin, storageState: await api.storageState() });
  await rendered(admin, '/admin', 1440, 'desktop-admin');
  await rendered(admin, '/admin', 390, 'mobile-admin');
  await rendered(admin, '/admin/stok', 1440, 'desktop-inventory');
  await rendered(admin, '/admin/stok', 390, 'mobile-inventory');
  await admin.getByText('CSV içe ve dışa aktarma', { exact: true }).click();
  const downloadPromise = admin.waitForEvent('download');
  await admin.getByRole('button', { name: 'CSV indir' }).click();
  const downloaded = await downloadPromise;
  const csv = await readFile(await downloaded.path(), 'utf8');
  assert(csv.startsWith('\uFEFFproduct_id,variant_id'));
  await admin.locator('input[type=file]').setInputFiles({
    name: 'round-trip.csv', mimeType: 'text/csv', buffer: Buffer.from(csv),
  });
  await admin.getByRole('status').filter({ hasText: /CSV satırı doğrulandı/ }).waitFor();
  assert(await admin.getByRole('button', { name: 'Değişiklikleri Kaydet', exact: true }).isDisabled());

  const [[record]] = await db.execute('SELECT id FROM admins WHERE email=?', [process.env.MIRBAHCE_TEST_EMAIL]);
  adminId = record.id;
  const [[draft]] = await db.execute('SELECT data FROM site_drafts WHERE admin_id=?', [adminId]);
  savedDraft = draft?.data ?? null;
  const upload = await success(await api.post('/api/admin/media?filename=qa-audit.webp', {
    headers: { 'Content-Type': 'image/webp' }, data: await readFile('public/seed/logo.webp'),
  }), 201);
  mediaId = (await upload.json()).id;
  await db.execute('INSERT INTO site_drafts (admin_id,data) VALUES (?,?) ON DUPLICATE KEY UPDATE data=VALUES(data)',
    [adminId, JSON.stringify({ image: '/media/' + mediaId })]);
  await rendered(admin, '/admin/medya');
  await admin.getByRole('link', { name: 'Site taslağı (1)' }).waitFor();
  await success(await api.delete('/api/admin/media', { data: { id: mediaId } }), 409);
  await rendered(admin, '/admin/kalite');
  await rendered(admin, '/admin/etkinlik');
  await admin.getByText('media-upload', { exact: true }).first().waitFor();
  await rendered(admin, '/admin/istatistikler');
  await admin.getByText('Sepete ekleme', { exact: true }).waitFor();

  await db.execute("INSERT INTO requests (id,name,company,phone,email,message,notes,notification,notification_at,notification_attempts) VALUES (?,'QA Catalogue','','5550000','qa@example.test','','','failed',DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 5 MINUTE),1)", [quoteId]);
  await db.execute("INSERT INTO request_items (request_id,position,product_id,name,slug,variant,variant_id,quantity) SELECT ?,0,id,'Zara Chair',slug,'White','white',2 FROM products WHERE slug='zara-chair'", [quoteId]);
  await rendered(admin, '/admin/teklif-belgesi/' + quoteId + '?lang=ar', 1440);
  await admin.locator('.document-unit-input').fill('10.50');
  await pdf(admin, 'quotation-ar');
  if (MAIL_CRON_SECRET) {
    await success(await api.post('/api/maintenance/mail'), 401);
    await success(await api.post('/api/maintenance/mail', { headers: { Authorization: 'Bearer ' + MAIL_CRON_SECRET } }));
    const [[mail]] = await db.execute('SELECT notification,notification_attempts FROM requests WHERE id=?', [quoteId]);
    assert.equal(mail.notification, 'sent');
    assert.equal(mail.notification_attempts, 2);
  }
  console.log('Repository smoke passed: asset paths, consent grant/revoke, locale URL + variant + bag, comparison, three PDFs, CSV, media lock, analytics, admin activity and scheduled SMTP retry.');
} finally {
  if (adminId) {
    if (savedDraft == null) await db.execute('DELETE FROM site_drafts WHERE admin_id=?', [adminId]);
    else await db.execute('UPDATE site_drafts SET data=? WHERE admin_id=?', [typeof savedDraft === 'string' ? savedDraft : JSON.stringify(savedDraft), adminId]);
  }
  if (mediaId) await api.delete('/api/admin/media', { data: { id: mediaId } });
  await db.execute('DELETE FROM requests WHERE id=?', [quoteId]);
  if (savedSite) await db.execute('UPDATE site SET data=? WHERE id=1', [savedSite]);
  await Promise.all([db.end(), api.dispose(), browser.close()]);
}
