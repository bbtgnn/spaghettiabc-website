# Plan: First-class `blockTypes` in the schema loop

**Date:** 2026-12-01  
**Branch:** `research/emdash-blocks-system`  
**Status:** implementation plan (no code in this doc’s scope)  
**Audience:** two parallel implementers + coordinator

## Goal

Extend `scripts/schema/*` so `seed/seed.json` **`blockTypes`** are canonicalized, hashed, diffed, emitted as migration ops, applied in **pre** (before any `blocks` field / `allowedTypes`), and covered by `schema:check` / `schema:verify` (and `schema:pull` if feasible). Today the loop is collections+fields only; ADR-0010 already records that gap.

After the loop can emit block-type ops, **amend** uncommitted `schema/migrations/0004_editorial-page-blocks.json` so staging apply creates the five `editorial_*` types before `pages.content` / `libri.composed_body`.

## Context (verified)

| Fact | Source |
| --- | --- |
| Seed already defines five `editorial_*` blockTypes | `seed/seed.json` `blockTypes[]` |
| Migration `0004` adds `pages` + `libri.composed_body` with `allowedTypes`, **no** block-type ops | `schema/migrations/0004_editorial-page-blocks.json` |
| `0004` is **untracked** (not on `main`, not immutable yet) | `git status` |
| Loop ignores `blockTypes` today | `canonicalFromSeed` / `loadSeedSchema` / `OP_NAMES` / `live-ops` / `verify` |
| EmDash REST | `GET/POST /_emdash/api/schema/block-types`, `GET/PUT .../block-types/{slug}`, `POST .../versions/{version}/activate` (`emdash@1.6.0` OpenAPI + client) |
| No hard-delete for block types / retained versions | EmDash docs + ADR-0010 / research note |
| Create body is **v1 fields only** (`CreateBlockTypeInput`); update needs `expectedFingerprint`; activate needs active-version `expectedFingerprint` | `node_modules/emdash` types + registry |
| Seed wipe/reseed already applies `blockTypes` before collections | EmDash seed apply; local `npm run dev` |

## Decision: amend `0004`, do not add a preceding migration

**Amend** `schema/migrations/0004_editorial-page-blocks.json` (and keep its backfill module) to **prepend** five `createBlockType` ops, then leave the existing collection/field ops unchanged.

**Do not** introduce `0003b` / `0005` solely for types.

Rationale: `0004` is not committed; immutability does not apply yet. A separate preceding migration would force a renumber or an awkward mid-chain insert after committed `0003`. Once `0004` is committed/applied on staging, later block-type changes are **new** migrations only.

## Op names (exact strings — do not freestyle)

Follow existing camelCase REST-aligned names in `OP_NAMES` (`createCollection`, `updateField`, …).

| Op | Phase | Destructive? | Migration JSON shape | Live REST |
| --- | --- | --- | --- | --- |
| `createBlockType` | **pre** | no | `{ "op": "createBlockType", "blockType": { "slug", "label", "description"?, "icon"?, "category"?, "fields": [...] } }` | `POST /_emdash/api/schema/block-types` — body = create payload (no `versions` / `currentVersion`; server creates **version 1** active) |
| `updateBlockType` | **pre** | no | `{ "op": "updateBlockType", "slug": "<blockTypeSlug>", "set": { ... }, "breaking"?: true }` | `PUT /_emdash/api/schema/block-types/{slug}` — applier injects live `expectedFingerprint` of the **active** version; never store fingerprints in migration JSON |
| `activateBlockTypeVersion` | **pre** | no | `{ "op": "activateBlockTypeVersion", "slug": "<blockTypeSlug>", "version": <n> }` | `POST /_emdash/api/schema/block-types/{slug}/versions/{version}/activate` with `{ expectedFingerprint }` of the **currently active** version (fetched at apply time) |

**Not emitted:** `deleteBlockType` / any remove op (API has no delete). Seed dropping a block type → generator **STOP** (see below).

### `updateBlockType.set` keys

Allowed `set` keys (mirror `UpdateBlockTypeInput`, minus fingerprint):

- Metadata: `label`, `description` (`null` clears), `icon` (`null` clears), `category` (`null` clears)
- Fields: `fields` — array of block field definitions (same shape as seed version `fields`)

Rules for differ → ops:

| Seed change vs live/replay | Ops |
| --- | --- |
| New slug | `createBlockType` with **version 1** `fields` only |
| Metadata only | `updateBlockType` with metadata in `set` |
| Compatible field change on active version | `updateBlockType` with `set.fields` (no `breaking`) |
| Breaking field change | `updateBlockType` with `set.fields` + `"breaking": true` (creates **inactive** next version) |
| Seed `currentVersion` advances to a newly retained version | after the breaking update: `activateBlockTypeVersion` with that version |
| Seed removes a block type slug | STOP `BLOCK_TYPE_REMOVAL_UNSUPPORTED` |
| Seed removes / renumbers a retained version incompatibly | STOP `BLOCK_TYPE_VERSION_CONFLICT` (align with EmDash codes) |

For the **0004** amend: only five `createBlockType` ops (all seed types are `currentVersion: 1` with a single version).

### Pre vs post ordering (hard rules)

1. **All block-type ops are pre.** Never post. `phaseOf` returns `"pre"` for the three op names above. `isDestructive` stays false for them.
2. Within a migration’s **pre** ops, order is:
   1. All `createBlockType` / `updateBlockType` / `activateBlockTypeVersion` (creates first, then updates, then activates; stable by slug)
   2. Then existing collection/field pre ops (`createCollection`, `addField`, `updateField`, …)
3. Model refusal: creating/updating a `type: "blocks"` field whose `validation.allowedTypes` names a slug not present in canonical `blockTypes` → `BLOCK_TYPE_NOT_FOUND` (or equivalent model code), analogous to `REFERENCE_TARGET_NOT_FOUND`.
4. Differ must emit block-type creates **before** any `createCollection` / `addField` that references those slugs (so replay and live apply both succeed).

`splitOps` / `plan.mjs` need no phase special-case beyond `phaseOf` treating the new ops as pre.

## Canonical form

Extend canonical schema:

```js
{
  v: CANONICAL_VERSION, // keep at 1 unless a bump is required for fixture clarity; additive `blockTypes: []` on empty is enough
  collections: [ /* existing */ ],
  blockTypes: [ /* NEW */ ],
}
```

`emptyCanonical()` → `{ v, collections: [], blockTypes: [] }`.

### What matters for diff / hash (strip volatiles)

Per block type (seed-shaped after normalize):

| Keep | Drop (live-only / derived) |
| --- | --- |
| `slug`, `label` | `id`, `createdAt`, `updatedAt`, `source` |
| `description?`, `icon?`, `category?` | |
| `currentVersion` (number) | |
| `versions[]`: `{ version, fields }` | per version: `id`, `blockTypeId`, `fingerprint`, `active`, `unsupportedTypes`, timestamps |

Nested **block fields** (inside each version): keep `slug`, `label`, `type`, `required?`, `defaultValue?`, `validation?`, `options?`. Defaults: `required: false` if omitted. Drop keys the block field contract does not allow. Sort `blockTypes` by `slug`; sort `versions` by `version`; preserve field array order (editor/picker-independent inside the type; order is part of the contract fingerprint EmDash uses).

`hashSchema` must include `blockTypes` so check/verify/drift locate positions correctly once types exist.

`canonicalFromSeed(seed)` reads `seed.blockTypes ?? []`.  
`canonicalFromLive({ collections, blockTypes })` normalizes live GET payloads by stripping volatiles above.

## EmDash REST mapping (apply layer)

Prefer raw `server.request` (same as collections) or `EmDashClient` methods — both hit the same paths. Fingerprints **must** be resolved live:

1. **`createBlockType`** → `POST /schema/block-types` with projected body (`slug`, `label`, optional metadata, `fields`). Optional: set `source: "seed"` only if the public create body allows it; if Zod create body rejects `source`, omit it (create schema in 1.6.0 is slug/label/description/icon/category/fields).
2. **`updateBlockType`** → `GET /schema/block-types/{slug}` → take `versions.find(v => v.version === currentVersion).fingerprint` → `PUT` with `{ expectedFingerprint, ...set, breaking? }`.
3. **`activateBlockTypeVersion`** → `GET` → active fingerprint → `POST .../versions/{version}/activate` with `{ expectedFingerprint }`.

Project helpers live in `project.mjs` (e.g. `blockTypeCreateBody`, `blockTypeUpdateBody`).

Offline `applyOps` **does not** model fingerprints; it mutates canonical `blockTypes` only (create adds `{ currentVersion: 1, versions: [{ version: 1, fields }] }`; update merges metadata / amends active fields or appends next inactive version when `breaking: true`; activate sets `currentVersion`).

## File ownership — two parallel implementers

### Implementer 1 — Model / canonical / diff / generate (+ amend 0004)

**Owns (edit freely):**

| Path | Work |
| --- | --- |
| `scripts/schema/lib/model.mjs` | Add ops to `OP_NAMES`; `phaseOf`; `describeOp`; `emptyCanonical`; `normalizeBlockType` / `minimizeBlockType`; `SEED_BLOCK_TYPE_KEYS` / nested field keys; `applyOps` cases; history for block type slugs if needed; STOP-oriented refusal codes for removal / version conflict; validate `allowedTypes` against known blockTypes when applying field ops |
| `scripts/schema/lib/canonical.mjs` | Canonicalize `blockTypes` from seed + live; ensure `diffPaths` keys arrays by `slug` (already slug-aware) |
| `scripts/schema/lib/seed.mjs` | `loadSeedSchema` includes blockTypes in canonical/hash; lint unknown keys on blockTypes |
| `scripts/schema/lib/differ.mjs` | Diff `blockTypes`; emit the three ops; **prepend** block-type pre ops before collection creates/fields; STOP on removal |
| `scripts/schema/lib/migrations.mjs` | Only if validation needs block-type-aware messages (usually inherits `OP_NAMES`) |
| `scripts/schema/generate.mjs` | `deriveName` labels for block-type ops (`create-editorial-prose`, etc.) |
| `scripts/schema/lib/index.mjs` | Barrel exports + header seam comments |
| `schema/migrations/0004_editorial-page-blocks.json` | **Amend:** prepend five `createBlockType` ops for the seed’s `editorial_*` types; refresh `description` to mention them; keep existing ops + backfills |
| `scripts/schema/test/model.test.mjs` | Phases, create/update/activate semantics, allowedTypes refusal |
| `scripts/schema/test/differ.test.mjs` | Diff emits creates before fields; STOP on removal |
| `scripts/schema/test/canonical.test.mjs` | Hash includes blockTypes; strip volatiles |
| `scripts/schema/test/fixtures/*` | Minimal blockTypes where tests need them |

**Does not own:** `live-ops.mjs`, `project.mjs` HTTP bodies, `server.mjs` live read, `verify`/`pull`/`apply` CLIs, stub HTTP server — coordinate on the **op JSON shapes** above as the contract.

**Done when:**

1. Offline replay of migrations (including amended 0004) hashes equal to `canonicalFromSeed(seed)` including blockTypes.
2. `npm run schema:check` passes on the amended tree (offline).
3. Unit tests above green via `npm run schema:test` (model/differ/canonical portions; execute tests may wait on Implementer 2).
4. Regenerating from a tree without 0004’s block ops would emit the same create ops (spot-check with generate against a temp chain if useful).

### Implementer 2 — Apply / live-ops / verify / check / pull (+ DEPLOY.md)

**Owns (edit freely):**

| Path | Work |
| --- | --- |
| `scripts/schema/lib/project.mjs` | `blockTypeCreateBody` / `blockTypeUpdateBody` |
| `scripts/schema/lib/live-ops.mjs` | Switch cases for the three ops + fingerprint fetch |
| `scripts/schema/lib/server.mjs` | `readLive` / `readLiveSchema` also load `client.blockTypes()` (or list+get); return `{ collections, blockTypes, canonical, hash }` |
| `scripts/schema/verify.mjs` | Compare full canonical (collections + blockTypes) |
| `scripts/schema/drift.mjs` | Inherit via `readLiveSchema` + positions (fix call sites if arity changes) |
| `scripts/schema/apply.mjs` / `execute.mjs` | Only if server shape changes break callers |
| `scripts/schema/pull.mjs` | **Feasible:** merge live blockTypes into `seed.blockTypes` with same preserve-unchanged-keys approach as collections; strip unseedable volatiles; document in file header |
| `scripts/schema/check.mjs` | Likely no logic change if `loadSchemaState` already hashes full canonical; update header comment (“collections/fields/blockTypes”) |
| `scripts/schema/lib/rehearse.mjs` | Parity must include blockTypes once apply creates them |
| `scripts/schema/test/stub-server.mjs` + `execute.test.mjs` (+ related) | Stub GET/POST/PUT block-types routes; assert apply order |
| `DEPLOY.md` | One-liner under Schema changes: source of truth is collections **and** `blockTypes`; block-type ops run in **pre** before blocks fields |

**Does not own:** differ algorithms, amending 0004 JSON contents (consume Implementer 1’s op shapes).

**Done when:**

1. `applyOpLive` can create the five types, then apply existing 0004 collection ops without EmDash rejecting unknown `allowedTypes`.
2. `schema:verify --url <rehearsal>` and `schema:rehearse` pass with blockTypes in the hash.
3. `schema:pull` round-trips blockTypes on a local server (or explicitly documents a deferred gap if blocked — prefer implementing; client already exposes `blockTypes()`).
4. DEPLOY.md one-liner landed.

### Shared contract / merge order

1. Agree on the three op names + JSON shapes in this plan (frozen).
2. Implementer 1 lands model+differ+amended 0004 first **or** behind a short-lived branch; Implementer 2 can stub against the shapes in parallel.
3. Integration gate: `npm run schema:check && npm run schema:test && npm run schema:rehearse`.

## Test commands

```bash
# Offline
npm run schema:check
npm run schema:generate   # expect “nothing to generate” after 0004 amend is in sync
npm run schema:test

# Live (local / CI)
npm run schema:rehearse
# or manually:
# npm run schema:apply -- --url http://127.0.0.1:$PORT --phase pre
# npm run schema:verify -- --url http://127.0.0.1:$PORT
# npm run schema:drift -- --url http://127.0.0.1:$PORT
# npm run schema:pull -- --url http://127.0.0.1:$PORT --dry-run
```

CI already runs check, tests, rehearse via `schema.yml` / pre-push — no new npm script required unless you add a focused unit file.

## Risks

1. **Immutable migrations** — If `0004` is committed or applied on staging before the amend, you cannot rewrite it; you’d need a new migration (awkward if fields already landed without types). Mitigate: land loop + amended 0004 in the **same** PR before any staging apply of 0004.
2. **Staging / live DRIFT** — Manual admin creation of block types, or applying old 0004 without types, yields hashes outside the chain. `schema:drift` must see blockTypes; recovery is wipe/reseed or a follow-up migration, never edit committed migrations.
3. **API / fingerprint gaps** — Updates and activates need live `expectedFingerprint`; concurrent admin edits → `CONFLICT`. Create cannot seed multi-version in one call (must expand to create + breaking updates + activate). No delete → removal is a hard STOP. Pull must not write fingerprints/`source`/ids into seed.

## Do not freestyle — follow these op names and file list

Implementers **must**:

- Use exact op strings: `createBlockType`, `updateBlockType`, `activateBlockTypeVersion`.
- Keep fingerprints **out** of migration JSON; resolve at apply time.
- Put **all** block-type ops in **pre**, **before** any `blocks` field / `allowedTypes` ops.
- Amend **`0004_editorial-page-blocks.json`** (prepend creates); do **not** invent `0005_block-types-only` while 0004 is still uncommitted.
- Stay in the file ownership tables above; treat the other implementer’s files as read-only except agreed contract tweaks.
- Not invent `deleteBlockType`, `reorderBlockTypes`, or seed-only mega-ops that wrap `applySeedBlockType` unless Giovanni explicitly reopens the ADR/plan (loop ops stay REST-shaped like collections).

## Done criteria (coordinator checklist)

- [ ] Canonical hash includes `blockTypes`; empty chain has `blockTypes: []`
- [ ] Differ emits creates before blocks fields; STOP on type removal
- [ ] `0004` starts with five `createBlockType` ops matching seed
- [ ] `live-ops` + `server.readLiveSchema` create/read types; verify/rehearse green
- [ ] `schema:check` / `schema:verify` assert types
- [ ] `schema:pull` updates `blockTypes` (or documented deferral with Giovanni OK)
- [ ] `DEPLOY.md` one-liner updated
- [ ] ADR-0010 consequence sentence becomes outdated — fix ADR/docs in the same product PR if the loop lands with pages (thin docs rule)

## References

- `AGENTS.md` (schema loop invariants)
- `DEPLOY.md` § Schema changes
- `docs/adr/0010-pages-blocks-composer.md`
- `docs/research/emdash-blocks-system.md`
- EmDash docs: [REST schema block-types](https://docs.emdashcms.com/reference/rest-api/), [Seed block types](https://docs.emdashcms.com/themes/seed-files/#block-types), [Build pages with blocks](https://docs.emdashcms.com/guides/blocks/)
- Installed `emdash@1.6.0`: `CreateBlockTypeInput`, `UpdateBlockTypeInput`, `EmDashClient.blockTypes|createBlockType|updateBlockType|activateBlockTypeVersion`
