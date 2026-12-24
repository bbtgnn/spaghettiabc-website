# Stuck EmDash migration lock

EmDash holds a row in `_emdash_migrations_lock` while `emdash migrate` or a Worker in `auto` mode applies **core** migrations. If that run is cancelled mid-flight (CI cancel, killed process, wipe + first-hit race), the lock stays held. Later `emdash migrate` (Deploy workflow) fails with a message like:

```text
The migration lock has been held since … (lock <id>). …
release the lock: https://docs.emdashcms.com/deployment/core-migrations/#release-a-stuck-migration-lock
```

Upstream detail: [Release a stuck migration lock](https://docs.emdashcms.com/deployment/core-migrations/#release-a-stuck-migration-lock).

## Before taking over

1. Confirm **no** Deploy job, local `emdash migrate`, or other migrate against this D1 is still running.
2. Need a build that wrote `.emdash/migrations.json` (`npm run build:staging` if missing).
3. Need `CLOUDFLARE_API_TOKEN` in `.env` ([how to create it](new-environment.md#cloudflare-api-token)). The account and database come from `cloudflare.config.ts`.

## Commands (repo root)

For production, use `migrate:production` after `npm run build:production`.

```bash
# Inspect lock id + target
npm run migrate:staging -- --status

# If applied migrations are still changing, wait — a Worker may still be migrating.
# Otherwise take over the lock id from status (never free the lock in between on auto mode).
# It asks you to confirm the target first:
npm run migrate:staging -- --take-over-lock <lock-id-from-status>
```

`--take-over-lock` applies pending migrations under that lock. To free without applying, use `--release-lock <id>` — in `auto` mode a request can grab the free lock first, so prefer take-over.

Without a terminal there is no prompt: add `--expected-target-fingerprint` with the GitHub variable `EMDASH_TARGET_FINGERPRINT`.

## After a wipe

Wiping D1 ([wipe-staging.md](wipe-staging.md)) then hitting the Worker often starts core migrations under `auto`. If Deploy’s migrate step races that run, you get this lock. Take over once, let migrate finish, then re-run Deploy.
