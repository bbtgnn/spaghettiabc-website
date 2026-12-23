# Deploy (Cloudflare Workers + GitHub Actions)

Two environments on the spaghettiabc Cloudflare account, each with its own Worker, D1, R2 bucket, KV namespace, and encryption key. [`cloudflare.config.ts`](cloudflare.config.ts) is the only place that names the account, the Workers, and their storage. Why it works this way: [ADR 0017](docs/adr/0017-hosting-environments.md).

| | Staging | Production |
|--|---------|------------|
| Deploy | push to `main` | `gh workflow run Deploy -f environment=production` |
| GitHub settings | repository level | `production` environment |

Deploys use storage; they never create it.

---

## Deploying

[`deploy.yml`](.github/workflows/deploy.yml) builds, migrates the EmDash core tables, applies the schema, and deploys the Worker, for either environment. Re-run staging with `gh workflow run Deploy`. Collections and fields go through [Schema changes](#schema-changes).

`npm run deploy:<environment>` uploads your checkout and skips migrations and schema. Use it for an environment's first deploy, or when GitHub Actions is unavailable.

| Task | Command / place |
|------|------------------|
| Local dev | `npm run dev` (Node + SQLite `./data.db` + `uploads/`; needs `.env`) |
| Workers smoke | `npm run check:workerd` (staging build under `workerd`; empty local D1 is fine) |
| Core migration status | `npm run migrate:<environment> -- --status` |
| Admin | `<site URL>/_emdash/admin` |
| Wipe staging D1 | [`docs/ops/wipe-staging.md`](docs/ops/wipe-staging.md) |
| Stuck migration lock | [`docs/ops/stuck-migration-lock.md`](docs/ops/stuck-migration-lock.md) |

Core migration commands need a build of that environment, and a Cloudflare API token in `.env` (`cf auth login` is not enough):

- [Create it](https://dash.cloudflare.com/profile/api-tokens) from the **Edit Cloudflare Workers** template, then add **D1: Edit**, which the template lacks. It also needs Workers Scripts, R2 Storage, and KV Storage: Edit, and Account Settings: Read.
- **Account resources:** the spaghettiabc account. **Zone resources**, if asked: all zones.

**Workers Cache:** production builds enable `cacheCloudflare()` in `astro.config.mjs`. Public pages opt in with `Astro.cache.set`; the TTL is set once in `base.astro`. `src/worker.ts` must export `EmDashWorker` so scheduled publishes purge by tag. The editor toolbar is `toolbar: "client"` so Flavia still gets the edit pill on cached HTML.

### Content pull (staging → local)

```bash
npx emdash login --url https://spaghettiabc-staging.<subdomain>.workers.dev
npx emdash site export --url https://spaghettiabc-staging.<subdomain>.workers.dev --output staging.emdash
# Local must be empty of content (fresh setup), then:
npx emdash site import staging.emdash --url http://localhost:4321 --analyze
npx emdash site import staging.emdash --url http://localhost:4321 --plan sha256:<digest> --confirm
```

Treat `.emdash` packages like DB backups (they include emails). Users/passkeys are not in the package.

---

## New environment (one-time)

The commands say `production`; staging is the same with its own names. You need the spaghettiabc Cloudflare account with [R2 enabled](https://dash.cloudflare.com/?to=/:account/r2), `npx cf auth login`, and `gh`.

### 1. Create the storage in `eu`

Location is fixed at creation: storage created without `eu` has to be replaced, not edited. Use the names in `cloudflare.config.ts`.

```bash
# --mode staging only selects the account, which both environments share
npx cf d1 create --mode staging --jurisdiction eu --name spaghettiabc
npx cf kv namespaces create --mode staging --jurisdiction eu --title spaghettiabc-session
npx cf r2 buckets create --mode staging --cf-r2-jurisdiction eu --name spaghettiabc-media
```

Check that D1 and KV say `"jurisdiction": "eu"`, and that the bucket is in the `eu` list:

```bash
npx cf d1 list --mode staging
npx cf kv namespaces list --mode staging
npx cf r2 buckets list --mode staging --cf-r2-jurisdiction eu
```

### 2. Put the D1 and KV ids in `cloudflare.config.ts`

Commit them. Until both are set, every command for that environment stops.

### 3. First deploy, with a new encryption key

```bash
mkdir -p tmp
printf '{"EMDASH_ENCRYPTION_KEY":"%s"}\n' "$(npx emdash secrets generate)" > tmp/secrets.json
```

Save the key from `tmp/secrets.json` in the password manager **before** deploying: Cloudflare never shows it again. Each environment has its own key; do not reuse the one in `.env`.

```bash
npm run deploy:production -- --secrets-file tmp/secrets.json
rm tmp/secrets.json
```

Later deploys keep the key, and stop if the Worker has none. **Never upload a different key to a live environment:** the plugin secrets stored with the old one (Turnstile, Google reviews, SMTP) become unreadable. To rotate, run `npx cf workers secrets update EMDASH_ENCRYPTION_KEY --mode <environment> --type secret_text` and paste `new-key,old-key`.

### 4. Finish the EmDash setup (you first)

1. Open `<site URL>/_emdash/admin` right away: whoever completes the wizard first is the admin.
2. Choose **Sito vuoto** (schema from the seed, no demo content) and register a passkey.
3. **Settings → Backups** → enable daily automatic backups.
4. Create a personal access token with scopes `schema:read schema:write content:read content:write`, for `EMDASH_TOKEN` below.

### 5. GitHub settings

For production, first create a GitHub [environment](https://github.com/spaghettiabc/website/settings/environments) named `production`, limited to the `main` branch, with required reviewers. Add `--env production` to the commands below. For staging, leave it out.

| Name | Kind | Value |
|------|------|-------|
| `CLOUDFLARE_API_TOKEN` | secret | the API token described in [Deploying](#deploying) |
| `EMDASH_TOKEN` | secret | from step 4 |
| `STAGING_URL` or `PRODUCTION_URL` | variable | site origin, no trailing slash |
| `EMDASH_TARGET_FINGERPRINT` | variable | `target.fingerprint` from the command below |
| `CONTACT_SENDING_IDENTITY` | variable | verified sending address ([below](#contact-form-system-email-and-turnstile-adr-0013)); shared unless overridden |

```bash
npm run -s migrate:production -- --status --json
gh secret set EMDASH_TOKEN --env production
gh variable set PRODUCTION_URL --env production
```

The fingerprint identifies the account and database: CI refuses to migrate any other. Change it only when you mean to move the environment.

### 6. Run the workflow

```bash
gh workflow run Deploy -f environment=production
```

---

## Contact form, system email, and Turnstile (ADR-0013)

`cloudflare.config.ts` declares `sendEmail` binding `EMAIL` (Modulo contatti + EmDash `cloudflareEmail` for magic links / invites).

1. Onboard the sending domain in Cloudflare Email Service (SPF/DKIM).
2. Set the verified sending identity as the **build-time** env var `CONTACT_SENDING_IDENTITY` (public address, not a secret), so `cloudflareEmail({ from })` is registered in the Worker bundle: the `CONTACT_SENDING_IDENTITY` GitHub variable. Without it the build has no email provider: Settings → Email stays unconfigured and every enquiry fails.
3. Create a Turnstile widget (Managed) in the Cloudflare dashboard, listing every hostname the site is served on (submissions from any other are refused).

Then, on each environment, after the first deploy and the admin setup ([New environment](#new-environment-one-time), step 4):

4. **Plugins → contact-form → Settings:** enter Flavia’s enquiry inbox, the Turnstile secret key, and the site key. Without the inbox every enquiry fails. The secret is stored encrypted, so it needs `EMDASH_ENCRYPTION_KEY` on the Worker. The site key switches Turnstile on: until it is set the form works without it, and with it but no secret every submission fails on purpose.
5. **Settings → Cache → Refresh all pages**, now and after every change to these settings: saving plugin settings does not purge cached pages, which stay fresh for 5 minutes and are then served stale while revalidating for up to a day.
6. Check **Impostazioni sito → Email / PEC** (`legal_email`), the public address in the footer.
7. **Settings → Email** should show Cloudflare Email Sending; use **Send test email**. After choosing another provider there, SMTP included, re-run the **Deploy** workflow: EmDash switches only the Worker instance that saved it, so the others keep the old choice (or `no email provider`) until they restart, even when the test email arrives.

If `CONTACT_SENDING_IDENTITY`, `TURNSTILE_SITE_KEY`, or `TURNSTILE_SECRET_KEY` were ever set as Worker secrets, they are unused and can be deleted by hand.

**Enquiry not delivered?** Look for `[plugin:contact-form] enquiry not delivered: <cause>` in the Worker's logs, e.g. `send failed E_SENDER_DOMAIN_NOT_AVAILABLE`, `no email provider`, `inbox missing`, or `turnstile hostname-mismatch`. For a failed send, EmDash's `[email:deliver]` line has the provider's full error. `provider timeout, delivery unconfirmed` means the mail may still have arrived. `cloudflare.config.ts` does not enable Workers Logs, so past lines are not kept: open the Worker → **Logs** → **Live** and submit again. Rate-limited, invalid, and ordinary refused-token submissions are not logged.

Local Node: EmDash’s console provider prints CMS mail and enquiries (no Cloudflare send). Every `npm run dev` stores a test inbox, so submissions work, and Cloudflare's always-pass Turnstile [test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/), so the consent step shows; the keys need `EMDASH_ENCRYPTION_KEY`, and submitting with them needs internet access. Workers must not log enquiry PII.

---

## Schema changes

`seed/seed.json` collections + fields **and** `blockTypes` are the single source of truth. Migrations in `schema/migrations/` are generated from it and replayed on staging by CI (block-type ops run in **pre**, before any `blocks` field / `allowedTypes`). Migrations already on `main` (and applied on staging) are immutable; migrations that exist only on a PR branch may be rewritten. Taxonomies, menus, settings and content are out of scope (seed content is local fixtures only).

### The loop

1. Edit `seed/seed.json`, **or** change fields in the local admin and run `npm run schema:pull` (this checkout's server running; writes the live local schema back into the seed). `schema:pull` defaults to this worktree's dev port (`PORT` in `.env.local`, else 4321) and exits 2 if that port is served by another checkout; pass `--url` to point elsewhere.
2. `npm run schema:generate [name]` writes `schema/migrations/NNNN_<name>.json`. Exit 3 prints a STOP (table below).
3. `npm run schema:check` (also the pre-commit hook), then commit seed + migration together.
4. Open a PR: `schema.yml` runs check, tests, `schema:rehearse` (base seed with content, then all migrations on a throwaway server), `schema:apply --dry-run` against staging (`STAGING_URL` + `EMDASH_TOKEN`), and typecheck. Those guards are CI-only; locally, pre-commit still runs `schema:check`. Run `npm run schema:rehearse` by hand when you want a dress rehearsal (on Windows it no-ops with a warning).
5. Merge to `main`: deploy applies **pre** ops and backfills, deploys the Worker, applies **post** ops, then `schema:verify` asserts live == seed.

`npm run dev` refuses to wipe a `data.db` with unsaved local schema edits (`npx astro dev`, `schema:pull`, `schema:generate`, or `FORCE_WIPE=1 npm run dev` to discard). Never change collections/fields in the staging admin: `schema:drift --url <staging>` reports it and the next deploy stops with DRIFT.

### First deploy (baseline)

`0001_baseline` is the seed schema at `54fba9183fd3`, which includes the i18n change that set `translatable: false` on 16 fields (homepage chrome and refs, `tours.calendly_url`, `libri.buy_url`, `site_globals.calendly_url`). EmDash never changes `translatable` in place, so that change has no migration; as `docs/site-structure.md` says, it needs a wipe and reseed.

- Staging already at the new schema: the first deploy is a no-op.
- Staging still on the pre-i18n schema (`347671ecdbe6`): `schema:apply --phase pre` stops with DRIFT (exit 4) before the Worker deploys and before anything is written. Either wipe and reseed staging (`npx emdash export-seed` first), or, if content must be kept, add new fields with the final flags, backfill, and remove the old ones (expand pattern, `--allow-destructive`) as a normal migration. Then re-run the deploy.

### Phases and policies

- **pre**: everything except removals (add/update fields and collections, reorder), then backfills. **post**: `removeField` / `deleteCollection`, after the code deploy so old code never reads a missing column.
- **Destructive** (removals) needs `--allow-destructive`; the migration is then marked `"destructive": true`. Before the post phase CI records a D1 Time Travel bookmark and prints the restore command in the job summary (`npx cf d1 time-travel restore <d1-id> --bookmark=<id> --mode <environment>`; it rolls back all D1 writes since, editor edits included).
- **Drafts are stage-only**: a backfill writes into a pending editor draft, never publishes it. Destructive post ops on a collection are blocked (exit 5) while any entry there has a pending draft without the backfilled value; publish or discard those drafts, then re-run the deploy.
- **i18n**: backfills of non-translatable fields write the default locale only. `translatable` true to false, `required`, `unique` and field `type` (outside string/text/slug) can never change in place.
- A removed field or collection slug is never reused.

### STOP codes (`schema:generate`, exit 3) and the agent's move

| STOP | Do |
|------|----|
| `AMBIGUOUS_FIELD_RENAME` / `AMBIGUOUS_COLLECTION_RENAME` | Real rename: `--rename coll.old=new --allow-destructive` (fields; collections need a manual content migration). Not a rename: `--resolve drop-add:coll.old,coll.new --allow-destructive` |
| `FIELD_TYPE_CHANGE_UNSUPPORTED`, `FIELD_FLAG_CHANGE_REFUSED`, `REFERENCE_CHANGE_UNSUPPORTED` | Expand pattern: new field with the final type/flags (`required: true` is allowed at creation), `--rename coll.old=new --allow-destructive`; a type change emits a `.backfill.mjs` stub, replace its `TODO` throw with `transform(value, entry)` |
| `PROPERTY_NOT_CLEARABLE` | Keep the property, or set an explicit new value |
| `SLUG_REUSE` | Pick a new slug |
| `DESTRUCTIVE_NOT_ALLOWED` | Re-run with `--allow-destructive` once data loss is intended |

### Exit codes (all `schema:*` scripts)

| Code | Meaning | Agent action |
|------|---------|--------------|
| 0 | ok | none |
| 1 | check failed / seed differs from migrations | `npm run schema:generate`; never edit a migration that is already on `main` |
| 2 | usage error | fix arguments |
| 3 | generator STOP (JSON `{stop, details, hint}` on stdout) | table above |
| 4 | live DRIFT (staging schema matches no migration state; also the first deploy while staging is still pre-i18n, see [First deploy](#first-deploy-baseline)) | `schema:drift --url "$STAGING_URL"`, revert the admin edit or `schema:pull` against it, commit a migration for it; do not re-run deploy blindly |
| 5 | blocked (pending drafts, or destructive not allowed) | resolve drafts, then re-run the deploy |
| 6 | remote / API error | check `STAGING_URL`, `EMDASH_TOKEN`, then retry (apply is idempotent) |

Once per clone, `npm install` runs `prepare`, which sets `core.hooksPath=.githooks` (pre-commit `schema:check` only).

---

## Backups (short)

| What | Restorable? | Notes |
|------|-------------|--------|
| D1 Time Travel | Yes | Always on; 7d Free / 30d Paid |
| EmDash JSON in R2 `backups/` | No | Inspection only; needs Worker cron |
| R2 media files | Only if you sync elsewhere | No Cloudflare Time Travel for R2 |
| `EMDASH_ENCRYPTION_KEY` | N/A | Keep in secret manager; not in D1 dumps |

---

## Troubleshooting

| Error | Fix |
|-------|-----|
| Please enable R2 / bucket not found | Enable R2 in the dashboard; check the bucket is in `eu` ([New environment](#new-environment-one-time), step 1) |
| KV namespace title already exists | `npx cf kv namespaces list --mode staging` → put its `id` in `cloudflare.config.ts` if its jurisdiction is `eu` |
| `production storage is not provisioned yet` | Expected until production's IDs are in `cloudflare.config.ts` |
| `required secrets have not been set: EMDASH_ENCRYPTION_KEY` | First deploy only: pass `--secrets-file` ([New environment](#new-environment-one-time), step 3) |
| `The Build Output targets account …` | Your shell or `.env` sets another `CLOUDFLARE_ACCOUNT_ID`: remove it |
| Zone resource required on API token | Include → **All zones** |
| `CLOUDFLARE_API_TOKEN is required for D1 migrations` | Put the token in `.env`; `cf auth login` is not enough |
| CI migrate fingerprint mismatch | Check that the account and D1 in `cloudflare.config.ts` are the intended ones, then re-read it with `--status` |
| Migration lock has been held since… | No other migrate running → [`docs/ops/stuck-migration-lock.md`](docs/ops/stuck-migration-lock.md) |
| Site package import: target not empty / cannot receive import | Wipe or empty content; if only seed relations remain, see [`docs/ops/wipe-staging.md`](docs/ops/wipe-staging.md#site-import-after-wipe) |
| Install scripts warning (workerd/fsevents) | Repo `package.json` → `allowScripts` (shared); re-approve pins after upgrades |
