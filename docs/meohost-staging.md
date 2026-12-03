# MeoHost cPanel staging

Use an isolated subdomain, database user, database and media directory. Keep production DNS, document roots, databases and email settings outside this procedure.

## Confirm account limits

1. Verify Application Manager or Setup Node.js App is available. Select Node.js 22 and run `node -v` inside the application's environment. cPanel supports the `ea-nodejs22` package on supported environments. Installation and account limits depend on the hosting plan. [cPanel Application Manager](https://docs.cpanel.net/cpanel/software/application-manager/102/)
2. Confirm the memory limit with MeoHost. For an account limited to 2 GB, build the release on a matching Linux runner with adequate memory. The Node heap cap covers only V8 heap. Passenger, Sharp, compilation workers and other processes contribute to total memory.
3. Keep the staging subdomain access-restricted and set `INDEXING_DISABLED=true`. Use a trusted HTTPS certificate before inviting reviewers. Verify that the HTTP URL redirects to HTTPS and the HTTPS URL passes certificate validation.

## Initialize and release

1. Create a new cPanel database and user with privileges on that database. Create a private directory for uploaded media with enough space for originals such as the app's generated WebP sizes. Keep it outside the document root and release directories. Back up the staging database and media before each upgrade.
2. Build at the same Git revision on Linux with Node 22 and npm. Run `npm ci`, `npm run typecheck`, `npm run lint` and `npm run build`. Preserve the resulting `.next` directory, plus `public`, `src`, `db`, `data`, `scripts`, `app.js`, `package.json`, `package-lock.json`, `tsconfig.json` and `next.config.ts` in the deployment. Keep platform-specific native dependencies such as Sharp on Linux, using `npm ci` in the release environment if dependencies are installed on the host. Include dev dependencies while running the initialization and other maintenance scripts.
3. Register the staging subdomain's application root with `app.js` as the startup file. Passenger provides the listener integration. Put environment values in cPanel or a private environment file available to both the application and initializer. Set `APP_ORIGIN=https://staging.example.com`, `INDEXING_DISABLED=true`, the staging `DB_*` values, an absolute `MEDIA_DIR` and unique `RATE_LIMIT_SECRET` and `ORDER_TOKEN_SECRET` values. Keep those secrets stable across releases. Set `TRUSTED_IP_HEADER` only after verifying that the front proxy owns the named header. [Passenger application setup](https://docs.cpanel.net/knowledge-base/web-services/using-passenger-applications/)
4. From the release directory in the application's Node environment, run `npm run db:init -- --seed` for an empty staging database. This validates the curated assets before inserting records. Run `npm run db:init` for upgrades. Use `npm run db:admin -- staging-admin@example.com` with a temporarily supplied `MIRBAHCE_ADMIN_PASSWORD` to create a staging administrator. Use the host's Passenger restart control or `touch tmp/restart.txt` from the application root.
5. Verify the storefront, admin login and all four languages. Confirm product and category images load, upload a small staging media file, restart, and verify that its URL still works. Test with concurrent catalogue navigation, stock workspace use and image requests while watching resident memory, request errors and cPanel resource faults. A representative run must stay under the account limit without restarts or 5xx responses.

## SMTP and scheduled retries

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` and `NOTIFICATION_TO` for a staging mailbox. Limit staging orders and submissions to approved test recipients. Submit a quotation and an order, approve the order in staging, and verify the messages, links and TLS with that mailbox. Use a test product for any staged prices and stock.

Set `MAIL_CRON_SECRET` to at least 32 random characters, independent of the session and order secrets. Store the header line `Authorization: Bearer <secret>` in a private file with mode `600` in the account. Schedule this command every five minutes with a time limit and failure monitoring. If staging HTTP access is restricted, allow this authenticated endpoint from the scheduler or add the staging access credentials through a private curl config.

```sh
curl --fail --silent --show-error --max-time 45 --request POST \
  --header @"$HOME/.mirbahce-staging-mail-header" \
  https://staging.example.com/api/maintenance/mail
```

The endpoint claims due order and quotation jobs in bounded batches. Failed jobs retry with backoff up to six attempts. Administrators can retry later after correcting configuration. Test retries by making a staging-only message fail, restoring SMTP and checking the next due run. A 200 response confirms the batch ran. Verify actual delivery and statuses in the order or quotation views.

Keep catalogue data and media backups together. Roll back by returning Passenger to the previous verified release, with the same persistent media directory. Use the matching backup if a schema or data rollback is required.

## Search, shared links and handoff

- Run `MIRBAHCE_TEST_ORIGIN=https://your-staging-host node scripts/search-and-discovery-smoke.mjs` only against disposable staging loaded with the curated catalogue. Pass `INDEXING_DISABLED=true` to the test if the target is not indexable. Optional `MIRBAHCE_TEST_CHROME` enables the mobile and desktop browser pass.
- Before sharing a production URL, confirm HTTPS and verify its canonical, Turkish social card, sitemap and robots on the real domain. Use crawler-visible HTML and structured product facts; `/llms.txt` is a supplementary public catalogue index, not a requirement or a ranking guarantee, and stays unavailable with indexing disabled.
- Use real values in the admin for price and stock. Never use the disposable seed prices in production or in Merchant Center. Verify delivery terms, the approved privacy and order wording, and SMTP delivery on the target host before switching on orders or submitting a product feed.
