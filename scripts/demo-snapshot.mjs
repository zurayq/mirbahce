import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync, gunzipSync } from 'node:zlib';
import mysql from 'mysql2/promise';

// Pin the data allowlist. In particular, no admins, sessions, orders, leads,
// drafts, restock contacts, messages, uploaded media or tracking events.
const columns = {
  site: ['id', 'data'],
  categories: ['id', 'slug', 'parent_id', 'position', 'published', 'data'],
  products: ['id', 'slug', 'category_id', 'status', 'featured', 'price', 'discount_price', 'price_visible', 'data'],
  inventory: ['product_id', 'variant', 'quantity', 'threshold', 'tracking', 'exact_public'],
  commerce_settings: ['id', 'data'],
  redirects: ['source', 'target', 'permanent'],
};
const exportName = 'mirbahce_qa_snapshot_export';
const importName = 'mirbahce_preview_snapshot';
const policy = 'Disposable preview only. No actual purchase.';
const artifact = new URL('../db/demo-snapshot.json.gz', import.meta.url);
const [mode, flag] = process.argv.slice(2);
const { APP_ORIGIN, DB_NAME, DB_HOST, DB_PORT, DB_USER, DB_PASSWORD } = process.env;
if (flag !== '--disposable' ||
    (mode !== 'export' && mode !== 'restore') ||
    DB_NAME !== (mode === 'export' ? exportName : importName) ||
    !['localhost', '127.0.0.1'].includes(DB_HOST) ||
    !/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(APP_ORIGIN ?? '') ||
    process.env.INDEXING_DISABLED !== 'true') {
  throw new Error('Snapshot access is restricted to the named local, non-indexed demo databases.');
}
const db = await mysql.createConnection({
  host: DB_HOST, port: Number(DB_PORT || 3306), database: DB_NAME, user: DB_USER,
  password: DB_PASSWORD, charset: 'utf8mb4',
  ssl: process.env.DB_TLS === 'true' ? { rejectUnauthorized: true } : undefined,
});
const json = value => typeof value === 'string' ? JSON.parse(value) : value;

function validate(snapshot) {
  if (snapshot.version !== 1 ||
      Object.keys(snapshot.tables ?? {}).sort().join() !== Object.keys(columns).sort().join()) {
    throw new Error('Unexpected demo snapshot format.');
  }
  for (const [table, fields] of Object.entries(columns)) {
    if (!Array.isArray(snapshot.tables[table]) || snapshot.tables[table].some(row =>
      Object.keys(row).sort().join() !== [...fields].sort().join())) throw new Error('Unexpected fields for ' + table);
  }
  const { site, commerce_settings: sales, products } = snapshot.tables;
  if (site.length !== 1 || site[0].id !== 1 || sales.length !== 1 || sales[0].id !== 1 ||
      site[0].data.seo?.index !== false || site[0].data.merchantFeed !== false ||
      ['notificationTo','analytics','googleVerification','merchantVerification'].some(key => site[0].data[key]) ||
      sales[0].data.policies !== policy || sales[0].data.emails !== false || !products.length) {
    throw new Error('Snapshot is not a clean demo fixture.');
  }
}
try {
  if (mode === 'export') {
    const tables = {};
    for (const [table, fields] of Object.entries(columns)) {
      const keys = table === 'inventory' ? ['product_id', 'variant'] : [fields[0]];
      const [data] = await db.query('SELECT ?? FROM ?? ORDER BY ??', [fields, table, keys]);
      tables[table] = data.map(row => Object.hasOwn(row, 'data') ? { ...row, data: json(row.data) } : row);
    }
    const site = tables.site[0].data;
    Object.assign(site, { analytics: '', googleVerification: '', merchantVerification: '', notificationTo: '', merchantFeed: false });
    site.seo.index = false;
    const snapshot = { version: 1, tables };
    validate(snapshot);
    await writeFile(artifact, gzipSync(JSON.stringify(snapshot), { level: 9 }));
    console.log('Exported ' + tables.products.length + ' catalogue products.');
  } else {
    const snapshot = JSON.parse(gunzipSync(await readFile(artifact), { maxOutputLength: 16 * 1024 * 1024 }));
    validate(snapshot);
    await db.beginTransaction();
    const [[site]] = await db.query('SELECT id FROM site WHERE id=1 FOR UPDATE');
    if (!site) throw new Error('Initialize the disposable database schema first.');
    for (const table of ['products','inventory','commerce_settings','admins','commerce_orders','requests','restock_manual_alerts','restock_alerts']) {
      const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM ??', [table]);
      if (Number(total)) throw new Error('Restore requires a fresh preview database; found records in ' + table);
    }
    // The schema bootstrap installs only default site, redirects and category references.
    for (const table of ['redirects','categories','site']) await db.query('DELETE FROM ??', [table]);
    for (const [table, fields] of Object.entries(columns)) {
      for (const row of snapshot.tables[table]) {
        const data = fields.map(key => key === 'data' ? JSON.stringify(row[key]) :
          table === 'categories' && key === 'parent_id' ? null : row[key]);
        await db.query('INSERT INTO ?? (??) VALUES (?)', [table, fields, data]);
      }
      if (table === 'categories') {
        for (const row of snapshot.tables.categories) {
          if (row.parent_id) await db.execute('UPDATE categories SET parent_id=? WHERE id=?', [row.parent_id, row.id]);
        }
      }
    }
    await db.execute("INSERT IGNORE INTO app_migrations (name) VALUES ('disposable-preview-inherited-prices-500')");
    await db.commit();
    console.log('Restored ' + snapshot.tables.products.length + ' demo products.');
  }
} catch (error) {
  if (mode === 'restore') await db.rollback();
  throw error;
} finally {
  await db.end();
}
