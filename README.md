# Mirbahçe V1

## Approved reference imagery

Use ImageGen for new bespoke interface icons. Do not use emoji or CSS drawings as icons. The product dimensions pictogram is stored at `public/assets/icons/product-dimensions.webp`.

The built-in ImageGen tool generated the following photographs for the approved Mirbahçe layout. Use the site editor to replace the hero and featured collection images, and the category editor to replace the category photographs.

| Asset | Image generation brief |
| --- | --- |
| `public/assets/editorial/olive-terrace.webp` | Landscape commercial photograph of a sunny Mediterranean limestone terrace with an olive-green round dining table and four slatted chairs low on the right, olive foliage, lemons, a village hillside, and space for text at the upper left. |
| `public/assets/editorial/terracotta-collection.webp` | Wide editorial photograph of matching terracotta slatted dining furniture on a limestone patio, with dense greenery, afternoon light, and natural shadows. |
| `public/assets/categories/olive-chair.webp` | One olive-green outdoor chair with tubular armrests and a vertically slatted back, shown in three-quarter view on transparent studio background. |
| `public/assets/categories/pergola-terrace.webp` | Square architectural photograph of a charcoal pergola with a pale slatted canopy and a sofa on a sunny limestone terrace. |
| `public/assets/categories/blue-pallet.webp` | One royal blue moulded shipping pallet with a perforated deck and visible fork access, in a three-quarter studio view on transparent background. |
| `public/assets/categories/green-lid-bin.webp` | One dark gray wheelie bin with a lime-green lid and black wheels, photographed in three-quarter view on transparent background. |
| `public/assets/categories/beige-crate.webp` | One beige vented storage crate with an open top, viewed from slightly above on transparent background. |

Each prompt excluded text, branding and interface elements.

A Turkish-first storefront for offline payment by URAR Space. Customers can browse the catalogue, check out when the shop has enabled ordering, or ask about bulk quantities separately. The administration panel is at `/admin`.

## Local setup

Requirements are Node.js 22 or newer, npm, and MySQL 8.0+ or MariaDB 10.6+ with InnoDB. Use a new database and database user for this application. The schema uses `utf8mb4` and stores prices in `DECIMAL(12,2)`.

1. Copy `.env.example` to `.env.local`. Set the database connection, `APP_ORIGIN`, and a random `RATE_LIMIT_SECRET` of at least 32 characters. The origin must exactly match the URL used by your browser. Keep `INDEXING_DISABLED=true` for development and staging.
2. Create an empty `mirbahce` database using your hosting or local database administration tools. Grant the app user privileges on that database.
3. Install dependencies and initialize the independent catalogue.

   ```sh
   npm ci
   npm run db:init -- --seed
   ```

4. Set `MIRBAHCE_ADMIN_PASSWORD` in the current shell or a local environment file, then create the first administrator. Use a password of 14–128 characters. Remove the bootstrap variable when done. Running the same command again for an existing address changes that account’s password and revokes its sessions.

   ```sh
   npm run db:admin -- admin@example.com
   ```

5. Run `npm run dev`. Open `http://localhost:3000` for the catalogue and `http://localhost:3000/admin` for administration.

Running `npm run db:init` without `--seed` installs the schema and initial site copy. The `--seed` option installs the curated products and categories from `data/catalogue`, verifies their local photographs, and imports legacy redirects with available product destinations. It preserves existing products and prices. A fresh seed leaves prices and inventory unconfigured. Back up the database before a schema upgrade. An existing database with the old catalogue needs a separate content migration if it should match the curated release exactly.

Follow the [MeoHost cPanel staging runbook](docs/meohost-staging.md) for Node 22, persistent media, HTTPS, mail verification and scheduled retries.

## Managed content

- **Ürünler and Kategoriler** manage publication, localized names and copy, category hierarchy, technical specifications, variants, media, and metadata. Imported technical content is initially Turkish. Untranslated fields use the Turkish source text. Translated catalogue entries become eligible for their localized sitemap URLs. Russian is available alongside Turkish, English, and Arabic.
- **Siteyi Düzenle** edits homepage section order and visibility, hero slides, catalogue selections, navigation, contact content, footer, social links, and corporate and legal pages. The desktop and mobile iframe preview shows draft changes before the administrator saves them.
- **Fiyat ve Stok** manages prices and stock using studio photographs for each variant. Package amounts are converted to pieces. Bulk price changes are previewed before saving and can be reverted while their resulting prices still match. Price publication controls are linked from the workspace. **Kampanyalar** uses Turkish local time for scheduling and UTC in storage. The lowest applicable price wins when offers overlap.
- **Sipariş Talepleri** stores contact and quotation requests, including the selected product and variant names and quantities at the time of submission. Administrators can search requests, update status and notes, and retry notifications.
- **Medya** stores uploaded WebP variants in `MEDIA_DIR`. Images may be uploaded from an editor and reused from the media picker. Unattached uploads can be deleted in the library.
- **SEO ve Google** manages metadata, canonical overrides, robots settings, Search Console and Analytics IDs, Merchant Center verification, and the redirect table. The Turkish XML feed is opt-in and requires eligible products and configured, owner-approved cash on delivery. [Google Merchant Center purchase requirements](https://support.google.com/merchants/answer/12756116?hl=en-GB)

## MeoHost cPanel deployment

1. Provision a staging subdomain and new MySQL database and user in cPanel. Select a supported Node.js 22+ runtime in **Setup Node.js App** or **Application Manager**, depending on the account. Use an application root separate from the production WordPress document root. The Passenger startup file is `app.js`, and it reads the assigned port from `PORT` when provided. [cPanel Node.js deployment guide](https://docs.cpanel.net/knowledge-base/web-services/how-to-install-a-node.js-application/)
2. Upload the source, lockfile, and `public` assets. Exclude `node_modules`, `.next`, dev environment files, and local runtime data. Install and build on Linux using the app’s Node environment. This ensures Sharp has the host’s native binary.

   ```sh
   npm ci --include=dev
   npm run lint
   npm run typecheck
   npm run build
   npm run db:init -- --seed
   npm run db:admin -- admin@example.com
   ```

3. Set the cPanel environment using `.env.example`. Use the cPanel-prefixed database and username, the staging **HTTPS** origin, and a persistent, writable absolute `MEDIA_DIR` outside web and release roots. Give the application user read/write access. Keep the SMTP secret and database credentials server-side. Set `TRUSTED_IP_HEADER` only if the hosting proxy overwrites that exact header on every request. Without it, public form and login limits use shared buckets plus per-address limits.
4. To enable enquiry notifications, supply `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, and credentials if required. Set `SMTP_SECURE=true` for implicit TLS, typically port 465. Port 587 uses mandatory STARTTLS. Set `NOTIFICATION_TO` or enter the recipient under **Ayarlar**. A delivery error appears in the request details and can be retried there.
5. Restart the Node application from cPanel or Passenger and check the catalogue, administration, uploads, redirects, and an actual test enquiry. Verify that staging serves HTTPS and that the staging origin, DB and media path survive an application restart.
6. For a future cutover, back up WordPress, the new database and media, confirm all product and legal copy, and review legacy redirect coverage. After the production domain is attached and HTTPS works, change `APP_ORIGIN` and turn off `INDEXING_DISABLED` when ready to index. Submit `/sitemap.xml` to Search Console. Back up both the database and persistent media directory on an ongoing basis.

The scripts and startup entry point support this workflow. Exact MeoHost runtime, process, memory, and disk limits need to be confirmed on the client’s account.

## Verification

`npm run lint`, `npm run typecheck`, and `npm run build` are the code and production build checks. The browser workflow is in `scripts/smoke.mjs`. Use a **disposable seeded database** with indexing enabled and a running local server. Set `MIRBAHCE_TEST_EMAIL`, `MIRBAHCE_TEST_PASSWORD`, and optionally `MIRBAHCE_TEST_ORIGIN`. Run `npx playwright install chromium`, or set `MIRBAHCE_TEST_CHROME` to an installed Chrome executable, then run `node scripts/smoke.mjs`. Screenshots are saved under `.runtime/smoke`. The smoke test creates a sample enquiry and a price history entry.

## Sources and outstanding content

- Product names, original imagery, importable descriptions, technical attributes, and legacy URLs came from the public Mirbahçe WooCommerce Store API. The listed phone, WhatsApp and Ankara city were checked against its contact page. Address-level details, a public email, availability, and publishable prices require owner confirmation. The source’s zero-valued prices were omitted. [Mirbahçe Store API](https://mirbahce.com.tr/index.php/wp-json/wc/store/v1/products?per_page=100) · [Contact page](https://mirbahce.com.tr/index.php/iletisim/)
- The tents and other plastic products categories are marked as being prepared. Final imagery, imported product translations, legal text approval, and storewide catalogue content sign-off remain pre-launch editorial work.
- `public/seed/terrace.webp` is a labelled ImageGen illustration of an empty architectural terrace. Its brief was a photorealistic Ankara courtyard with beige travertine, limestone, olive trees, timber and afternoon light, composed as a wide image with no products or people. The gallery and product cards use original Mirbahçe product assets.
- The referenced [Nero Home repository](https://github.com/zurayq/neroperd) was inspected at commit `87e3ebefff71e78a94611412822717251316bd3f`. The app adapts its lazy MySQL pooling and prepared statements, hashed session and authentication patterns, local Sharp media processing, database-backed mail delivery, and same-origin iframe editor handshake. Its catalogue, admin layout, business records, media, and environment are independent.


## Storefront imagery

Products can use a dedicated studio cover and an optional lifestyle image under **Ürün Galerisi**. Older products use their first gallery image for the cover. Variant galleries supply each colour's studio image. Add a variant lifestyle photo when the same colour is shown in the scene.

Use **Görsel odak noktası (%)** to tune the desktop and mobile crops. The hero can be previewed at both sizes in **Siteyi Düzenle**. Category editing has a separate image for the navigation menu and falls back to the category image.

Run `node scripts/storefront-smoke.mjs` against a disposable local database for the animation, swatch, navigation, and responsive checks. The test removes its temporary product on exit.

## Category image generation

Built-in ImageGen produced the six local transparent WebPs under `public/assets/categories/`. They represent the categories. Product listings continue to use their own catalogue photographs. Change a category's cover or its optional navigation image in the category editor.

The shared generation prompt was:

> Use case: product-mockup. Original photographic cutout for the category navigation of a premium European-inspired outdoor and industrial catalogue. Subject: [category subject]. This represents a product category, without depicting any actual SKU or existing branded design. Isolated on genuine transparent alpha. Photograph the whole object from the same front-left three-quarter angle, camera slightly above centre, 70 mm product lens, subdued even neutral softbox lighting from upper left. Carefully detailed physical textures, matte finishes, soft natural tonal transitions, realistically assembled hardware. Subject centred with generous transparent margin so no part is clipped. No visible floor, screen, horizon, background, cast shadow beyond the object, text, trademarks, hands, people, decorative objects, plastic-looking render artifacts, vector or cartoon styling.

- **Garden furniture** — a refined outdoor lounge armchair with powder-coated charcoal aluminium frame, pale oatmeal cushions and a short length of warm teak on the armrests.
- **Tents** — a professionally manufactured open-sided 3 × 3 m garden event canopy, textured off-white weather-resistant fabric over four slim dark aluminium legs, with no walls.
- **Pergolas** — a freestanding graphite aluminium patio pergola with four posts and an open array of evenly spaced roof louvers, structurally believable and fully visible.
- **Plastic pallets** — one industrial charcoal recycled-HDPE warehouse pallet, with a subtly textured perforated deck and visible forklift openings.
- **Waste containers** — a forest-green commercial 1100 L wheeled waste container with realistic molded HDPE ribbing, a closed lid and visible caster wheels.
- **Plastic products** — two clean charcoal and muted olive injection-molded stackable utility crates, nested beside one another with one slightly behind and believable ribs and handholds.

## Inventory initialization

`npm run db:init` migrates stock quantity to a nullable field. Leave **Stok adedi** blank for unconfigured products and variants. Enter `0` only for a verified zero count. Tracking requires an entered quantity. Public availability and Merchant Center feed eligibility require a tracked quantity.

Use `npm run db:init -- --clean-fixtures` after backing up a database if known local QA products were previously carried into it. This option removes only the exact test fixtures identifiable by both slug and title and protects products with order or enquiry history. It also removes standalone inventory adjustment history attached to those fixtures. Test fixture scripts are intended for disposable local databases.

## Commerce upgrade

Back up the site's database and persistent media, then run `npm run db:init` before replacing the running application. The migration adds inventory, orders, order events, delivery settings, mail jobs, drafts, version history, feed status, variant price history and aggregate storefront activity. It adds Russian and unpublished legal drafts on the first run and preserves existing catalogue and enquiry rows.

Direct orders start disabled. Configure actual pickup or cash-on-delivery arrangements under **Satış Ayarları**. Keep a stable, random **ORDER_TOKEN_SECRET** before accepting orders. The shared rate-limit secret is the fallback for local installations. Rotating the effective order token secret invalidates existing guest links. Order emails require the SMTP settings, a notification recipient, and the order email toggle. Unsent jobs can be retried from the order record.

Run `node scripts/commerce-smoke.mjs` with the same test administrator and Chrome variables used by the catalogue smoke test. The test requires a disposable local database because it temporarily changes sale settings and creates sample product and order records before restoring the settings and deleting the fixtures.

See [COMMERCE-CHECKLIST.md](COMMERCE-CHECKLIST.md) for scope, pending items, and launch dependencies.

## Checkout and restock launch checklist

- Run `npm run db:init` on the intended database before enabling restock. Back up existing data first. This adds the restock table without publishing demonstration prices or adding inventory.
- Checkout reserves tracked inventory immediately. Accepting the order does not reserve it again. Declining or cancelling the order returns stock exactly once. Legacy unreserved orders still reserve on acceptance.
- Configure SMTP, enable order confirmation in Sales settings, and set the shop recipient. Restock also needs `MAIL_CRON_SECRET` and the authenticated mail maintenance schedule. Restock addresses are deleted after delivery or expired by maintenance after 90 days.
- Checkout labels the address as optional for pay in store and required for pay at the door. The optional pin map appears only after the customer starts entering an address. The typed address is not sent to a provider unless the customer explicitly chooses address lookup. For that optional lookup, configure `NEXT_PUBLIC_DELIVERY_SEARCH_URL` with an approved [Photon-compatible endpoint](https://github.com/komoot/photon/blob/master/docs/api-v1.md). Confirm the production tile provider (`NEXT_PUBLIC_DELIVERY_TILE_URL`), [tile usage guidelines](https://operations.osmfoundation.org/policies/tiles/) and privacy notice before launch.
- Publish the shop’s approved **KVKK Aydınlatma Metni** in **Siteyi Düzenle** using the existing `kvkk` page. Until a non-draft notice is published, direct checkout and the Google Shopping feed remain disabled. Checkout records the notice version and the time the shopper acknowledged reading it, separately from acceptance of the sales terms. Retain the corresponding published notice versions for your records.
- Confirm production prices, stock, delivery regions, generated notices, and [KVKK collection disclosures](https://www.kvkk.gov.tr/Icerik/2033/Aydinlatma-Yukumlulugu-) before handoff. Draft legal copy is not legal sign-off.
- For previews only: `node scripts/seed-preview.mjs --disposable` requires an empty loopback QA database named `mirbahce_qa` or `mirbahce_preview` and indexing disabled. It seeds ₺500 per product (inherited by its variants), ₺200 for the demo Ankara delivery region, and one test package per product, assigned to its first published option. Known package sizes determine the piece count; otherwise a test package is one piece. Run `scripts/overnight-regression.mjs` only with a disposable QA admin, loopback SMTP sink, and Chromium.

### Try website ordering on your computer

Run `npm run preview:commerce` from the project folder. It uses your local MySQL connection from `.env.local`, but creates or reuses only the separate `mirbahce_preview_commerce` database. If the local MySQL account cannot create a database, create that named test database and give the same local account access before retrying. Your usual database stays unchanged. If an older demo was left in catalogue-only mode, run `npm run preview:commerce -- --repair-checkout` to restore ordering and the test privacy notice in the recognized local demo only.

Open the printed preview URL, normally `http://127.0.0.1:3010`. The test catalogue has ₺500 prices, ₺200 delivery for the demo Ankara region, one package per product, both payment methods, and a clearly marked test privacy notice. Admin is at `/admin`; the command prints the separate demo login. This preview is not indexed and does not send real email.

To restore the checked-in demo database, run `npm run preview:commerce -- --from-snapshot`. The launcher restores [the compressed snapshot](db/demo-snapshot.json.gz) into a separate local `mirbahce_preview_snapshot` database the first time, generates a local admin login, and keeps later edits on subsequent starts. The snapshot includes the catalogue, variant stock, redirects, demo prices and delivery settings, and the test privacy notice. It has no customer records, credentials, admin accounts or test orders. It is not for production.

The product page always offers Add to cart for available items. Priced items use checkout once sales and the published privacy notice are enabled. Unpriced items stay in the cart and use a separate price enquiry with the chosen variant and quantity. Direct checkout orders appear in **Siparişler**; quotes appear in **Teklifler**. Delivery regions and the fee for each region can be edited in **Ayarlar → Satış Ayarları**.

Run `npm run db:init` to add the manual restock queue. **Stok Bildirimleri** shows phone requests and email requests when automatic email is not configured. The team can open a draft once the exact variant returns to stock and mark it handled after they send it. There is no automatic SMS provider. Scheduled authenticated maintenance removes expired manual requests after 90 days.

For an order awaiting approval, **Siparişler → Onay e-postasını önizle** shows the actual confirmation email and QR attachment count without sending it. A delivery order can keep its original fee, use a different amount, or waive the fee with 0. A higher fee requires the shop to confirm the customer agreed before approval. The revised total is saved when approved and used in the email. The email itemizes products, quantities, prices and delivery; QR attachments link to the public product/variant pages. A paid completion is labeled as a payment receipt, not a tax invoice. Configure SMTP and turn on order email in Sales Settings to send these messages.

In **Satış Ayarları**, each delivery area can have a fixed fee or let the shop determine it after receiving the request. Quote-later checkout shows the product subtotal without delivery and labels the fee as pending. The shop must set the agreed fee before approving, even if that fee is zero. Disabled fulfillment methods remain visible but cannot be selected. The Merchant Center feed stays off if a configured delivery area has a pending-fee mode. To launch Shopping, publish real prices and stock and configure delivery costs you can disclose for every listed area.
