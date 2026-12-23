# Deploy (Cloudflare Workers + GitHub Actions)

EmDash on Astro: Worker + D1 (`DB`) + R2 (`MEDIA`) + SESSION KV, with `staging` and `production` modes in [`cloudflare.config.ts`](cloudflare.config.ts). Hosting account, bootstrap-vs-deploy, and EU data location: [ADR-0016](docs/adr/0016-hosting-spaghettiabc-account.md), [ADR-0017](docs/adr/0017-cf-toolchain-bootstrap-vs-deploy.md), [ADR-0018](docs/adr/0018-eu-jurisdiction-d1-r2-kv.md).

| | Staging | Production |
|--|---------|------------|
| Worker / D1 / R2 / KV names | `cloudflare.names.ts` | same module |
| Committed IDs | `cloudflare.ids.ts` | same file (absent until bootstrap) |
| URL | `https://spaghettiabc-staging.<subdomain>.workers.dev` | `workers.dev` first; custom domain later |
| Deploy | push to `main` / `deploy:staging` | manual (`deploy:production`) until go-live |

Bindings stay `DB`, `MEDIA`, `SESSION`, `IMAGES`, `EMDASH_ROOMS` in both modes. `MEDIA` passes `jurisdiction: "eu"` so the Worker resolves the jurisdictional bucket.

---

## What you need

- spaghettiabc Cloudflare account ([dash.cloudflare.com](https://dash.cloudflare.com)); R2 enabled; billing as needed
- This repo; Node from [`mise.toml`](mise.toml) (CI uses the same pin via `jdx/mise-action`); npm
- `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` for remote ensure / migrate / deploy (`cf auth login` is fine for interactive create; OAuth alone is not enough for `emdash migrate`)
- `gh` CLI (or GitHub UI) for secrets/vars

---

## Bootstrap vs deploy

| Path | Command | Creates resources? |
|------|---------|-------------------|
| Bootstrap (operator, once per env) | `npm run cf:ensure -- <staging\|production>` | Yes — missing D1/R2/KV with `eu`; writes IDs; tags |
| Verify (deploy + CI) | `npm run cf:ensure -- <env> --check` | **No** — fails if missing, ID mismatch, or non-EU |

`cf deploy` does **not** auto-provision storage. Create with ensure, commit the IDs it wrote, then deploy. Names and IDs: root `cloudflare.names.ts` and `cloudflare.ids.ts`. Implementation: local package `packages/cloudflare` (`@spaghettiabc/cloudflare`), `npm run cf:ensure`.

---

## Part A — Bootstrap an environment (one-time)

### 1. Account ready

1. Sign in to the **spaghettiabc** account; enable R2; pick the `workers.dev` subdomain.
2. Install deps; set `CLOUDFLARE_ACCOUNT_ID` and a token with Workers / D1 / R2 / KV edit, Account Settings read, and Account Tag Write.

```bash
npm ci
export CLOUDFLARE_ACCOUNT_ID='…'
export CLOUDFLARE_API_TOKEN='…'
```

### 2. Encryption key (local + password manager)

```bash
cp .env.example .env
npx emdash secrets generate
# put the value in .env as EMDASH_ENCRYPTION_KEY=…
```

Each environment gets its **own** key. Generate and store it before ensure; `cf:ensure` only prints manual guidance for the Worker secret today (it does not set `EMDASH_ENCRYPTION_KEY`). Put the secret with `cf workers secrets update` after the first deploy (§5). Never overwrite an existing Worker secret. Keep the value in a password manager — Worker secrets cannot be read back.

### 3. Ensure (create)

```bash
npm run cf:ensure -- staging            # or production
# commit cloudflare.ids.ts when the env block is written
npm run cf:ensure -- staging --check    # should exit 0
```

Create mode: look up by name → create missing with `eu` → hard-error if present but not EU → write that env’s IDs → apply tags → print what is still manual (GitHub vars, wizard URL). A second create run reports already present and exits 0.

Resource Tagging checks R2 with HeadBucket in the default jurisdiction, so an EU bucket can return Resource not found even though `cf:ensure` already found it. D1 and KV tags still fail closed. If R2 tagging misses that way, ensure writes IDs, prints that R2 tags were skipped, and exits 0.

Resource names and tags: `cloudflare.names.ts`. Do not invent IDs by hand.

### 4. First deploy

```bash
npm run deploy:staging      # ensure --check → build → cf deploy --prebuilt --mode staging
# production (manual until go-live):
npm run deploy:production
```

**Workers Cache:** production builds enable `cacheCloudflare()` in `astro.config.mjs`. Public pages opt in via `Astro.cache.set`; TTL in `base.astro`. `src/worker.ts` exports `EmDashWorker` so scheduled publishes purge by tag. Editor toolbar is `toolbar: "client"` so the edit pill still appears on cached HTML.

### 5. Put the encryption key on the Worker

```bash
npx cf workers secrets update EMDASH_ENCRYPTION_KEY --mode staging --type secret_text
# paste the same value as in .env / password manager (do not put the secret on the command line)
```

### 6. Finish EmDash setup (you first)

1. Open `https://<worker>.<subdomain>.workers.dev/_emdash/admin`
2. Complete the wizard. **You** must finish it first (first completer = admin).
3. For client content entry, choose **Sito vuoto** (empty site — schema from seed, no demo content).
4. Register a passkey on that hostname.
5. Settings → **Backups** → enable daily automatic backups (optional but recommended).

Schema comes from the seed bundled at build time (`seed/seed.json`). Locally, `npm run seed` upserts into **`./data.db`** (Node/SQLite) — stop `dev` first. It does **not** push to remote D1.

---

## Part B — GitHub Actions deploy (staging CI)

Workflow: [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)

On `push` to `main` and `workflow_dispatch`:

`npm ci` → **`cf:ensure -- staging --check`** → `build:staging` → `emdash migrate` → `schema:check` → `schema:apply --phase pre` → `cf deploy --prebuilt --mode staging` → (Time Travel bookmark if destructive) → `schema:apply --phase post` → `schema:verify` → `emdash migrate --check`

Collections/fields are deployed by the schema loop, see [Schema changes](#schema-changes). Pull requests run [`schema.yml`](.github/workflows/schema.yml) (check, tests, rehearsal, staging dry-run plan, typecheck).

### 1. Cloudflare API token

1. [API Tokens](https://dash.cloudflare.com/profile/api-tokens) → **Create Token**.
2. Start from **Edit Cloudflare Workers**, or a custom token.

**Permissions that work for this repo:**

- Account → **Workers Scripts**: Edit  
- Account → **D1**: Edit  ← required for `emdash migrate` (easy to miss on the Workers template)  
- Account → **Workers R2 Storage**: Edit  
- Account → **Workers KV Storage**: Edit  
- Account → **Account Settings**: Read  
- Account → **Tag Write**: Edit  ← required for `cf:ensure` create (tags D1/KV; EU R2 tags are best-effort)  

**Account resources:** Include → the spaghettiabc account.  
**Zone resources:** If the UI asks, **Include → All zones** (staging uses `workers.dev`).

Copy the token **once**. Do not commit it or paste it into chat logs.

### 2. GitHub secret

```bash
gh secret set CLOUDFLARE_API_TOKEN --repo <owner>/<repo>
# paste token when prompted
```

### 3. GitHub variables

| Variable | Where it comes from |
|----------|---------------------|
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare dashboard / ensure auth |
| `D1_DATABASE_ID` | `cloudflare.ids.ts` staging `d1` (same UUID ensure wrote) |
| `EMDASH_TARGET_FINGERPRINT` | Short hash from migrate status (see below) — **not** the whole JSON |
| `STAGING_URL` | Public origin of the staging Worker, no trailing slash |

```bash
gh variable set CLOUDFLARE_ACCOUNT_ID --body '<account-id>' --repo <owner>/<repo>
gh variable set D1_DATABASE_ID --body '<d1-uuid>' --repo <owner>/<repo>
```

### 4. Migration fingerprint

```bash
export CLOUDFLARE_API_TOKEN='…same token as the GitHub secret…'
npm run build:staging
npm run migrate:status -- --json \
  --account-id "$CLOUDFLARE_ACCOUNT_ID" \
  --d1 "$D1_DATABASE_ID"
```

From the JSON, copy the **target fingerprint** field (a single hex/hash string).

```bash
gh variable set EMDASH_TARGET_FINGERPRINT --body '<fingerprint>' --repo <owner>/<repo>
```

Update this variable only after you intentionally change migration target (account/DB) and have re-checked `--status` locally.

### 5. Run CI once

```bash
gh workflow run Deploy --repo <owner>/<repo>
gh run watch --repo <owner>/<repo>
```

After that, every push to `main` deploys staging the same way. Production stays manual until go-live (ADR-0016).

---

## Part C — Day-to-day

| Task | Command / place |
|------|------------------|
| Local dev | `npm run dev` (Node + SQLite `./data.db` + `uploads/`; need `.env`) |
| Workers smoke | `npm run check:workerd` (staging-mode `astro build` + `astro preview` under `workerd`; empty local D1 is fine) |
| Bootstrap / re-check | `npm run cf:ensure -- <env>` / `… --check` |
| Manual staging deploy | `npm run deploy:staging` |
| Manual production deploy | `npm run deploy:production` (until go-live automation) |
| CI staging deploy | push to `main` or workflow_dispatch |
| Admin (staging) | `$STAGING_URL/_emdash/admin` |
| Pull content to local | `emdash site export` from staging → `site import` into an **empty** local content area |
| Wipe staging D1 | [`docs/ops/wipe-staging.md`](docs/ops/wipe-staging.md) (same DB id; then Sito vuoto) |
| Stuck migrate lock | [`docs/ops/stuck-migration-lock.md`](docs/ops/stuck-migration-lock.md) (`--take-over-lock`) |

### Content pull (staging → local)

```bash
npx emdash login --url "$STAGING_URL"
npx emdash site export --url "$STAGING_URL" --output staging.emdash
# Local must be empty of content (fresh setup), then:
npx emdash site import staging.emdash --url http://localhost:4321 --analyze
npx emdash site import staging.emdash --url http://localhost:4321 --plan sha256:<digest> --confirm
```

Treat `.emdash` packages like DB backups (they include emails). Users/passkeys are not in the package.

---

## Schema changes

`seed/seed.json` collections + fields **and** `blockTypes` are the single source of truth. Migrations in `schema/migrations/` are generated from it, immutable once committed, and replayed on staging by CI (block-type ops run in **pre**, before any `blocks` field / `allowedTypes`). Taxonomies, menus, settings and content are out of scope (seed content is local fixtures only).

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
| 1 | check failed / seed differs from migrations | `npm run schema:generate`; never edit a committed migration |
| 2 | usage error | fix arguments |
| 3 | generator STOP (JSON `{stop, details, hint}` on stdout) | table above |
| 4 | live DRIFT (staging schema matches no migration state; also the first deploy while staging is still pre-i18n, see [First deploy](#first-deploy-baseline)) | `schema:drift --url "$STAGING_URL"`, revert the admin edit or `schema:pull` against it, commit a migration for it; do not re-run deploy blindly |
| 5 | blocked (pending drafts, or destructive not allowed) | resolve drafts, then re-run the deploy |
| 6 | remote / API error | check `STAGING_URL`, `EMDASH_TOKEN`, then retry (apply is idempotent) |

### One-time human setup

1. As an admin user on staging, create a personal access token in the admin (prefix `ec_pat_`) with scopes `schema:read schema:write content:read content:write` (or `admin`). Store it: `gh secret set EMDASH_TOKEN --repo <owner>/<repo>`.
2. `gh variable set STAGING_URL --body 'https://spaghettiabc-staging.<subdomain>.workers.dev' --repo <owner>/<repo>`.
3. Locally, once per clone: `npm install` runs `prepare`, which sets `core.hooksPath=.githooks` (pre-commit `schema:check` only).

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
| ensure `--check` failed / missing or non-EU resource | `npm run cf:ensure -- <env>`; commit IDs; re-run check |
| Please enable R2 / bucket not found | Enable R2 in the account; re-run ensure create |
| Zone resource required on API token | Include → **All zones** |
| `CLOUDFLARE_API_TOKEN is required for D1 migrations` | Export token in shell; interactive login alone is not enough |
| CI migrate fingerprint mismatch | Re-run `--status`, update `EMDASH_TARGET_FINGERPRINT` |
| Migration lock has been held since… | No other migrate running → [`docs/ops/stuck-migration-lock.md`](docs/ops/stuck-migration-lock.md) |
| Site package import: target not empty / cannot receive import | Wipe or empty content; if only seed relations remain, see [`docs/ops/wipe-staging.md`](docs/ops/wipe-staging.md#site-import-after-wipe) |
| Install scripts warning (esbuild/workerd/fsevents) | Repo `package.json` → `allowScripts` (shared); re-approve pins after upgrades |
| Accidental production build without IDs | Expected fail-closed; run `npm run cf:ensure -- production` when authorized, commit IDs |

---

## Checklist

- [ ] spaghettiabc Cloudflare account open; R2 enabled  
- [ ] `CLOUDFLARE_ACCOUNT_ID` + API token in the shell  
- [ ] `.env` with `EMDASH_ENCRYPTION_KEY` (password manager too)  
- [ ] `npm run cf:ensure -- staging` (and production when authorized); IDs committed  
- [ ] `npm run cf:ensure -- staging --check` green  
- [ ] `npm run deploy:staging` succeeds; encryption key on the Worker  
- [ ] Admin setup completed (empty site for client UAT)  
- [ ] GitHub secret `CLOUDFLARE_API_TOKEN` (includes **D1 Edit**)  
- [ ] GitHub vars `CLOUDFLARE_ACCOUNT_ID`, `D1_DATABASE_ID`, `EMDASH_TARGET_FINGERPRINT`, `STAGING_URL`  
- [ ] GitHub secret `EMDASH_TOKEN` (EmDash admin API token, schema loop)  
- [ ] Manual **Deploy** workflow green  
