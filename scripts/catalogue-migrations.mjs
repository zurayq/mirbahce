import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

export async function makeStockNullable(connection) {
  const [columns] = await connection.execute(
    "SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND IS_NULLABLE='NO' AND (TABLE_NAME='inventory' AND COLUMN_NAME='quantity' OR TABLE_NAME='inventory_history' AND COLUMN_NAME IN ('old_quantity','new_quantity'))",
  );
  // These identifiers come from the fixed query above. DDL runs before the seed transaction.
  for (const { tableName, columnName } of columns) {
    await connection.query(
      'ALTER TABLE ?? MODIFY COLUMN ?? INT UNSIGNED NULL',
      [tableName, columnName],
    );
  }
}

export async function installCategoryPhotography(connection) {
  const [migration] = await connection.execute(
    "INSERT IGNORE INTO app_migrations (name) VALUES ('category-photography-v1')",
  );
  if (!migration.affectedRows) return;
  const photos = JSON.parse(
    await readFile(
      new URL('../db/category-photography.json', import.meta.url),
      'utf8',
    ),
  );
  const catalogue = JSON.parse(
    await readFile(
      new URL('../db/wordpress-seed.json', import.meta.url),
      'utf8',
    ),
  );
  const imported = new Map(
    catalogue.categories.map((category) => [category.slug, category]),
  );
  const emptyTranslation = { tr: '', en: '', ar: '', ru: '' };
  for (const [position, [slug, image]] of Object.entries(photos).entries()) {
    const original = imported.get(slug)?.data;
    const [[row]] = await connection.execute(
      'SELECT id,data FROM categories WHERE slug=? FOR UPDATE',
      [slug],
    );
    if (row) {
      const current =
        typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
      if (!current.image?.src || current.image.src === original?.image?.src) {
        await connection.execute('UPDATE categories SET data=? WHERE id=?', [
          JSON.stringify({ ...current, image }),
          row.id,
        ]);
      }
      continue;
    }
    const seo = {
      title: emptyTranslation,
      description: emptyTranslation,
      image: '',
      canonical: '',
      index: false,
    };
    const data = {
      name: image.alt,
      description: emptyTranslation,
      seo,
      placeholder: false,
      ...original,
      image,
    };
    await connection.execute(
      'INSERT INTO categories (id,slug,parent_id,position,published,data) VALUES (?,?,NULL,?,1,?)',
      [
        randomUUID(),
        slug,
        imported.get(slug)?.position ?? position,
        JSON.stringify(data),
      ],
    );
  }
}

export async function cleanKnownFixtures(connection) {
  const [rows] = await connection.execute(
    "SELECT id,slug,data FROM products WHERE slug LIKE 'visual-qa-%' OR slug LIKE 'commerce-qa-%' OR slug LIKE 'qa-%' FOR UPDATE",
  );
  let removed = 0;
  let skipped = 0;
  for (const row of rows) {
    const data = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
    const name = data.name?.tr;
    const known =
      (/^visual-qa-[a-f0-9]{8}$/.test(row.slug) &&
        name === 'QA Visual Fixture') ||
      (/^commerce-qa-[a-f0-9]{8}$/.test(row.slug) && name === 'QA Commerce') ||
      (/^qa-[a-f0-9]{8}$/.test(row.slug) && name === 'QA Ürün ' + row.slug);
    if (!known) continue;
    const [[reference]] = await connection.execute(
      "SELECT EXISTS(SELECT 1 FROM request_items WHERE product_id=?) OR EXISTS(SELECT 1 FROM commerce_orders WHERE JSON_SEARCH(snapshot,'one',?) IS NOT NULL) AS used",
      [row.id, row.id],
    );
    if (reference.used) {
      skipped++;
      continue;
    }
    await connection.execute(
      'DELETE FROM inventory_history WHERE product_id=? AND order_id IS NULL',
      [row.id],
    );
    await connection.execute('DELETE FROM products WHERE id=?', [row.id]);
    removed++;
  }
  console.log(
    `Known QA products removed: ${removed}. Preserved due to order or enquiry history: ${skipped}.`,
  );
}

// Keep the category URL and product IDs stable when upgrading an existing catalogue.
export async function consolidateWasteCategories(connection) {
  const legacy = ['pedalli-cop-kovalari', 'tekerlekli-konteynerler'];
  const [categories] = await connection.execute(
    'SELECT id,slug,parent_id FROM categories WHERE slug IN (?,?,?,?) FOR UPDATE',
    ['plastik-urunler', 'cop-konteynerleri', ...legacy],
  );
  const plastics = categories.find(row => row.slug === 'plastik-urunler');
  const waste = categories.find(row => row.slug === 'cop-konteynerleri');
  if (!plastics || !waste) return;

  // Do not create a loop on an installation with a customized hierarchy.
  if (plastics.parent_id === waste.id) {
    await connection.execute('UPDATE categories SET parent_id=NULL WHERE id=?', [plastics.id]);
  }
  if (waste.parent_id !== plastics.id) {
    await connection.execute('UPDATE categories SET parent_id=? WHERE id=?', [plastics.id, waste.id]);
  }

  const retired = categories.filter(row => legacy.includes(row.slug));
  const [promotions] = retired.length
    ? await connection.query('SELECT id,data FROM campaigns WHERE enabled=1 FOR UPDATE')
    : [[]];
  for (const row of retired) {
    const [products] = await connection.execute('SELECT id FROM products WHERE category_id=?', [row.id]);
    // An existing offer for one bin type must not suddenly apply to all bins.
    for (const promotion of promotions) {
      const data = typeof promotion.data === 'string' ? JSON.parse(promotion.data) : promotion.data;
      if (!products.length || !data.categoryIds?.includes(row.id)) continue;
      data.productIds = [...new Set([...(data.productIds ?? []), ...products.map(product => product.id)])];
      promotion.data = data;
      await connection.execute('UPDATE campaigns SET data=? WHERE id=?', [JSON.stringify(data), promotion.id]);
    }
    await connection.execute('UPDATE products SET category_id=? WHERE category_id=?', [waste.id, row.id]);
    await connection.execute('UPDATE categories SET parent_id=? WHERE parent_id=? AND id NOT IN (?,?)',
      [waste.id, row.id, waste.id, plastics.id]);
    await connection.execute('UPDATE categories SET published=0 WHERE id=? AND published=1', [row.id]);
  }
  for (const locale of ['tr', 'en', 'ar', 'ru']) {
    for (const slug of legacy) {
      await connection.execute('INSERT IGNORE INTO redirects (source,target,permanent) VALUES (?,?,1)',
        ['/' + locale + '/kategori/' + slug, '/' + locale + '/kategori/' + waste.slug]);
    }
  }
}
