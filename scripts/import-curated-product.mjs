import mysql from 'mysql2/promise';
import nextEnv from '@next/env';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

nextEnv.loadEnvConfig(process.cwd(), true);
const input = process.argv[2];
if (!input) throw new Error('Usage: node scripts/import-curated-product.mjs <product.json>');
const product = JSON.parse((await readFile(input, 'utf8')).replace(/^\uFEFF/, ''));
const requiredImages = [
  ...product.data.variants.flatMap((variant) => [
    variant.gallery?.[0]?.src,
    variant.lifestyle?.src,
  ]),
];
for (const src of requiredImages) {
  if (!src) throw new Error(`Missing image path in ${product.slug}`);
  const file = new URL(`../public${src}`, import.meta.url);
  await readFile(file);
}
const db = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  charset: 'utf8mb4',
  ssl: process.env.DB_TLS === 'true' ? { rejectUnauthorized: true } : undefined,
});
try {
  await db.beginTransaction();
  const [[category]] = await db.execute('SELECT id FROM categories WHERE slug=? AND published=1', [product.category]);
  if (!category) throw new Error(`Category not found: ${product.category}`);
  const [[existing]] = await db.execute('SELECT id FROM products WHERE slug=? FOR UPDATE', [product.slug]);
  const id = existing?.id || randomUUID();
  const values = [product.slug, category.id, product.featured ? 1 : 0, JSON.stringify(product.data)];
  if (existing) {
    await db.execute("UPDATE products SET category_id=?,status='published',featured=?,price=NULL,discount_price=NULL,price_visible=0,data=? WHERE id=?", [category.id, values[2], values[3], id]);
  } else {
    await db.execute("INSERT INTO products (id,slug,category_id,status,featured,price,discount_price,price_visible,data) VALUES (?,?,?,'published',?,NULL,NULL,0,?)", [id, product.slug, category.id, values[2], values[3]]);
  }
  await db.commit();
  const [[row]] = await db.execute('SELECT id,slug,category_id,status,price,discount_price,price_visible,data FROM products WHERE id=?', [id]);
  const data = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
  if (row.price !== null || row.discount_price !== null || row.price_visible) throw new Error('Price must remain unconfigured');
  if (data.variants.length !== product.data.variants.length) throw new Error('Variant count mismatch after import');
  console.log(JSON.stringify({ id: row.id, slug: row.slug, variants: data.variants.length, pricesEmpty: row.price === null && row.discount_price === null, imageCount: requiredImages.length }));
} catch (error) {
  await db.rollback();
  throw error;
} finally {
  await db.end();
}
