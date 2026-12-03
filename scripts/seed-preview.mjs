import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import nextEnv from '@next/env';
import mysql from 'mysql2/promise';

nextEnv.loadEnvConfig(process.cwd(), true);
const { APP_ORIGIN, DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = process.env;
if (!process.argv.includes('--disposable') ||
    !/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(APP_ORIGIN ?? '') ||
    !/^(localhost|127\.0\.0\.1)$/.test(DB_HOST ?? '') ||
    !/^mirbahce_(?:qa|preview)(?:_\w+)?$/.test(DB_NAME ?? '') ||
    process.env.INDEXING_DISABLED !== 'true') {
  throw new Error('Requires an explicit --disposable flag and an isolated loopback, non-indexing QA database.');
}
const fromFile = async file => JSON.parse(await readFile(new URL(file, import.meta.url), 'utf8'));
const [categories, products] = await Promise.all([
  fromFile('../data/catalogue/categories.json'), fromFile('../data/catalogue/products.json'),
]);
const cx = await mysql.createConnection({
  host: DB_HOST, port: Number(DB_PORT || 3306), database: DB_NAME,
  user: DB_USER, password: DB_PASSWORD, charset: 'utf8mb4',
});
try {
  await cx.beginTransaction();
  const [[site]] = await cx.execute('SELECT data FROM site WHERE id=1 FOR UPDATE');
  if (!site) throw new Error('Run db:init before seeding the preview.');
  const [[{ existing }]] = await cx.query('SELECT COUNT(*) AS existing FROM products');
  if (Number(existing)) throw new Error('Preview seed only runs against an empty catalogue.');
  const data = typeof site.data === 'string' ? JSON.parse(site.data) : site.data;
  data.showPrices = true;
  const kvkk = data.pages.find(page => page.slug === 'kvkk');
  if (!kvkk) throw new Error('Preview fixture needs the KVKK page.');
  kvkk.published = true;
  kvkk.content.description = {
    tr: 'Yalnızca test ortamı. Gerçek kişisel veri girmeyin.',
    en: 'Disposable preview only. Do not enter real personal data.',
    ar: 'هذه معاينة للاختبار فقط. لا تدخل بيانات شخصية حقيقية.',
    ru: 'Только тестовый просмотр. Не вводите реальные персональные данные.',
  };
  await cx.execute('UPDATE site SET data=? WHERE id=1', [JSON.stringify(data)]);
  const ids = new Map();
  for (const cat of categories) {
    const id = randomUUID();
    await cx.execute('INSERT INTO categories (id,slug,parent_id,position,published,data) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE id=categories.id', [
      id, cat.slug, cat.parent ? (ids.get(cat.parent) || null) : null, cat.position, cat.published, JSON.stringify(cat.data),
    ]);
    const [[stored]] = await cx.execute('SELECT id FROM categories WHERE slug=?',[cat.slug]);
    ids.set(cat.slug, stored.id);
  }
  for (const [index, product] of products.entries()) {
    const price = (150 + index * 15).toFixed(2);
    const variants = product.data.variants ?? [];
    const available = variants.filter(variant => variant.published !== false);
    await cx.execute('INSERT INTO products (id,slug,category_id,status,featured,price,price_visible,data) VALUES (?,?,?,?,?,?,1,?)', [
      product.id, product.slug, ids.get(product.category), product.status, product.featured, price,
      JSON.stringify({ ...product.data, availability: '', wholesale: undefined, packageSize: 1, variants: variants.map(variant => ({
        ...variant, price, priceVisible: true, packageSize: 1, availability: undefined,
      })) }),
    ]);
    for (const [position, variant] of (available.length ? available : [{ id: '' }]).entries()) {
      await cx.execute('INSERT INTO inventory (product_id,variant,quantity,threshold,tracking,exact_public) VALUES (?,?,?,0,1,0)',
        [product.id, variant.id, position === 0 ? 1 : 0]);
    }
  }
  await cx.execute('INSERT INTO commerce_settings (id,data) VALUES (1,?) ON DUPLICATE KEY UPDATE data=VALUES(data)', [
    JSON.stringify({
      enabled: true, pickup: true, pickupAddress: 'Mirbahçe QA showroom',
      delivery: true, regions: [{ name: 'Ankara', fee: '0.00' }],
      minimum: '0.00', policies: 'Disposable preview only. No actual purchase.',
      emails: Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM),
    }),
  ]);
  await cx.commit();
  console.log(`Seeded ${products.length} products with preview prices and stock only.`);
} catch (error) {
  await cx.rollback();
  throw error;
} finally {
  await cx.end();
}
