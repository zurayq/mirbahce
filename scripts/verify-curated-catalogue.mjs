import { access, readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import mysql from 'mysql2/promise';
import nextEnv from '@next/env';

nextEnv.loadEnvConfig(process.cwd(), true);
const db = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  charset: 'utf8mb4',
});
const failures = [];
const origin = process.env.MIRBAHCE_TEST_ORIGIN || 'http://localhost:3000';
const mojibake = /[\u00c3\u00c2\u00d0\u00d9\u00d8\ufffd]|\?{2,}/;
function inspectText(value, label) {
  if (typeof value === 'string' && mojibake.test(value)) failures.push(`${label}: text encoding anomaly`);
  else if (Array.isArray(value)) value.forEach((entry, index) => inspectText(entry, `${label}[${index}]`));
  else if (value && typeof value === 'object') Object.entries(value).forEach(([key, entry]) => inspectText(entry, `${label}.${key}`));
}
const [rows] = await db.execute(`SELECT slug, price, discount_price, price_visible, data
  FROM products ORDER BY slug`);
const [inventory] = await db.execute('SELECT COUNT(*) AS count FROM inventory');
let variants = 0;
let imageCount = 0;
for (const row of rows) {
  const data = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
  inspectText(data, row.slug);
  if (row.price !== null || row.discount_price !== null || row.price_visible) failures.push(`${row.slug}: price configured`);
  for (const locale of ['tr', 'en', 'ar', 'ru']) {
    if (!data.name?.[locale] || !data.description?.[locale]) failures.push(`${row.slug}: missing ${locale} copy`);
  }
  for (const variant of data.variants || []) {
    variants++;
    if (!variant.sourceFilename) failures.push(`${row.slug}/${variant.id}: source filename missing`);
    if (variant.sourceFilename?.toLowerCase().endsWith('.pdf') && variant.sourcePage == null) failures.push(`${row.slug}/${variant.id}: PDF page missing`);
    if (!variant.name?.tr || !variant.name?.en || !variant.name?.ar || !variant.name?.ru) failures.push(`${row.slug}/${variant.id}: colour locale missing`);
    for (const src of [variant.gallery?.[0]?.src, variant.lifestyle?.src]) {
      if (!src || !src.endsWith('.webp')) { failures.push(`${row.slug}/${variant.id}: missing WebP path`); continue; }
      imageCount++;
      const path = new URL(`../public${src}`, import.meta.url);
      try {
        await access(path);
        const bytes = await readFile(path);
        if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') failures.push(`${row.slug}/${variant.id}: invalid WebP ${src}`);
      } catch { failures.push(`${row.slug}/${variant.id}: asset missing ${src}`); }
    }
  }
}
await db.end();
if (Number(inventory[0]?.count || 0) !== 0) failures.push(`inventory table has ${inventory[0].count} rows`);

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const routes = ['/tr', '/tr/urunler?page=1', '/tr/urun/venus-armchair', '/tr/urun/pm307-premium-table', '/admin/giris'];
const statuses = [];
for (const route of routes) {
  const response = await page.goto(origin + route, { waitUntil: 'domcontentloaded', timeout: 15000 });
  statuses.push({ route, status: response?.status() });
  if (!response?.ok()) failures.push(`${route}: HTTP ${response?.status()}`);
}
const productRoutes = [];
for (const row of rows) {
  const route = `/tr/urun/${row.slug}`;
  const response = await page.goto(origin + route, { waitUntil: 'domcontentloaded', timeout: 15000 });
  productRoutes.push({ route, status: response?.status() });
  if (!response?.ok()) failures.push(`${route}: HTTP ${response?.status()}`);
}
await page.goto(origin + '/tr/urun/venus-armchair', { waitUntil: 'domcontentloaded' });
const swatches = await page.locator('button.product-swatch').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
const expected = ['Kapuçino', 'Kahverengi', 'Tik', 'Kırmızı', 'Mavi', 'Sarı', 'Turuncu', 'Yeşil'];
for (const color of expected) {
  const button = page.locator('button.product-swatch[aria-label="' + color + '"]');
  if (!await button.count()) { failures.push(`Venus swatch missing: ${color}`); continue; }
  await button.click();
  await page.waitForTimeout(150);
  const imageUrls = await page.locator('img').evaluateAll((imgs) => imgs.map((img) => {
    const src = img.currentSrc || img.src;
    try { const url = new URL(src); return decodeURIComponent(url.searchParams.get('url') || src); } catch { return src; }
  }));
  const key = color === 'Kapuçino' ? 'cappuccino' : ({ 'Kahverengi':'brown', 'Tik':'teak', 'Kırmızı':'red', 'Mavi':'blue', 'Sarı':'yellow', 'Turuncu':'orange', 'Yeşil':'green' })[color];
  if (!imageUrls.some((src) => src.includes(`/venus-armchair/${key}/studio.webp`)) && !imageUrls.some((src) => src.includes(`/venus-armchair/${key}/studio-verified.webp`))) failures.push(`Venus ${color}: studio image not selected`);
  if (!imageUrls.some((src) => src.includes(`/venus-armchair/${key}/lifestyle.webp`))) failures.push(`Venus ${color}: lifestyle image not selected`);
}
await page.goto(origin + '/tr/urun/pm307-premium-table', { waitUntil: 'domcontentloaded' });
const pm307Images = await page.locator('img').evaluateAll((imgs) => imgs.map((img) => {
  const src = img.currentSrc || img.src;
  try { const url = new URL(src); return decodeURIComponent(url.searchParams.get('url') || src); } catch { return src; }
}));
if (!pm307Images.some((src) => src.includes('/pm307-premium-table/dark-green-verified/studio.webp'))) failures.push('PM307: corrected dark-green studio image not shown');
await browser.close();
console.log(JSON.stringify({ products: rows.length, variants, webpImages: imageCount, inventoryRows: inventory[0].count, routes: statuses, productRoutes, venusSwatches: swatches.length, failures }, null, 2));
if (failures.length) process.exitCode = 1;
