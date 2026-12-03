import mysql from 'mysql2/promise';
import { readFile } from 'node:fs/promises';
import { applyCatalogueRelease, auditCatalogueAssets } from './catalogue-release.mjs';
import { randomUUID } from 'node:crypto';
import nextEnv from '@next/env';
import ts from 'typescript';
import { createRequire } from 'node:module';
import {
  makeStockNullable,
  installCategoryPhotography,
  consolidateWasteCategories,
  cleanKnownFixtures,
} from './catalogue-migrations.mjs';
nextEnv.loadEnvConfig(process.cwd(), true);
if (!process.env.DB_NAME || !process.env.DB_USER)
  throw new Error('Set DB_NAME and DB_USER first.');
const sql = await readFile(
  new URL('../db/schema.sql', import.meta.url),
  'utf8',
);
const commerceSql = await readFile(
  new URL('../db/commerce.sql', import.meta.url),
  'utf8',
);
const workspaceSql = await readFile(new URL('../db/inventory-workspace.sql', import.meta.url), 'utf8');
const operationsSql = await readFile(new URL('../db/operations.sql', import.meta.url), 'utf8');
const connection = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  charset: 'utf8mb4',
  ssl: process.env.DB_TLS === 'true' ? { rejectUnauthorized: true } : undefined,
});
const source = await readFile(
  new URL('../src/lib/defaults.ts', import.meta.url),
  'utf8',
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const defaultsModule = { exports: {} };
new Function('exports', 'module', 'require', compiled)(
  defaultsModule.exports,
  defaultsModule,
  createRequire(import.meta.url),
);
const { siteDefaults } = defaultsModule.exports;
const seed = process.argv.includes('--seed');
try {
  const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
  const [seedCategories, seedProducts, legacy] = seed ? await Promise.all([
    readJson('../data/catalogue/categories.json'),
    readJson('../data/catalogue/products.json'),
    readJson('../db/wordpress-seed.json'),
  ]) : [[], [], null];
  if (seed) await auditCatalogueAssets(seedCategories, seedProducts);
  await connection.query("SET time_zone='+00:00'");
  for (const statement of (sql + ';' + commerceSql + ';' + workspaceSql + ';' + operationsSql)
    .split(';')
    .map((value) => value.trim())
    .filter(Boolean))
    await connection.query(statement);
  await makeStockNullable(connection);
  for (const [table, column, definition] of [
    ['requests', 'notification_attempts', 'INT UNSIGNED NOT NULL DEFAULT 0'],
    ['request_items', 'variant_id', "VARCHAR(180) NOT NULL DEFAULT ''"],
  ]) {
    const [[{ found }]] = await connection.execute(
      'SELECT COUNT(*) AS found FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?',
      [table, column],
    );
    if (!found) await connection.query('ALTER TABLE ' + table + ' ADD COLUMN ' + column + ' ' + definition);
  }
  await connection.beginTransaction();
  await connection.execute('INSERT IGNORE INTO site (id,data) VALUES (1,?)', [
    JSON.stringify(siteDefaults),
  ]);
  const [localized] = await connection.execute(
    "INSERT IGNORE INTO app_migrations (name) VALUES ('commerce-locales-and-drafts')",
  );
  if (localized.affectedRows) {
    const [[row]] = await connection.execute(
      'SELECT data FROM site WHERE id=1 FOR UPDATE',
    );
    const config =
      typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
    if (!config.languages.includes('ru')) config.languages.push('ru');
    function fill(current, defaults) {
      if (
        !current ||
        !defaults ||
        typeof current !== 'object' ||
        typeof defaults !== 'object'
      )
        return;
      if (
        'tr' in current &&
        current.tr === defaults.tr &&
        !current.ru &&
        defaults.ru
      )
        current.ru = defaults.ru;
      for (const key of Object.keys(current)) fill(current[key], defaults[key]);
    }
    fill(config, siteDefaults);
    for (const page of siteDefaults.pages)
      if (
        !config.pages.some((existing) => existing.slug === page.slug) &&
        config.pages.length < 20
      )
        config.pages.push(page);
    await connection.execute('UPDATE site SET data=? WHERE id=1', [
      JSON.stringify(config),
    ]);
  }
  if (seed) {
    const ids = new Map();
    for (const category of seedCategories) {
      const categoryId = randomUUID();
      const parentId = category.parent ? ids.get(category.parent) : null;
      if (category.parent && !parentId) throw new Error('Missing category parent for ' + category.slug);
      await connection.execute(
        'INSERT IGNORE INTO categories (id,slug,parent_id,position,published,data) VALUES (?,?,?,?,?,?)',
        [
          categoryId,
          category.slug,
          parentId,
          category.position,
          category.published,
          JSON.stringify(category.data),
        ],
      );
      const [[row]] = await connection.execute(
        'SELECT id FROM categories WHERE slug=?',
        [category.slug],
      );
      ids.set(category.slug, row.id);
    }
    for (const product of seedProducts) {
      const categoryId = ids.get(product.category);
      if (!categoryId) throw new Error('Missing catalogue category for ' + product.slug);
      await connection.execute(
        'INSERT INTO products (id,slug,category_id,status,featured,price,discount_price,price_visible,data) VALUES (?,?,?,?,?,NULL,NULL,0,?) ON DUPLICATE KEY UPDATE id=products.id',
        [
          product.id,
          product.slug,
          categoryId,
          product.status,
          product.featured,
          JSON.stringify(product.data),
        ],
      );
    }
    const [products] = await connection.query("SELECT slug FROM products WHERE status='published'");
    const activeSlugs = new Set(products.map(product => product.slug));
    for (const rule of legacy.redirects) {
      const productTarget = /^\/tr\/urun\/([^/?#]+)$/.exec(rule.target);
      if (productTarget && !activeSlugs.has(productTarget[1])) continue;
      await connection.execute(
        'INSERT IGNORE INTO redirects (source,target,permanent) VALUES (?,?,1)',
        [rule.source, rule.target],
      );
    }
  }
  await installCategoryPhotography(connection);
  const [reference] = await connection.execute(
    "INSERT IGNORE INTO app_migrations (name) VALUES ('reference-homepage')",
  );
  if (reference.affectedRows) {
    const [[row]] = await connection.execute('SELECT data FROM site WHERE id=1 FOR UPDATE');
    const config = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
    const hero = config.slides[0];
    if (hero?.image.src === '/seed/terrace.webp' && hero.title.en === 'The right solution for every space') {
      config.slides[0] = siteDefaults.slides[0];
    }
    if (!config.featured.image.src && config.featured.title.en === 'Featured products') {
      config.featured = siteDefaults.featured;
    }
    await connection.execute('UPDATE site SET data=? WHERE id=1', [JSON.stringify(config)]);
  }
  const [tiles] = await connection.execute(
    "INSERT IGNORE INTO app_migrations (name) VALUES ('reference-category-tiles')",
  );
  if (tiles.affectedRows) {
    for (const [slug, oldAsset, newAsset] of [
      ['bahce-mobilyalari', 'garden-furniture', 'olive-chair'],
      ['pergolalar', 'pergolas', 'pergola-terrace'],
      ['plastik-paletler', 'plastic-pallets', 'blue-pallet'],
      ['cop-konteynerleri', 'waste-containers', 'green-lid-bin'],
      ['plastik-urunler', 'plastic-products', 'beige-crate'],
    ]) {
      await connection.execute(
        "UPDATE categories SET data=JSON_SET(data,'$.image.src',?) WHERE slug=? AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.image.src'))=?",
        ['/assets/categories/' + newAsset + '.webp', slug, '/assets/categories/' + oldAsset + '.webp'],
      );
    }
    await connection.execute(
      "UPDATE categories SET data=JSON_SET(data,'$.name.tr',?) WHERE slug='cop-konteynerleri' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.name.tr'))=?",
      ['Atık Konteynerleri', 'Çöp Konteynerleri'],
    );
  }
  if (process.argv.includes('--clean-fixtures'))
    await cleanKnownFixtures(connection);
  const [audit] = await connection.execute("INSERT IGNORE INTO app_migrations (name) VALUES ('catalogue-repository-audit-locales-2026')");
  if (audit.affectedRows) await applyCatalogueRelease(connection);
  await consolidateWasteCategories(connection);
  await connection.commit();
  console.log(
    seed
      ? `Schema ready. Seed processed: ${seedProducts.length} products, ${seedCategories.length} categories.`
      : 'Schema ready.',
  );
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  await connection.end();
}
