import assert from 'node:assert/strict';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';

const origin = process.env.MIRBAHCE_TEST_ORIGIN;
const catalogue = JSON.parse(await readFile(new URL('../data/catalogue/products.json', import.meta.url)));
const rows = catalogue.filter(row => /^ck-(4283|500|1100)-/.test(row.slug));
assert.equal(rows.length, 3);
for (const row of rows) {
  assert.equal(row.status, 'published');
  assert.ok(['pedalli-cop-kovalari', 'tekerlekli-konteynerler'].includes(row.category));
  const still = row.data.gallery[0].src;
  const scene = row.data.lifestyle.src;
  for (const [path, alpha] of [[still, true], [scene, false]]) {
    const image = sharp(await readFile(new URL('../public' + path, import.meta.url)));
    const meta = await image.metadata();
    assert.equal(meta.format, 'webp');
    assert.equal(meta.hasAlpha, alpha);
    if (alpha) assert.ok((await image.stats()).channels[3].min < 16);
  }
  if (origin) {
    const response = await fetch(origin + '/tr/urun/' + row.slug);
    assert.ok(response.ok, row.slug);
    const html = await response.text();
    assert.ok(html.includes(row.data.name.tr), row.slug);
    assert.ok(html.includes('Hacim'), row.slug + ': missing capacity');
    assert.ok(html.includes(still) && html.includes(scene), row.slug + ': missing paired images');
    const search = await fetch(origin + '/api/search?' + new URLSearchParams({ q: row.data.sku, lang: 'tr' })).then(r => r.json());
    assert.equal(search.products[0].slug, row.slug);
  }
}
if (origin) {
  const plastics = await fetch(origin + '/tr/kategori/plastik-urunler').then(r => r.text());
  assert.match(plastics, /href="\/tr\/kategori\/cop-konteynerleri"/);
}
console.log('Three source-matched waste bins, paired imagery and catalogue placement verified.');
