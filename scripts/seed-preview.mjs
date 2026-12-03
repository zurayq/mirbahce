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
function installPreviewNotice(data) {
  const kvkk = data.pages.find(page => page.slug === 'kvkk');
  if (!kvkk) throw new Error('Preview fixture needs the KVKK page.');
  kvkk.published = true;
  kvkk.content.title = {
    tr: 'KVKK Aydınlatma Metni (Demo)', en: 'Privacy notice (demo)',
    ar: 'إشعار الخصوصية (معاينة)', ru: 'Уведомление о конфиденциальности (демо)',
  };
  kvkk.content.description = {
    tr: 'Yalnızca test ortamı. Gerçek kişisel veri girmeyin.',
    en: 'Disposable preview only. Do not enter real personal data.',
    ar: 'هذه معاينة للاختبار فقط. لا تدخل بيانات شخصية حقيقية.',
    ru: 'Только тестовый просмотр. Не вводите реальные персональные данные.',
  };
}
try {
  await cx.beginTransaction();
  const [[site]] = await cx.execute('SELECT data FROM site WHERE id=1 FOR UPDATE');
  if (!site) throw new Error('Run db:init before seeding the preview.');
  const [[{ existing }]] = await cx.query('SELECT COUNT(*) AS existing FROM products');
  if (process.argv.includes('--refresh-defaults')) {
    const [[settings]] = await cx.query('SELECT data FROM commerce_settings WHERE id=1 FOR UPDATE');
    const delivery = settings && (typeof settings.data === 'string' ? JSON.parse(settings.data) : settings.data);
    const recognized = delivery?.policies === 'Disposable preview only. No actual purchase.';
    if (process.argv.includes('--repair-checkout')) {
      if (!recognized) throw new Error('Checkout repair only applies to a recognized disposable Mirbahçe demo.');
      const data = typeof site.data === 'string' ? JSON.parse(site.data) : site.data;
      installPreviewNotice(data);
      await cx.execute('UPDATE site SET data=? WHERE id=1', [JSON.stringify(data)]);
      if (!delivery.enabled || !delivery.pickup && !delivery.delivery) {
        delivery.enabled = true;
        if (!delivery.pickup && !delivery.delivery) delivery.pickup = true;
        if (delivery.pickup && !delivery.pickupAddress) delivery.pickupAddress = 'Mirbahçe QA showroom';
        await cx.execute('UPDATE commerce_settings SET data=? WHERE id=1', [JSON.stringify(delivery)]);
      }
    }
    if (recognized) {
      const [migration] = await cx.execute("INSERT IGNORE INTO app_migrations (name) VALUES ('disposable-preview-inherited-prices-500')");
      if (migration.affectedRows) {
        const [rows] = await cx.query("SELECT id,price,data FROM products WHERE price IN ('10.00','500.00') FOR UPDATE");
        const known = new Set(products.map(product => product.id));
        for (const row of rows) {
          if (!known.has(row.id)) continue;
          const data = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
          data.variants = (data.variants ?? []).map(variant => variant.price === row.price
            ? { ...variant, price: undefined } : variant);
          await cx.execute('UPDATE products SET price=?,data=? WHERE id=?', ['500.00', JSON.stringify(data), row.id]);
        }
        const region = delivery.regions?.find(item => item.name === 'Ankara' && item.fee === '0.00');
        if (region) {
          region.fee = '200.00';
          await cx.execute('UPDATE commerce_settings SET data=? WHERE id=1', [JSON.stringify(delivery)]);
        }
      }
    }
    await cx.commit();
  } else {
    if (Number(existing)) throw new Error('Preview seed only runs against an empty catalogue.');
    const data = typeof site.data === 'string' ? JSON.parse(site.data) : site.data;
    data.showPrices = true;
    data.currency = 'TRY';
    installPreviewNotice(data);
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
    // Inventory is stored in pieces. Seed one package in total per product,
    // on its first published option. Without a declared size use one QA piece.
    const previewPackage = (value) =>
      Number.isSafeInteger(value) && value > 0 && value <= 100_000_000 ? value : null;
    for (const product of products) {
      const price = '500.00';
      const { data } = product;
      const packageSpec = data.specs.find(spec => /^(paket adedi|paketteki adet|paket içi)$/i.test(spec.label.tr.trim()));
      const units = packageSpec?.value.tr?.trim().match(/^(\d+)(?:\s+(?:adet|pcs?|pieces?))?$/i)?.[1];
      const packageSize = previewPackage(data.packageSize) ?? previewPackage(Number(units)) ?? 1;
      const variants = (data.variants ?? []).map(variant => ({
        ...variant, price: undefined, priceVisible: true,
        packageSize: previewPackage(variant.packageSize) ?? packageSize, availability: undefined,
      }));
      const available = variants.filter(variant => variant.published !== false);
      await cx.execute('INSERT INTO products (id,slug,category_id,status,featured,price,price_visible,data) VALUES (?,?,?,?,?,?,1,?)', [
        product.id, product.slug, ids.get(product.category), product.status, product.featured, price,
        JSON.stringify({ ...data, availability: '', wholesale: undefined, packageSize, variants }),
      ]);
      for (const [position, variant] of (variants.length ? available : [{ id: '', packageSize }]).entries()) {
        await cx.execute('INSERT INTO inventory (product_id,variant,quantity,threshold,tracking,exact_public) VALUES (?,?,?,0,1,0)',
          [product.id, variant.id, position === 0 ? variant.packageSize : 0]);
      }
    }
    await cx.execute('INSERT INTO commerce_settings (id,data) VALUES (1,?) ON DUPLICATE KEY UPDATE data=VALUES(data)', [
      JSON.stringify({
        enabled: true, pickup: true, pickupAddress: 'Mirbahçe QA showroom',
        delivery: true, regions: [{ name: 'Ankara', fee: '200.00' }],
        minimum: '0.00', policies: 'Disposable preview only. No actual purchase.',
        emails: Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM),
      }),
    ]);
    await cx.execute("INSERT IGNORE INTO app_migrations (name) VALUES ('disposable-preview-inherited-prices-500')");
    await cx.commit();
    console.log(`Seeded ${products.length} products at ₺500 with one preview package per product and ₺200 demo delivery.`);
  }
} catch (error) {
  await cx.rollback();
  throw error;
} finally {
  await cx.end();
}
