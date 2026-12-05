import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import nextEnv from '@next/env';
import mysql from 'mysql2/promise';
import { chromium, request } from '@playwright/test';

nextEnv.loadEnvConfig(process.cwd(), true);
const origin = process.env.MIRBAHCE_TEST_ORIGIN || 'http://localhost:3000';
const email = process.env.MIRBAHCE_TEST_EMAIL;
const password = process.env.MIRBAHCE_TEST_PASSWORD;
const local = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
if (
  !email ||
  !password ||
  !local.test(origin) ||
  !local.test(process.env.APP_ORIGIN || origin) ||
  !/^(localhost|127\.0\.0\.1)$/.test(process.env.DB_HOST || '127.0.0.1')
)
  throw new Error('Use a local disposable database and test admin.');
const conn = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});
const [[site]] = await conn.query('SELECT data FROM site WHERE id=1');
const [[sales]] = await conn.query(
  'SELECT data FROM commerce_settings WHERE id=1',
);
const settings =
  typeof site.data === 'string' ? JSON.parse(site.data) : site.data;
const ids = [randomUUID(), randomUUID()];
const pickupId = randomUUID();
const product = randomUUID(),
  slug = 'commerce-qa-' + product.slice(0, 8);
const t = (tr) => ({ tr, en: tr, ar: '', ru: tr });
const seo = {
  title: t(''),
  description: t(''),
  image: '',
  canonical: '',
  index: false,
};
const variant = {
  id: 'green',
  name: t('Green'),
  hex: '#26382d',
  sku: 'QA-GREEN',
  price: '70.00',
  published: true,
  gallery: [{ src: '/seed/logo.webp', alt: t('QA') }],
};
const data = {
  name: t('QA Commerce'),
  description: t('QA fixture'),
  short: t('QA fixture'),
  gallery: [{ src: '/seed/logo.webp', alt: t('QA') }],
  sku: 'QA',
  specs: [],
  variants: [variant],
  availability: 'in-stock',
  seo,
  placeholder: false,
  wholesale: {
    minimum: 1,
    increment: 1,
    tiers: [{ kind: 'fixed', quantity: 3, amount: '55.50' }],
  },
};
const api = await request.newContext({
  baseURL: origin,
  extraHTTPHeaders: { Origin: origin },
});
const guest = await request.newContext({
  baseURL: origin,
  extraHTTPHeaders: { Origin: origin },
});
let browser;
async function quantity() {
  const [[row]] = await conn.query(
    'SELECT quantity FROM inventory WHERE product_id=?',
    [product],
  );
  return row.quantity;
}
async function body(response, code) {
  const text = await response.text();
  assert.equal(response.status(), code, text);
  return JSON.parse(text);
}
try {
  await conn.query('UPDATE site SET data=? WHERE id=1', [
    JSON.stringify({
      ...settings,
      showPrices: true,
      pages: settings.pages.map(page => page.slug === 'kvkk' ? {
        ...page, published: true, content: { ...page.content, title: t('Privacy notice'), description: t('Test fixture only. Do not enter real data.') },
      } : page),
      languages: ['tr', 'en', 'ar', 'ru'],
    }),
  ]);
  await conn.query(
    "INSERT INTO products (id,slug,status,price,price_visible,data) VALUES (?,?,'published',80,1,?)",
    [product, slug, JSON.stringify(data)],
  );
  await body(
    await api.post('/api/admin/login', { data: { email, password } }),
    200,
  );
  const put = (data) => api.post('/api/admin/commerce', { data });
  const stock = (quantity, tracking, baseline) =>
    put({
      kind: 'stock',
      id: product,
      variant: 'green',
      quantity,
      tracking,
      baseline,
      exact: false,
      threshold: 2,
    });
  const before = await guest.get('/ru/urun/' + slug + '?variant=green');
  assert.doesNotMatch(await before.text(), /<p class="availability"/);
  await body(await stock(null, true, null), 400);
  await body(await stock(null, false, null), 200);
  assert.equal(await quantity(), null);
  const blank = await guest.get('/ru/urun/' + slug + '?variant=green');
  assert.doesNotMatch(await blank.text(), /<p class="availability"/);
  await body(
    await put({
      kind: 'stock',
      id: product,
      variant: 'green',
      baseline: null,
      tracking: true,
      exact: false,
      quantity: 5,
      threshold: 2,
    }),
    200,
  );
  await body(
    await put({
      kind: 'settings',
      value: {
        enabled: true,
        pickup: true,
        pickupAddress: 'QA only',
        delivery: true,
        regions: [{ name: 'QA Region', fee: '11.50' }],
        minimum: '0',
        policies: 'QA only',
        emails: process.env.MIRBAHCE_TEST_ORDER_MAIL === 'true',
      },
    }),
    200,
  );
  await conn.query('UPDATE products SET price=NULL WHERE id=?', [product]);
  const english = await guest.get('/en/urunler?q=QA+Commerce');
  const card = (await english.text()).match(/<article class="product-card"[\s\S]*?<\/article>/)?.[0] ?? '';
  assert.ok(card.includes('QA Commerce') && card.includes('70.00') && card.includes('?variant=green'),
    'Catalogue card shows the public variant-only price and links to the same variant');
  const englishProduct = await guest.get('/en/urun/' + slug + '?variant=green');
  assert.ok(/>Add to (cart|bag)<\/button>/i.test(await englishProduct.text()),
    'A priced variant has Add to cart on the English product page');
  const selection = {
    locale: 'ru',
    method: 'delivery',
    region: 'QA Region',
    items: [{ id: product, variant: 'green', quantity: 3 }],
  };
  const writeAvailability = (parent, child) => conn.query('UPDATE products SET data=? WHERE id=?', [
    JSON.stringify({ ...data, availability: parent, variants: [{ ...variant, availability: child }] }), product,
  ]);
  await body(await stock(5, false, 5), 200);
  for (const [parent, child] of [['out-of-stock', 'in-stock'], ['in-stock', 'out-of-stock']]) {
    await writeAvailability(parent, child);
    const unavailable = await guest.put('/api/checkout', { data: selection });
    assert.equal(unavailable.status(), 409, await unavailable.text());
  }
  await writeAvailability('in-stock');
  await body(await stock(5, true, 5), 200);
  const review = await body(
    await guest.put('/api/checkout', { data: selection }),
    200,
  );
  assert.equal(review.summary.lines[0].unit, '55.50');
  assert.equal(review.summary.total, '178.00');
  const order = {
    ...selection,
    name: 'QA customer',
    company: '',
    email: slug + '@example.test',
    phone: '5555555555',
    message: '',
    website: '',
    district: 'QA District',
    address: 'QA Street 100',
    acknowledge: true,
    privacyAcknowledged: true,
    noticeVersion: review.noticeVersion,
    review: review.review,
  };
  await body(
    await guest.post('/api/checkout', {
      data: { ...order, id: ids[0], review: '0'.repeat(64) },
    }),
    409,
  );
  await body(await guest.post('/api/checkout', {
    data: { ...order, id: ids[0], privacyAcknowledged: undefined },
  }), 400);
  await body(await guest.post('/api/checkout', {
    data: { ...order, id: ids[0], privacyAcknowledged: false },
  }), 400);
  await body(await guest.post('/api/checkout', {
    data: { ...order, id: ids[0], noticeVersion: '0'.repeat(64) },
  }), 409);
  assert.equal(await quantity(), 5, 'Missing or stale notice acknowledgment must not reserve inventory');
  const [[prior]] = await conn.execute('SELECT id FROM commerce_orders WHERE id=?', [ids[0]]);
  assert.equal(prior, undefined, 'The server must not store an order without the notice acknowledgment');
  const first = await body(
    await guest.post('/api/checkout', { data: { ...order, id: ids[0] } }),
    201,
  );
  assert.deepEqual(
    await body(
      await guest.post('/api/checkout', { data: { ...order, id: ids[0] } }),
      201,
    ),
    first,
  );
  await body(await guest.post('/api/checkout', { data: { ...order, id: ids[1] } }), 409);
  const [[saved]] = await conn.execute('SELECT snapshot FROM commerce_orders WHERE id=?', [ids[0]]);
  const snapshot = typeof saved.snapshot === 'string' ? JSON.parse(saved.snapshot) : saved.snapshot;
  assert.equal(snapshot.privacyNotice.version, review.noticeVersion);
  assert.ok(Number.isFinite(Date.parse(snapshot.privacyNotice.acknowledgedAt)));
  assert.equal(await quantity(), 2, 'Checkout immediately reserves the order stock');
  const update = (id, status) => put({ kind: 'order', id, status, paid: false, notes: '' });
  const winner = ids[0];
  await body(await stock(null, false, 2), 409);
  const preview = await body(await put({ kind: 'order-preview', id: winner, paid: false }), 200);
  assert.match(preview.html, /bgcolor="#163e32"/);
  assert.match(preview.html, /data:image\/png;base64,/);
  assert.match(preview.html, /QA Commerce/);
  assert.match(preview.html, /178,00/);
  await body(await update(winner, 'accepted'), 200);
  await body(await update(winner, 'accepted'), 200);
  assert.equal(await quantity(), 2, 'Accepting a reserved order does not decrement stock again');
  await Promise.all([update(winner, 'cancelled'), update(winner, 'cancelled')]).then(responses =>
    responses.forEach(response => assert.equal(response.status(), 200)));
  assert.equal(await quantity(), 5, 'Cancellation restores stock once');
  if (process.env.MIRBAHCE_TEST_ORDER_MAIL === 'true') {
    let delivered = 0;
    for (let attempt = 0; attempt < 24 && delivered !== 4; attempt++) {
      const [[row]] = await conn.query(
        "SELECT COUNT(*) AS total FROM commerce_mail WHERE order_id IN (?,?) AND state='sent'",
        ids,
      );
      delivered = Number(row.total);
      if (delivered !== 4)
        await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.equal(
      delivered,
      4,
      'Customer and admin messages are sent once per event',
    );
  }
  for (const path of [
    '/admin',
    '/admin/satis',
    '/admin/stok',
    '/admin/siparisler',
    '/admin/site',
    '/admin/google',
  ]) {
    assert.equal((await api.get(path)).status(), 200, path);
  }
  const rejected = await guest.get(
    first.path.replace(/[a-f0-9]{64}$/, '0'.repeat(64)),
  );
  assert.equal((await rejected.text()).includes('QA Commerce'), false);
  browser = await chromium.launch({
    executablePath: process.env.MIRBAHCE_TEST_CHROME || undefined,
  });
  const page = await browser.newPage({
    baseURL: origin,
    viewport: { width: 390, height: 844 },
  });
  await page.goto('/ru/urun/' + slug + '?variant=green');
  await page.getByRole('heading', { name: 'QA Commerce' }).waitFor();
  await page.getByRole('button', { name: 'В корзину', exact: true }).click();
  await page.getByRole('button', { name: 'Корзина', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Корзина' })
    .getByText('QA Commerce')
    .waitFor();
  await page
    .getByRole('dialog', { name: 'Корзина' })
    .getByRole('link', { name: 'Оформление заказа', exact: true })
    .click();
  await page
    .getByRole('heading', { name: 'Оформление заказа', exact: true })
    .waitFor();
  const pickupAddressField = page.getByLabel('Адрес (Необязательно)', { exact: true });
  await pickupAddressField.waitFor({ state: 'visible' });
  assert.equal(await pickupAddressField.isVisible(), true);
  assert.equal(await pickupAddressField.getAttribute('required'), null);
  assert.equal(await page.locator('.checkout-map').count(), 0);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  if (process.env.MIRBAHCE_TEST_OUTPUT) {
    await mkdir(process.env.MIRBAHCE_TEST_OUTPUT, { recursive: true });
    for (const [width, label] of [[390, 'mobile'], [1440, 'desktop']]) {
      await page.setViewportSize({ width, height: 880 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: process.env.MIRBAHCE_TEST_OUTPUT + '/' + label + '-checkout.png' });
    }
  }
  await page.goto(first.path);
  await page.locator('.order-items').getByText('QA Commerce', { exact: true }).waitFor();
  await page.locator('.order-items').getByText('Green', { exact: true }).waitFor();
  for (const lang of ['tr', 'en', 'ar', 'ru']) {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/' + lang);
      await page.getByRole('heading', { level: 1 }).first().waitFor();
      assert.equal(
        await page.locator('html').getAttribute('dir'),
        lang === 'ar' ? 'rtl' : 'ltr',
      );
      const viewport = await page.evaluate(() => ({
        layout: document.documentElement.scrollWidth,
        visible: innerWidth,
        outside: [...document.querySelectorAll('body *')].filter(node =>
          !node.closest('[inert],dialog,.mb-featured-rail') &&
          (node.getBoundingClientRect().right > innerWidth + 1 ||
            node.getBoundingClientRect().left < -1),
        ).slice(0, 10).map(node => node.getAttribute('class') || node.tagName),
      }));
      assert(viewport.layout <= viewport.visible, `Homepage overflow in ${lang} at ${width}px: ${JSON.stringify(viewport)}`);
    }
  }
  await body(await stock(0, true, 5), 200);
  await page.goto('/tr/urun/' + slug + '?variant=green');
  await page
    .locator('.product-info .availability')
    .getByText('Tükendi', { exact: true })
    .waitFor();
  await body(await stock(null, false, 0), 200);
  const pickup = { ...selection, method: 'pickup', region: '', items: [{ id: product, variant: 'green', quantity: 1 }] };
  const pickupReview = await body(await guest.put('/api/checkout', { data: pickup }), 200);
  assert.equal(pickupReview.summary.shipping, '0.00');
  const pickupOrder = await body(await guest.post('/api/checkout', { data: {
    ...order, ...pickup, id: pickupId, address: '', district: '', review: pickupReview.review, noticeVersion: pickupReview.noticeVersion,
  } }), 201);
  assert.equal((await guest.get(pickupOrder.path)).status(), 200);
  const adminPage = await browser.newPage({
    baseURL: origin,
    storageState: await api.storageState(),
  });
  await adminPage.goto('/admin/stok?q=QA+Commerce');
  await adminPage.getByText('Stok yapılandırılmadı', { exact: true }).first().waitFor();
  assert.equal(
    await adminPage.getByLabel('Stok adedi', { exact: true }).inputValue(),
    '',
  );
  console.log(
    'Commerce smoke passed: manual unavailability with tracking off, decimal wholesale, delivery and pickup, stale totals, idempotent submit, checkout stock reservation, cancellation/restock, secure tracking, bag/checkout, four responsive locales.',
  );
} finally {
  await browser?.close();
  await conn.query('DELETE FROM commerce_orders WHERE id IN (?,?,?)', [...ids, pickupId]);
  await conn.query('DELETE FROM inventory_history WHERE product_id=?', [
    product,
  ]);
  await conn.query('DELETE FROM products WHERE id=?', [product]);
  if (sales)
    await conn.query('UPDATE commerce_settings SET data=? WHERE id=1', [
      typeof sales.data === 'string' ? sales.data : JSON.stringify(sales.data),
    ]);
  else await conn.query('DELETE FROM commerce_settings WHERE id=1');
  await conn.query('UPDATE site SET data=? WHERE id=1', [
    JSON.stringify(settings),
  ]);
  await conn.end();
  await guest.dispose();
  await api.dispose();
}
