# Deploy staging (Cloudflare Workers + GitHub Actions)

End-to-end setup from a **new Cloudflare account** to a working **repo deploy** on `main`. This site is EmDash on Astro: Worker + D1 (`DB`) + R2 (`MEDIA`) + SESSION KV.

CLI steps have companion scripts in [`scripts/deploy/`](scripts/deploy/), numbered in the order this guide runs them. They read Cloudflare credentials from `.env`, which wins over anything exported in the shell, and name the target account before they change it. Do not `export` the token, commit `.env`, or paste the token into chat.

Current staging Worker: `spaghettiabc-staging`  
Public URL shape: `https://spaghettiabc-staging.<subdomain>.workers.dev`

---

## What you need

- A Cloudflare account ([dash.cloudflare.com](https://dash.cloudflare.com))
- This repo cloned, and [mise](https://mise.jdx.dev) installed. `01-login.sh` trusts [`mise.toml`](mise.toml) and installs the pinned Node (CI uses the same pin via `jdx/mise-action`)
- `gh` CLI logged into GitHub (for secrets/vars), or use the GitHub UI
- Repo already contains: `cloudflare.config.ts`, `src/worker.ts`, `.github/workflows/deploy.yml`

---

## Part A — Cloudflare account (one-time)

### 1. Create / open the account

1. Sign up or log in at [dash.cloudflare.com](https://dash.cloudflare.com).
2. Free Workers is enough to start. Paid ($5/mo) helps later (more CPU, 30-day D1 Time Travel).

### 2. Enable R2

R2 is **not** on by default. Without this, deploy fails with “Please enable R2” / bucket not found.

1. Open [R2](https://dash.cloudflare.com/?to=/:account/r2).
2. Accept / enable R2 for the account.

### 3. Install Node and deps, and log the `cf` CLI in

```bash
scripts/deploy/01-login.sh
```

If the login reaches several accounts, the script asks which one hosts staging. It writes `CLOUDFLARE_ACCOUNT_ID` to `.env`.

### 4. Create an API token and store it in `.env`

The login above only picks the account. Every later script uses this token, because `emdash migrate` against remote D1 does not accept the interactive login.

1. [API Tokens](https://dash.cloudflare.com/profile/api-tokens) → **Create Token**.
2. Start from **Edit Cloudflare Workers**, or a custom token.

**Permissions that work for this repo:**

- Account → **Workers Scripts**: Edit
- Account → **D1**: Edit ← required for `emdash migrate` (easy to miss on the Workers template)
- Account → **Workers R2 Storage**: Edit
- Account → **Workers KV Storage**: Edit
- Account → **Account Settings**: Read

**Account resources:** Include → the account you logged into.

**Zone resources:** If the UI asks for a zone resource, set **Include → All zones** (even with no custom domain). Staging uses `workers.dev`.

Copy the token **once**. Then:

```bash
scripts/deploy/02-credentials.sh
```

The script hides the paste, writes `CLOUDFLARE_API_TOKEN` to `.env`, and checks that the token reaches the account from step 3. Replace the token with `FORCE_TOKEN=1 scripts/deploy/02-credentials.sh`.

### 5. Encryption key

```bash
scripts/deploy/03-encryption-key.sh
```

Store the same key in a password manager. You must upload it to the Worker after the first deploy.

### 6. Create or reuse staging storage

Storage must exist, with its IDs pinned in `cloudflare.config.ts`, before the first deploy. A binding without an ID would make `cf deploy` provision a new, empty resource, so never omit one (production mode throws until its IDs exist).

| Resource | Binding | Typical name |
|----------|---------|--------------|
| D1 | `DB` | `spaghettiabc-staging` |
| R2 | `MEDIA` | `spaghettiabc-staging-media` |
| KV | `SESSION` | `spaghettiabc-staging-session` |
| Images | `IMAGES` | (platform) |
| Durable Object | `EMDASH_ROOMS` | `EmDashRoom` |

```bash
scripts/deploy/04-list-storage.sh
scripts/deploy/05-ensure-storage.sh
```

`05-ensure-storage.sh` creates what is missing, then pins the live D1 UUID and KV id (through `06-pin-config.sh`). New resources get the jurisdiction of the `MEDIA` binding, if it has one. The script stops if the bucket exists in another jurisdiction: the default R2 list does not show those, and the Worker would not see it.

Commit the pinned IDs and merge them to `main` before Part B: CI deploys the IDs on `main`.

**Workers Cache (route cache):** production builds enable `cacheCloudflare()` in `astro.config.mjs` (the adapter writes `cache.enabled` into the generated Cloudflare config). Public pages opt in via existing `Astro.cache.set` hints; TTL is set once in `base.astro`. `src/worker.ts` must export `EmDashWorker` so scheduled publishes purge by tag. The editor toolbar is `toolbar: "client"` so Flavia still gets the edit pill on cached HTML.

### 7. First deploy

If the sending domain is already onboarded ([below](#contact-form--emdash-system-email--turnstile-adr-0013)), put `CONTACT_SENDING_IDENTITY` in `.env` first. The script warns when it is missing.

```bash
scripts/deploy/07-deploy.sh
```

Successful deploy prints a URL like:

`https://spaghettiabc-staging.<subdomain>.workers.dev`

Put that origin in `.env` as `STAGING_URL`, with no trailing slash.

### 8. Put the encryption key on the Worker

```bash
scripts/deploy/08-put-secret.sh
```

The script reads the same value as `.env` and does not print it.

### Contact form + EmDash system email + Turnstile (ADR-0013)

`cloudflare.config.ts` declares `sendEmail` binding `EMAIL` (Modulo contatti + EmDash `cloudflareEmail` for magic links / invites).

1. Onboard the sending domain in Cloudflare Email Service (SPF/DKIM).
2. Set the verified sending identity as the **build-time** env var `CONTACT_SENDING_IDENTITY` (public address, not a secret), so `cloudflareEmail({ from })` is registered in the Worker bundle: in `.env` for `07-deploy.sh`, and a GitHub Actions variable for CI (`10-github.sh` copies it from `.env`). Without it the build has no email provider: Settings → Email stays unconfigured and every enquiry fails.
3. Create a Turnstile widget (Managed) in the Cloudflare dashboard, listing every hostname the site is served on (submissions from any other are refused).

Then, on each environment, after the first deploy and the admin setup (Part A step 9, below):

4. **Plugins → contact-form → Settings:** enter Flavia’s enquiry inbox, the Turnstile secret key, and the site key. Without the inbox every enquiry fails. The secret is stored encrypted, so it needs `EMDASH_ENCRYPTION_KEY` on the Worker (above). The site key switches Turnstile on: until it is set the form works without it, and with it but no secret every submission fails on purpose.
5. **Settings → Cache → Refresh all pages**, now and after every change to these settings: saving plugin settings does not purge cached pages, which stay fresh for 5 minutes and are then served stale while revalidating for up to a day.
6. Check **Impostazioni sito → Email / PEC** (`legal_email`), the public address in the footer.
7. **Settings → Email** should show Cloudflare Email Sending; use **Send test email**. After choosing another provider there, SMTP included, re-run the **Deploy** workflow: EmDash switches only the Worker instance that saved it, so the others keep the old choice (or `no email provider`) until they restart, even when the test email arrives.

If `CONTACT_SENDING_IDENTITY`, `TURNSTILE_SITE_KEY`, or `TURNSTILE_SECRET_KEY` were ever set as Worker secrets, they are unused and can be deleted by hand.

**Enquiry not delivered?** Look for `[plugin:contact-form] enquiry not delivered: <cause>` in the Worker's logs, e.g. `send failed E_SENDER_DOMAIN_NOT_AVAILABLE`, `no email provider`, `inbox missing`, or `turnstile hostname-mismatch`. For a failed send, EmDash's `[email:deliver]` line has the provider's full error. `provider timeout, delivery unconfirmed` means the mail may still have arrived. `cloudflare.config.ts` does not enable Workers Logs, so past lines are not kept: open the Worker → **Logs** → **Live** and submit again. Rate-limited, invalid, and ordinary refused-token submissions are not logged.

Local Node: EmDash’s console provider prints CMS mail and enquiries (no Cloudflare send). Every `npm run dev` stores a test inbox, so submissions work, and Cloudflare's always-pass Turnstile [test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/), so the consent step shows; the keys need `EMDASH_ENCRYPTION_KEY`, and submitting with them needs internet access. Workers must not log enquiry PII.

### 9. Finish EmDash setup (you first)

1. Open `https://spaghettiabc-staging.<subdomain>.workers.dev/_emdash/admin`
2. Complete the wizard. **You** must finish it first (first completer = admin).
3. For client content entry, choose **Sito vuoto** (empty site — schema from seed, no demo content).
4. Register a passkey on that hostname.
5. Settings → **Backups** → enable daily automatic backups (optional but recommended).

Schema comes from the seed bundled at build time (`seed/seed.json`). Locally, `npm run seed` upserts into **`./data.db`** (Node/SQLite) — stop `dev` first. It does **not** push to remote D1.

---

## Part B — GitHub Actions deploy (repo CI)

Workflow: [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)

On `push` to `main` and `workflow_dispatch`:

`npm ci` → `build:staging` → `emdash migrate` → `schema:check` → `schema:apply --phase pre` → `cf deploy --prebuilt --mode staging` → (Time Travel bookmark if destructive) → `schema:apply --phase post` → `schema:verify` → `emdash migrate --check`

Collections/fields are deployed by the schema loop, see [Schema changes](#schema-changes). Pull requests run [`schema.yml`](.github/workflows/schema.yml) (check, tests, rehearsal, staging dry-run plan, typecheck).

### 1. Migration fingerprint

```bash
scripts/deploy/09-fingerprint.sh
```

It builds, then prints the fingerprint of the pinned D1 and the exact command for step 2.

Update `EMDASH_TARGET_FINGERPRINT` only after you intentionally change migration target (account/DB): it is the guard against migrating the wrong database.

### 2. GitHub secrets and variables

| Name | Where it comes from |
|------|---------------------|
| `CLOUDFLARE_API_TOKEN` | `.env`, same token as Part A |
| `CLOUDFLARE_ACCOUNT_ID` | `.env`, chosen in `01-login.sh` |
| `D1_DATABASE_ID` | pinned staging D1 UUID in `cloudflare.config.ts` |
| `EMDASH_TARGET_FINGERPRINT` | `scripts/deploy/09-fingerprint.sh` |
| `STAGING_URL` | `.env`, public origin of the staging Worker |
| `CONTACT_SENDING_IDENTITY` | `.env`, verified Cloudflare Email Sending identity (public); left unchanged on GitHub when `.env` has none |
| `EMDASH_TOKEN` | staging admin, step 3 |

```bash
scripts/deploy/10-github.sh '<fingerprint>'
```

The script sets everything except `EMDASH_TOKEN`, and refuses to run while `main` pins other D1/KV IDs than your checkout. You can also set them by hand in the GitHub UI: **Settings → Secrets and variables → Actions**.

### 3. EmDash API token

The workflow stops without it. As an admin user on staging, create a personal access token in the admin (prefix `ec_pat_`) with scopes `schema:read schema:write content:read content:write` (or `admin`), then:

```bash
gh secret set EMDASH_TOKEN
```

### 4. Run CI once

```bash
gh workflow run Deploy --repo <owner>/<repo>
gh run watch --repo <owner>/<repo>
```

Or Actions → **Deploy** → **Run workflow**.

All steps should be green: build, inspect migrate, apply migrate, schema check/pre, deploy, schema post/verify, check migrate.

After that, every push to `main` deploys the same way.

---

## Part C — Day-to-day

| Task | Command / place |
|------|------------------|
| Local dev | `npm run dev` (Node + SQLite `./data.db` + `uploads/`; need `.env`) |
| Workers smoke | `npm run check:workerd` (staging-mode `astro build` + `astro preview` under `workerd`; empty local D1 is fine) |
| Deploy | push to `main`, or `gh workflow run Deploy` to re-run it |
| Deploy without CI | `scripts/deploy/07-deploy.sh`, only if Actions is unavailable: it uploads your checkout and skips `emdash migrate` and `schema:apply` |
| Inspect or run core migrations | `scripts/deploy/migrate.sh --status` |
| Admin (staging) | `https://spaghettiabc-staging.<subdomain>.workers.dev/_emdash/admin` |
| Pull content to local | `emdash site export` from staging → `site import` into an **empty** local content area |
| Wipe staging D1 | [`docs/ops/wipe-staging.md`](docs/ops/wipe-staging.md) (same DB id; then Sito vuoto) |
| Stuck migrate lock | [`docs/ops/stuck-migration-lock.md`](docs/ops/stuck-migration-lock.md) (`--take-over-lock`) |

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
- **Destructive** (removals) needs `--allow-destructive`; the migration is then marked `"destructive": true`. Before the post phase CI records a D1 Time Travel bookmark and prints the restore command in the job summary (`npx cf d1 time-travel restore <D1_DATABASE_ID> --bookmark=<id> --mode staging`; it rolls back all D1 writes since, editor edits included).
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

### One-time human setup

1. `STAGING_URL` and `EMDASH_TOKEN` on GitHub: [Part B](#part-b--github-actions-deploy-repo-ci), steps 2 and 3.
2. Locally, once per clone: `npm install` runs `prepare`, which sets `core.hooksPath=.githooks` (pre-commit `schema:check` only).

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
| Please enable R2 / bucket not found | Enable R2 in dashboard; `scripts/deploy/05-ensure-storage.sh` |
| KV namespace title already exists | `scripts/deploy/05-ensure-storage.sh` finds and pins the existing one |
| Zone resource required on API token | Include → **All zones** |
| `these credentials cannot access account …` | The token belongs to another account: re-run `01-login.sh` to choose the account, or `FORCE_TOKEN=1 scripts/deploy/02-credentials.sh` |
| `CLOUDFLARE_API_TOKEN is required for D1 migrations` | Put the token in `.env` with `scripts/deploy/02-credentials.sh`; OAuth login alone is not enough |
| CI migrate fingerprint mismatch | Re-run `scripts/deploy/09-fingerprint.sh`, update `EMDASH_TARGET_FINGERPRINT` |
| Migration lock has been held since… | No other migrate running → [`docs/ops/stuck-migration-lock.md`](docs/ops/stuck-migration-lock.md) |
| Site package import: target not empty / cannot receive import | Wipe or empty content; if only seed relations remain, see [`docs/ops/wipe-staging.md`](docs/ops/wipe-staging.md#site-import-after-wipe) |
| Install scripts warning (workerd/fsevents) | Repo `package.json` → `allowScripts` (shared); re-approve pins after upgrades |

---

## Checklist

- [ ] Cloudflare account open
- [ ] R2 enabled
- [ ] `scripts/deploy/01-login.sh`
- [ ] `scripts/deploy/02-credentials.sh` (token in `.env`)
- [ ] `scripts/deploy/03-encryption-key.sh` (key also in a password manager)
- [ ] `scripts/deploy/05-ensure-storage.sh`; pinned IDs merged to `main`
- [ ] `scripts/deploy/07-deploy.sh` succeeds
- [ ] `scripts/deploy/08-put-secret.sh`
- [ ] Admin setup completed (empty site for client UAT)
- [ ] GitHub secret `CLOUDFLARE_API_TOKEN` (includes **D1 Edit**)
- [ ] GitHub vars `CLOUDFLARE_ACCOUNT_ID`, `D1_DATABASE_ID`, `EMDASH_TARGET_FINGERPRINT`, `STAGING_URL`, `CONTACT_SENDING_IDENTITY` (verified sending identity; enables `cloudflareEmail` at build): `scripts/deploy/10-github.sh`
- [ ] GitHub secret `EMDASH_TOKEN` (EmDash admin API token, schema loop)
- [ ] Manual **Deploy** workflow green
