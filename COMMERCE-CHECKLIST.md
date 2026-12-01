# Mirbahçe commerce development checklist

## Implemented

- [x] Server-rendered catalogue, fullscreen typeahead search, visual category menu, colour and availability filters, and maximum price filter.
- [x] Four locale routes, Turkish fallback, Russian interface copy, and Arabic RTL. Owner-editable catalogue and site content share commercial records across all languages.
- [x] Per-variant hex swatches, galleries, SKUs, price overrides, publication and availability. Dedicated inventory management supports tracked and untracked stock, thresholds, public count controls, and an adjustment history.
- [x] Persistent shopping bag and drawer. Offline guest checkout supports owner-enabled pickup or cash on delivery, configured regions and fees, acknowledgement of terms, and server-reviewed totals.
- [x] Wholesale minimums, increments, fixed unit and percentage pricing tiers. Pricing uses the highest qualifying tier and applies the lower of the tier price and existing catalogue offer. Discounts do not compound.
- [x] Orders and quotations in separate views. Order lines are snapshotted on submission. Approvals serialize inventory updates, and eligible cancellations restore the quantities actually deducted. Repeated status changes do not repeat stock movements or create additional email jobs.
- [x] Guest tracking, payment and fulfilment status, customer-language status emails, and Turkish administrator notifications with a retry queue. A mail failure leaves the order intact. SMTP delivery has an unavoidable ambiguity when a provider accepts a message just before a connection or database failure.
- [x] Saved site drafts, live desktop/mobile and locale preview, published version listing, and an editable Shop the Look image with product hotspots.
- [x] Turkey/TRY Merchant Center feed generator, per-product inclusion, eligibility report, and last generation status. The feed requires HTTPS, indexability, enabled cash on delivery with configured regions, visible prices, and the required product information.
- [x] Commerce schema migration and localized, unpublished legal draft pages. Production deployment remains separate from development.

- [x] White storefront with four-script sans-serif typography, studio and lifestyle images, per-variant swatches, responsive focal points, and animated navigation and bag.

## Pending implementation

- Bulk variant-specific price batches and richer campaign types, including quantity campaigns and countdown banners.
- Media usage reports, clickable site-preview editing, and a fuller translation and SEO health dashboard.
- Product comparison, PDF catalogues and quotations, print QR codes, and spreadsheet imports and exports.
- Checkout and bag event analytics, consent controls, Search Console reporting, Merchant API synchronization, and support for Google local inventory destinations.
- Centralized operational audit outside the implemented order events, inventory adjustments, price history, and publication history.
- Owner-approved fulfilment and policy text for each language. Product, company, and policy text with missing translations uses the Turkish source. The initial assets remain the imported catalogue images and the labelled architectural illustration.

## Externally blocked

- Final product catalogue, colour galleries, verified stock, manufacturer identifiers, legal review, store address, delivery regions and fees, and approved commercial methods.
- MeoHost account runtime and staging load validation under the reported 2 GB limit. The cPanel documentation lists ea-nodejs22. Verify that MeoHost installed it and confirm the application memory limits in the account. [cPanel Node.js versions](https://support.cpanel.net/hc/en-us/articles/360052155074-What-version-of-NodeJS-does-cPanel-offer)
- Production SMTP credentials, delivery verification, and authorization to launch.
- Merchant Center eligibility and review. Cash on delivery is among Google’s documented alternatives, and eligibility still depends on actual purchasing, fulfilment, policy, and feed compliance. [Google checkout requirements](https://support.google.com/merchants/answer/10249082?hl=en)
