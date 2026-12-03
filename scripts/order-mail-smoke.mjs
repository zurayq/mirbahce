import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { Script } from 'node:vm';
import nodemailer from 'nodemailer';
import QRCode from 'qrcode';
import ts from 'typescript';

// Test real mail rendering and MIME serialization without a DB or SMTP server.
const require = createRequire(import.meta.url);
function loadSource(source, overrides = {}) {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  const loaded = { exports: {} };
  new Script('(function (require, module, exports) { ' + outputText + '\n})')
    .runInThisContext()(name => name in overrides ? overrides[name] : require(name), loaded, loaded.exports);
  return loaded.exports;
}
const source = file => readFile(new URL('../src/lib/' + file + '.ts', import.meta.url), 'utf8');
const { orderLabel } = loadSource(await source('commerce-model'), {
  './model': loadSource(await source('model'), { './identifiers': loadSource(await source('identifiers')) }),
});
const { buildOrderMessage } = loadSource(await source('order-mail'), {
  './db': {}, './commerce': {}, './security': {}, './store': {}, './commerce-model': { orderLabel },
  './mail-retry': { dueMail: () => '' },
});
const origin = 'https://mirbahce.example';
const id = 'test-order';
const trackingUrl = origin + '/en/siparis/' + id + '/test-private-token';
const products = Array.from({ length: 10 }, (_, index) => ({
  id: String(index), slug: 'garden-chair-' + index, status: 'published',
  data: { variants: [{ id: 'blue' }, { id: 'hidden', published: false }] },
}));
const lines = products.map(product => ({
  id: product.id, name: 'Garden chair <script>', option: 'Blue', quantity: 2,
  variant: 'blue', unit: '10.00', total: '20.00',
}));
const snapshot = {
  lines, subtotal: '200.00', shipping: '25.00', total: '225.00', currency: 'TRY',
  address: 'private street', phone: 'private phone',
};
const base = { id, event: 'accepted', locale: 'en', customer: true, paid: false, snapshot, products, origin, trackingUrl };
const accepted = await buildOrderMessage(base);
assert.match(accepted.subject, /Your order is confirmed/);
assert.match(accepted.text, /2 × Garden chair .*Blue.*Unit price: TRY\s?10\.00.*TRY\s?20\.00/);
assert.match(accepted.text, /Subtotal: TRY\s?200\.00\nDelivery fee: TRY\s?25\.00\nAmount to pay: TRY\s?225\.00/);
assert.ok(accepted.text.includes(trackingUrl));
assert.doesNotMatch(accepted.text, /private street|private phone/);
assert.doesNotMatch(accepted.html, /<script>/);
assert.match(accepted.html, /&lt;script&gt;/);
assert.equal(accepted.attachments.length, 8);
assert.ok(accepted.text.includes(origin + '/en/urun/garden-chair-9?variant=blue'));
assert.match(accepted.text, /Open the remaining products/);
assert.deepEqual(accepted.attachments[0].content, await QRCode.toBuffer(
  origin + '/en/urun/garden-chair-0?variant=blue', { type: 'png', errorCorrectionLevel: 'M', width: 260, margin: 4 },
));
assert.ok(Object.values(accepted.attachments[0]).every(value => !String(value).includes('test-private-token')));
const mime = await nodemailer.createTransport({ streamTransport: true, buffer: true }).sendMail({
  from: 'store@example.test', to: 'customer@example.test', ...accepted,
});
assert.match(mime.message.toString(), /Content-Type: image\/png; name=mirbahce-product-1\.png/);
const completed = await buildOrderMessage({ ...base, event: 'completed' });
assert.match(completed.subject, /Your order is complete/);
assert.match(completed.text, /Amount to pay/);
assert.doesNotMatch(completed.text, /Amount paid/);
const paid = await buildOrderMessage({ ...base, event: 'completed', paid: true });
assert.match(paid.subject, /Payment receipt/);
assert.match(paid.text, /Amount paid: TRY\s?225\.00/);
assert.equal(paid.attachments.length, 8);
const rejected = await buildOrderMessage({ ...base, event: 'rejected' });
assert.equal(rejected.attachments.length, 0);
assert.doesNotMatch(rejected.text, /Amount to pay|\/urun\//);
const admin = await buildOrderMessage({ ...base, customer: false, trackingUrl: origin + '/admin/siparisler' });
assert.equal(admin.attachments.length, 0);
assert.doesNotMatch(admin.text, /test-private-token|\/urun\//);

const hidden = await buildOrderMessage({ ...base, products: [
  { ...products[0], status: 'draft' }, { ...products[1], data: { ...products[1].data, placeholder: true } }, products[2],
], snapshot: { ...snapshot, lines: [lines[0], lines[1], { ...lines[2], variant: 'hidden' }] } });
assert.equal(hidden.attachments.length, 1);
assert.doesNotMatch(hidden.text, /garden-chair-[01]|variant=hidden/);
assert.match(hidden.text, /\/en\/urun\/garden-chair-2/);
const arabic = await buildOrderMessage({ ...base, locale: 'ar' });
assert.match(arabic.html, /lang="ar" dir="rtl"/);
assert.match(arabic.subject, /تم تأكيد طلبك/);
console.log('Order confirmation, receipt, variants, locale, QR limits and offline MIME passed.');
