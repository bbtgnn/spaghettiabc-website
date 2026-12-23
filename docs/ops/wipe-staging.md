# Wipe staging D1

Destructive reset of the staging content database while **keeping the same D1 UUID** (so `EMDASH_TARGET_FINGERPRINT`, `cloudflare.ids.ts`, and CI migrate stay valid). Does **not** empty the R2 media bucket; orphan blobs are harmless until the next import or upload.

Prefer this over deleting / recreating the D1 database (jurisdiction is create-time only — ADR-0018). After a wipe: hit the Worker so EmDash core migrations recreate tables, finish admin setup with **Sito vuoto**, then restore content via `emdash site import` if needed ([DEPLOY.md](../../DEPLOY.md#content-pull-staging--local) — reverse direction: local → staging).

Export first if anything on staging must survive: `npx emdash site export --url "$STAGING_URL" --output staging-backup.emdash`.

`cf d1` commands take the D1 **UUID** (GitHub var `D1_DATABASE_ID` / staging `d1` in `cloudflare.ids.ts`), not the binding name `DB` or the database display name. Always pass `--mode staging`. Set `STAGING_URL` to the staging Worker origin (no trailing slash).

## Commands (repo root)

```bash
# 1) Dump remote schema objects
npx cf d1 query "$D1_DATABASE_ID" --mode staging --sql \
  "SELECT type, name FROM sqlite_master WHERE name NOT GLOB 'sqlite_%' ORDER BY CASE type WHEN 'trigger' THEN 1 WHEN 'index' THEN 2 WHEN 'view' THEN 3 WHEN 'table' THEN 4 ELSE 5 END, name" \
  > /tmp/staging-objects.json

# 2) Build wipe SQL (keep _cf_KV only)
node <<'NODE'
const fs = require("fs");
const raw = fs.readFileSync("/tmp/staging-objects.json", "utf8");
const data = JSON.parse(raw.slice(raw.indexOf("[")));
const rows = data[0].results;
const byType = {};
for (const r of rows) (byType[r.type] ||= []).push(r);
const keep = new Set(["_cf_KV"]);
const stmts = ["PRAGMA foreign_keys=OFF;"];
for (const r of byType.trigger || []) stmts.push(`DROP TRIGGER IF EXISTS "${r.name}";`);
for (const r of byType.index || []) {
  if (r.name.startsWith("sqlite_autoindex_")) continue;
  stmts.push(`DROP INDEX IF EXISTS "${r.name}";`);
}
for (const r of byType.view || []) stmts.push(`DROP VIEW IF EXISTS "${r.name}";`);
for (const r of byType.table || []) {
  if (keep.has(r.name)) continue;
  stmts.push(`DROP TABLE IF EXISTS "${r.name}";`);
}
stmts.push("PRAGMA foreign_keys=ON;");
fs.writeFileSync("/tmp/wipe-staging.sql", stmts.join("\n") + "\n");
console.log("wrote", stmts.length, "statements");
NODE

# 3) Wipe (SQL file as a single --sql batch)
npx cf d1 query "$D1_DATABASE_ID" --mode staging --sql "$(cat /tmp/wipe-staging.sql)"

# 4) Bootstrap core tables (first request applies EmDash core migrations)
curl -sI "$STAGING_URL/" | head -5

# 5) Admin setup → Sito vuoto (first completer = admin)
open "$STAGING_URL/_emdash/admin"
```

If CI Deploy then fails on migrate with a held lock, see [stuck-migration-lock.md](stuck-migration-lock.md).

## Site import after wipe

`emdash site import` requires an **empty content area**. Setup scaffold (collections, menus, widgets from the seed) is fine and is removed by the import plan. EmDash still treats **relation definitions** as non-empty content. Our seed creates `homepage_featured_tours` and `homepage_featured_books`, so Transfer may say the site cannot receive an import until those rows are gone:

```bash
npx cf d1 query "$D1_DATABASE_ID" --mode staging --sql "DELETE FROM _emdash_relations"
```

Then re-check **Settings → Transfer** (or re-run `--analyze`). The package recreates the relations on import.
