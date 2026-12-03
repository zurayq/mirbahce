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
assert.match(accepted.html, /src="cid:mirbahce-wordmark@mirbahce"[^>]+alt="Mirbahçe".*bgcolor="#163e32"/);
assert.doesNotMatch(accepted.html, /src="https?:/);
const logo = accepted.attachments.find(attachment => attachment.cid);
assert.equal(logo?.filename, 'mirbahce-email-logo.png');
assert.equal(logo?.contentDisposition, 'inline');
assert.equal(accepted.attachments.length, 9);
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
assert.match(mime.message.toString(), /Content-ID: <mirbahce-wordmark@mirbahce>/);
const preview = await buildOrderMessage({ ...base, preview: true });
assert.equal(preview.attachments.length, 0);
assert.deepEqual(preview.attachmentNames, accepted.attachmentNames);
assert.equal(preview.attachmentNames.length, 8);
assert.match(preview.html, /src="data:image\/png;base64,/);
assert.equal(preview.html, accepted.html.replace('cid:mirbahce-wordmark@mirbahce',
  'data:image/png;base64,' + logo.content.toString('base64')));
const pendingDelivery = await buildOrderMessage({
  ...base, event: 'pending', snapshot: { ...snapshot, shipping: '0.00', total: '200.00', deliveryFeePending: true },
});
assert.match(pendingDelivery.text, /Subtotal: TRY\s?200\.00\nDelivery fee: To be confirmed/);
assert.match(pendingDelivery.html, /To be confirmed/);
assert.doesNotMatch(pendingDelivery.text, /Delivery fee: TRY|Amount to pay|Order total/);
const completed = await buildOrderMessage({ ...base, event: 'completed' });
assert.match(completed.subject, /Your order is complete/);
assert.match(completed.text, /Amount to pay/);
assert.doesNotMatch(completed.text, /Amount paid/);
const paid = await buildOrderMessage({ ...base, event: 'completed', paid: true });
assert.match(paid.subject, /Payment receipt/);
assert.match(paid.text, /Amount paid: TRY\s?225\.00/);
assert.equal(paid.attachments.length, 9);
const rejected = await buildOrderMessage({ ...base, event: 'rejected' });
assert.equal(rejected.attachments.length, 1);
assert.doesNotMatch(rejected.text, /Amount to pay|\/urun\//);
const admin = await buildOrderMessage({ ...base, customer: false, trackingUrl: origin + '/admin/siparisler' });
assert.equal(admin.attachments.length, 1);
assert.doesNotMatch(admin.text, /test-private-token|\/urun\//);

const hidden = await buildOrderMessage({ ...base, products: [
  { ...products[0], status: 'draft' }, { ...products[1], data: { ...products[1].data, placeholder: true } }, products[2],
], snapshot: { ...snapshot, lines: [lines[0], lines[1], { ...lines[2], variant: 'hidden' }] } });
assert.equal(hidden.attachments.length, 2);
assert.doesNotMatch(hidden.text, /garden-chair-[01]|variant=hidden/);
assert.match(hidden.text, /\/en\/urun\/garden-chair-2/);
const arabic = await buildOrderMessage({ ...base, locale: 'ar' });
assert.match(arabic.html, /lang="ar" dir="rtl"/);
assert.match(arabic.subject, /تم تأكيد طلبك/);
if (process.env.MIRBAHCE_MAIL_TEST_CHROMIUM) {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ executablePath: process.env.MIRBAHCE_MAIL_TEST_CHROMIUM });
  try {
    const trPreview = await buildOrderMessage({
      ...base, preview: true, locale: 'tr', snapshot: {
        ...snapshot, subtotal: '60.00', total: '85.00',
        lines: [
          { ...lines[0], name: 'Zara Bahçe Sandalyesi', option: 'Koyu yeşil' },
          { ...lines[1], name: 'Regnum Bahçe Masası', option: 'Kum beji', unit: '20.00', total: '40.00' },
        ],
      },
    });
    for (const width of [320, 390, 640]) {
      const page = await browser.newPage({ viewport: { width, height: 850 } });
      await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0">' + trPreview.html);
      assert.ok(await page.locator('img[alt=Mirbahçe]').evaluate(img => img.complete && img.naturalWidth > 0));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Email overflows at ' + width + 'px');
      if (process.env.MIRBAHCE_MAIL_TEST_SCREENSHOT && width >= 390)
        await page.screenshot({ path: process.env.MIRBAHCE_MAIL_TEST_SCREENSHOT + '-' + width + '.png', fullPage: true });
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
console.log('Order confirmation, receipt, variants, locale, QR limits and offline MIME passed.');
