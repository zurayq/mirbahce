import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { chromium } from '@playwright/test';

const origin = process.env.MIRBAHCE_TEST_ORIGIN || 'http://localhost:3000';
const email = process.env.MIRBAHCE_TEST_EMAIL;
const password = process.env.MIRBAHCE_TEST_PASSWORD;
if (
  !email ||
  !password ||
  !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
)
  throw new Error(
    'Set MIRBAHCE_TEST_EMAIL and MIRBAHCE_TEST_PASSWORD for a disposable database.',
  );
const browser = await chromium.launch({
  executablePath: process.env.MIRBAHCE_TEST_CHROME || undefined,
  headless: true,
});
const artifacts = '.runtime/smoke';
await mkdir(artifacts, { recursive: true });
const context = await browser.newContext({
  baseURL: origin,
  viewport: { width: 1440, height: 980 },
  reducedMotion: 'reduce',
});
const page = await context.newPage();
const runtimeErrors = [];
page.on('pageerror', (error) => runtimeErrors.push(error.message));
const key = 'qa-' + randomUUID().slice(0, 8);
const t = (tr = '', en = '', ar = '') => ({ tr, en, ar });
const asset = (src = '', alt = '') => ({ src, alt: t(alt) });
const seo = () => ({
  title: t(),
  description: t(),
  image: '',
  canonical: '',
  index: true,
});
const section = (name) => ({
  title: t(name),
  description: t(),
  eyebrow: t(),
  image: asset(),
  button: t(),
  href: '',
});
const phone = '05390000000';
async function post(
  action,
  data = {},
  expected = 200,
  apiContext = context.request,
) {
  const response = await apiContext.post('/api/admin/' + action, {
    headers: { Origin: origin },
    data,
  });
  const value = await response.json();
  assert.equal(
    response.status(),
    expected,
    action + ' ' + JSON.stringify(value),
  );
  return value;
}
async function heading(label) {
  await page
    .getByRole('heading', { name: label, exact: true })
    .first()
    .waitFor();
}
async function checkNoOverflow(target) {
  assert.equal(
    await target.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
    'Horizontal overflow',
  );
}
let campaignId, productId, categoryId, mediaId, batchId;
let showPricesChanged = false;
try {
  await page.goto('/tr');
  await heading('Her alan için doğru çözüm');
  await page.locator('.hero-image img').evaluate((image) => image.decode());
  await checkNoOverflow(page);
  await page.screenshot({
    path: artifacts + '/home-desktop.png',
    fullPage: true,
    caret: 'initial',
  });
  const old = await context.request.get('/index.php/shop/', {
    maxRedirects: 0,
  });
  assert.equal(old.status(), 308);
  assert.match(old.headers().location, /\/tr\/urunler$/);
  const sitemap = await context.request.get('/sitemap.xml');
  assert.match(await sitemap.text(), /\/tr\/urun\//);
  const robots = await context.request.get('/robots.txt');
  assert.match(await robots.text(), /Disallow: \/admin\//);
  const protectedPage = await context.request.get('/admin/talepler', {
    maxRedirects: 0,
  });
  assert.equal(protectedPage.status(), 307);
  await post('product-delete', { id: randomUUID() }, 401);

  const mobileContext = await browser.newContext({
    baseURL: origin,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'ar',
    reducedMotion: 'reduce',
  });
  const mobile = await mobileContext.newPage();
  mobile.on('pageerror', (error) => runtimeErrors.push(error.message));
  await mobile.goto('/');
  await mobile.waitForURL('**/ar');
  await mobile
    .getByRole('heading', { name: 'الحل المناسب لكل مساحة', exact: true })
    .waitFor();
  await mobile.locator('.hero-image img').evaluate((image) => image.decode());
  assert.equal(await mobile.locator('html').getAttribute('dir'), 'rtl');
  await checkNoOverflow(mobile);
  await mobile.screenshot({
    path: artifacts + '/home-ar-mobile.png',
    fullPage: true,
    caret: 'initial',
  });
  const menu = mobile.locator('.mobile-menu > button');
  await menu.click();
  await mobile
    .locator('.mobile-menu nav')
    .getByRole('link', { name: 'تواصل معنا', exact: true })
    .click();
  await mobile.waitForURL('**/ar/iletisim');
  await mobile.locator('header .language-menu > summary').click();
  await mobile
    .locator('header .language-menu')
    .getByRole('link', { name: 'Türkçe' })
    .click();
  await mobile.waitForURL('**/tr/iletisim');
  await mobile.goto('/');
  await mobile.waitForURL('**/tr');
  await mobile
    .getByRole('heading', { name: 'Her alan için doğru çözüm', exact: true })
    .waitFor();
  await mobile.locator('.hero-image img').evaluate((image) => image.decode());
  await checkNoOverflow(mobile);
  await mobile.screenshot({
    path: artifacts + '/home-tr-mobile.png',
    fullPage: true,
    caret: 'initial',
  });
  await mobileContext.close();

  await page.goto('/tr/urunler?q=palet');
  assert.equal((await page.locator('.product-card').count()) > 0, true);
  await page.locator('.product-card h3 a').first().click();
  await page.locator('.gallery-stage').waitFor();
  const zoom = page.getByRole('button', { name: 'Görseli büyüt' });
  if (await zoom.count()) {
    await zoom.click();
    assert.equal(await page.locator('.image-dialog').isVisible(), true);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.image-dialog').isVisible(), false);
  }
  await checkNoOverflow(page);
  await page.screenshot({
    path: artifacts + '/product.png',
    fullPage: true,
    caret: 'initial',
  });

  await page.goto('/admin');
  await page.waitForURL('**/admin/giris');
  await page.getByLabel('E-posta').fill(email);
  await page.getByLabel('Parola', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Giriş yap' }).click();
  await page.waitForURL('**/admin');
  await heading('Genel Bakış');
  await page.screenshot({
    path: artifacts + '/admin.png',
    fullPage: true,
    caret: 'initial',
  });

  await page.goto('/admin/site');
  await heading('Siteyi Düzenle');
  await page.getByLabel('Düzenlenen bölüm').selectOption('hero');
  const title = page.getByLabel('Başlık', { exact: true }).first();
  const oldTitle = await title.inputValue();
  await title.fill('Önizleme ' + key);
  const frame = page.frameLocator('iframe');
  await frame
    .getByRole('heading', { name: 'Önizleme ' + key, exact: true })
    .waitFor();
  await page.getByRole('button', { name: 'Mobil önizleme' }).click();
  assert.equal(
    await page
      .locator('iframe')
      .evaluate((node) => node.contentWindow.innerWidth),
    390,
  );
  await page.screenshot({
    path: artifacts + '/editor.png',
    fullPage: true,
    caret: 'initial',
  });
  await page.getByRole('button', { name: 'Siteyi yayınla' }).click();
  await page
    .getByRole('status')
    .filter({ hasText: 'Değişiklikler kaydedildi.' })
    .waitFor();
  assert.equal(
    (await (await context.request.get('/tr')).text()).includes(
      'Önizleme ' + key,
    ),
    true,
  );
  await title.fill(oldTitle);
  await page.getByRole('button', { name: 'Siteyi yayınla' }).click();
  await page
    .getByRole('status')
    .filter({ hasText: 'Değişiklikler kaydedildi.' })
    .waitFor();
  assert.equal(
    (await (await context.request.get('/tr')).text()).includes(
      'Önizleme ' + key,
    ),
    false,
  );

  const src = await readFile('public/seed/logo.webp');
  const upload = await context.request.post(
    '/api/admin/media?filename=' + key + '.webp&alt=Test',
    { headers: { Origin: origin, 'Content-Type': 'image/webp' }, data: src },
  );
  assert.equal(upload.status(), 201, await upload.text());
  const library = await upload.json();
  mediaId = library.id;
  assert.match(
    (await context.request.get('/media/' + mediaId + '?w=480')).headers()[
      'content-type'
    ],
    /image\/webp/,
  );
  const category = await post('category', {
    slug: key,
    parentId: null,
    position: 99,
    published: true,
    data: {
      name: t('QA Kategori'),
      description: t(),
      image: asset(),
      seo: seo(),
      placeholder: false,
    },
  });
  categoryId = category.id;
  const product = {
    slug: key,
    categoryId,
    status: 'published',
    featured: false,
    price: '100.10',
    discount: '90.00',
    priceVisible: true,
    data: {
      name: t('QA Ürün ' + key, 'QA Product ' + key, 'منتج الاختبار'),
      description: t('Test açıklama'),
      short: t('Test kısa açıklama'),
      sku: key,
      gallery: [asset('/media/' + mediaId, 'Test')],
      specs: [
        {
          label: t('Malzeme', 'Material', 'المادة'),
          value: t('Test', 'Test', 'اختبار'),
        },
      ],
      variants: [{ id: 'test', name: t('Test seçeneği') }],
      availability: 'in-stock',
      seo: seo(),
      placeholder: false,
    },
  };
  productId = (await post('product', product)).id;
  await page.goto('/admin/urunler/' + productId);
  await heading('QA Ürün ' + key);
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page
    .getByLabel('Kısa açıklama', { exact: true })
    .fill('Reviewed product details');
  await page
    .getByRole('button', { name: 'Kaydet', exact: true })
    .first()
    .click();
  await page
    .getByRole('status')
    .filter({ hasText: 'Değişiklikler kaydedildi.' })
    .first()
    .waitFor();
  await page.goto('/en/urun/' + key);
  await heading('QA Product ' + key);
  assert.equal(
    await page
      .getByText('Reviewed product details', { exact: true })
      .isVisible(),
    true,
  );
  const deniedMediaDelete = await context.request.delete('/api/admin/media', {
    headers: { Origin: origin },
    data: { id: mediaId },
  });
  assert.equal(deniedMediaDelete.status(), 409);

  await post('price-visibility', { showPrices: true });
  showPricesChanged = true;
  const adjustment = {
    scope: 'categories',
    ids: [categoryId],
    kind: 'percentage',
    direction: 'increase',
    amount: '12.50',
  };
  const preview = await post('prices-preview', adjustment);
  assert.equal(preview.changes[0].next, '112.61');
  assert.equal(preview.changes[0].nextDiscount, '101.25');
  batchId = (
    await post('prices-apply', { adjustment, fingerprint: preview.fingerprint })
  ).id;
  await post(
    'prices-apply',
    { adjustment, fingerprint: preview.fingerprint },
    409,
  );
  await post('prices-restore', { id: batchId });
  assert.equal(
    (await post('prices-preview', adjustment)).changes[0].old,
    '100.10',
  );

  const now = Date.now();
  const campaign = {
    enabled: true,
    kind: 'percent',
    amount: '25',
    startsAt: new Date(now - 60000).toISOString(),
    endsAt: new Date(now + 3600000).toISOString(),
    data: {
      content: section('QA Kampanya ' + key),
      productIds: [productId],
      categoryIds: [],
    },
  };
  campaignId = (await post('campaign', campaign)).id;
  await page.goto('/tr/urun/' + key);
  await heading('QA Ürün ' + key);
  assert.match(await page.locator('.detail-price').innerText(), /75,08/);
  await post('campaign', {
    ...campaign,
    id: campaignId,
    endsAt: new Date(now - 1000).toISOString(),
  });
  await page.reload();
  assert.match(await page.locator('.detail-price').innerText(), /90,00/);
  await page.getByRole('button', { name: 'Çantaya ekle' }).click();
  await page
    .getByRole('button', { name: 'Alışveriş çantası', exact: true })
    .click();
  await page
    .getByRole('dialog', { name: 'Alışveriş çantası' })
    .getByRole('link', { name: 'Alışveriş çantası', exact: true })
    .click();
  await heading('Teklif talebi');
  await page.getByRole('button', { name: 'Adet +' }).click();
  const wa = await page
    .getByRole('link', { name: 'WhatsApp ile gönder' })
    .getAttribute('href');
  assert.match(decodeURIComponent(wa), new RegExp('2 × QA Ürün ' + key));
  await page.getByLabel('Ad soyad').fill('QA ' + key);
  await page.getByLabel('Telefon', { exact: true }).fill(phone);
  await page.getByLabel('E-posta', { exact: true }).fill(key + '@example.test');
  await page.getByRole('button', { name: 'Talebi gönder' }).click();
  await heading('Talebiniz alındı.');
  const requestId = await page.locator('.quote-success code').innerText();
  await page.goto('/admin/talepler?q=' + requestId);
  await heading('Sipariş Talepleri');
  const record = page.locator('.request-record');
  await record.locator('summary').click();
  assert.match(
    await record.innerText(),
    new RegExp('QA Ürün ' + key + '[\\s\\S]*Test seçeneği[\\s\\S]*2'),
  );
  if (process.env.MIRBAHCE_TEST_SMTP === 'true') {
    const sent = record.getByText('Gönderildi', { exact: true });
    for (let attempt = 0; attempt < 5 && !(await sent.isVisible()); attempt++) {
      await page.reload({ waitUntil: 'networkidle' });
      await record.locator('summary').click();
    }
    await sent.waitFor({ timeout: 5000 });
  }
  await record
    .getByRole('combobox', { name: 'Durum', exact: true })
    .selectOption('quoted');
  await record.getByLabel('İç notlar').fill('QA notu');
  await record.getByRole('button', { name: 'Talebi güncelle' }).click();
  await record
    .locator('summary')
    .getByText('Teklif Gönderildi', { exact: true })
    .waitFor();
  await page.reload();
  await record
    .locator('summary')
    .getByText('Teklif Gönderildi', { exact: true })
    .waitFor();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin');
  await heading('Genel Bakış');
  await checkNoOverflow(page);
  await page.screenshot({
    path: artifacts + '/admin-mobile.png',
    fullPage: true,
    caret: 'initial',
  });
  await page.locator('.admin-mobile-nav > summary').click();
  await page
    .locator('.admin-mobile-nav')
    .getByRole('link', { name: 'Ürünler', exact: true })
    .click();
  await page.waitForURL('**/admin/urunler');
  await heading('Ürünler');
  assert.deepEqual(runtimeErrors, []);
  console.log(
    'Passed desktop/mobile/RTL, login and access control, live editor, product and media, exact pricing, campaign expiry, quotation, request status and discovery checks.',
  );
  console.log(
    'QA request ID ' + requestId + ' remains for optional inspection.',
  );
} finally {
  if (campaignId) await post('campaign-delete', { id: campaignId });
  if (productId) await post('product-delete', { id: productId });
  if (categoryId) await post('category-delete', { id: categoryId });
  if (mediaId)
    await context.request.delete('/api/admin/media', {
      headers: { Origin: origin },
      data: { id: mediaId },
    });
  if (showPricesChanged) await post('price-visibility', { showPrices: false });
  await browser.close();
}
