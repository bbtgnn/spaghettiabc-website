# Schema changes

`seed/seed.json` collections + fields **and** `blockTypes` are the single source of truth. Migrations in `schema/migrations/` are generated from it and replayed on each environment by CI. Taxonomies, menus, settings and content are out of scope: [`content:push`](deploy/content-and-backups.md#push-content-from-the-repo) sends the real content, and the demo data stays local.

## The loop

1. Edit `seed/seed.json`, **or** change fields in the local admin and run `npm run schema:pull` (this checkout's server running; writes the live local schema back into the seed). `schema:pull` defaults to this worktree's dev port (`PORT` in `.env.local`, else 4321) and exits 2 if that port is served by another checkout; pass `--url` to point elsewhere.
2. `npm run schema:generate [name]` writes `schema/migrations/NNNN_<name>.json`. Exit 3 prints a STOP (table below).
3. `npm run schema:check` (also the pre-commit hook, which `npm install` sets up), then commit seed + migration together.
4. Open a PR: `schema.yml` runs check, tests, `schema:rehearse` (base seed with content, then all migrations on a throwaway server), `schema:apply --dry-run` against staging (with a [read-only token](deploy/new-environment.md#5-github-settings)), and typecheck. You can also run `npm run schema:rehearse` by hand (not on Windows).
5. Merge to `main`: deploy applies **pre** ops and backfills, deploys the Worker, applies **post** ops, then `schema:verify` asserts live == seed.

Never change collections/fields in the staging admin: `schema:drift --url <staging>` reports it and the next deploy stops with DRIFT.

## Phases and policies

- **pre**: everything except removals (add/update fields and collections, reorder), then backfills. Block types come before the fields that use them. **post**: `removeField` / `deleteCollection`, after the code deploy so old code never reads a missing column.
- **Destructive** (removals) needs `--allow-destructive`; the migration is then marked `"destructive": true`. Before the post phase CI records a D1 Time Travel bookmark and prints the restore command in the job summary (`npx cf d1 time-travel restore <d1-id> --bookmark=<id> --mode <environment>`; it rolls back all D1 writes since, editor edits included).
- **Drafts are stage-only**: a backfill writes into a pending editor draft, never publishes it. Destructive post ops on a collection are blocked (exit 5) while any entry there has a pending draft without the backfilled value; publish or discard those drafts, then re-run the deploy.
- **i18n**: backfills of non-translatable fields write the default locale only. `translatable` true to false, `required`, `unique` and field `type` (outside string/text/slug) can never change in place.
- A removed field or collection slug is never reused.

## STOP codes

Printed by `schema:generate` with exit 3.

| STOP | Do |
|------|----|
| `AMBIGUOUS_FIELD_RENAME` / `AMBIGUOUS_COLLECTION_RENAME` | Real rename: `--rename coll.old=new --allow-destructive` (fields; collections need a manual content migration). Not a rename: `--resolve drop-add:coll.old,coll.new --allow-destructive` |
| `FIELD_TYPE_CHANGE_UNSUPPORTED`, `FIELD_FLAG_CHANGE_REFUSED`, `REFERENCE_CHANGE_UNSUPPORTED` | Expand pattern: new field with the final type/flags (`required: true` is allowed at creation), `--rename coll.old=new --allow-destructive`; a type change emits a `.backfill.mjs` stub, replace its `TODO` throw with `transform(value, entry)` |
| `PROPERTY_NOT_CLEARABLE` | Keep the property, or set an explicit new value |
| `SLUG_REUSE` | Pick a new slug |
| `DESTRUCTIVE_NOT_ALLOWED` | Re-run with `--allow-destructive` once data loss is intended |

## Exit codes

Shared by all `schema:*` scripts.

| Code | Meaning | Do |
|------|---------|----|
| 0 | ok | none |
| 1 | check failed / seed differs from migrations | `npm run schema:generate`; never edit a migration that is already on `main` |
| 2 | usage error | fix arguments |
| 3 | generator STOP (JSON `{stop, details, hint}` on stdout) | table above |
| 4 | live DRIFT (the live schema matches no migration state) | `schema:drift --url "$STAGING_URL"`, revert the admin edit or `schema:pull` against it, commit a migration for it; do not re-run deploy blindly |
| 5 | blocked (pending drafts, or destructive not allowed) | resolve drafts, then re-run the deploy |
| 6 | remote / API error | check `STAGING_URL`, `EMDASH_TOKEN`, then retry (apply is idempotent) |
