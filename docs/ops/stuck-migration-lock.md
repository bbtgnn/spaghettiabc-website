# Stuck EmDash migration lock (staging D1)

EmDash holds a row in `_emdash_migrations_lock` while `emdash migrate` or a Worker in `auto` mode applies **core** migrations. If that run is cancelled mid-flight (CI cancel, killed process, wipe + first-hit race), the lock stays held. Later `emdash migrate` (Deploy workflow) fails with a message like:

```text
The migration lock has been held since … (lock <id>). …
release the lock: https://docs.emdashcms.com/deployment/core-migrations/#release-a-stuck-migration-lock
```

Upstream detail: [Release a stuck migration lock](https://docs.emdashcms.com/deployment/core-migrations/#release-a-stuck-migration-lock).

## Before taking over

1. Confirm **no** Deploy job, local `emdash migrate`, or other migrate against this D1 is still running.
2. Need a build that wrote `.emdash/migrations.json` (`npm run build:staging` if missing).
3. Need `CLOUDFLARE_API_TOKEN` with **D1 Edit** (interactive Cloudflare login alone is not enough). Account id and D1 UUID match GitHub vars `CLOUDFLARE_ACCOUNT_ID` / `D1_DATABASE_ID` (same staging `d1` as `cloudflare/ids.ts`).

## Commands (repo root)

```bash
export CLOUDFLARE_API_TOKEN='…'   # same token as the GitHub secret
ACCOUNT_ID="${CLOUDFLARE_ACCOUNT_ID:-$(gh variable get CLOUDFLARE_ACCOUNT_ID)}"
D1_ID="${D1_DATABASE_ID:-$(gh variable get D1_DATABASE_ID)}"

# Inspect lock id + fingerprint
npx emdash migrate --status --json \
  --cloudflare-config cloudflare.config.ts \
  --cloudflare-mode staging \
  --account-id "$ACCOUNT_ID" \
  --d1 "$D1_ID"

# If applied migrations are still changing, wait — a Worker may still be migrating.
# Otherwise take over the lock id from status (never free the lock in between on auto mode):
npx emdash migrate \
  --cloudflare-config cloudflare.config.ts \
  --cloudflare-mode staging \
  --account-id "$ACCOUNT_ID" \
  --d1 "$D1_ID" \
  --take-over-lock <lock-id-from-status> \
  --expected-target-fingerprint "$EMDASH_TARGET_FINGERPRINT"
```

`--take-over-lock` applies pending migrations under that lock. To free without applying, use `--release-lock <id>` with the same fingerprint — on staging (`auto` mode) a request can grab the free lock first, so prefer take-over.

Interactive shells omit `--expected-target-fingerprint` and confirm the target prompt instead.

## After a wipe

Wiping D1 ([wipe-staging.md](wipe-staging.md)) then hitting the Worker often starts core migrations under `auto`. If Deploy’s migrate step races that run, you get this lock. Take over once, let migrate finish, then re-run Deploy.
