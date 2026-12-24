/**
 * Schema-loop core library — offline barrel (no EmDash HTTP, no `emdash/client`).
 *
 * Seams
 *   offline (this barrel): seed → migrations → positions/chain → check/generate/differ/model
 *     Safe for predev and unit tests. No live server. Does not pull HTTP/apply.
 *   file imports (not re-exported here):
 *     ./execute.mjs   executePlan                               (needs a server adapter)
 *     ./project.mjs   REST body builders                        (no HTTP)
 *     ./cli.mjs       parseArgs, run (+ re-exports LoopError)    — no emdash import
 *     ./errors.mjs    EXIT, LoopError, asLoopError               (also re-exported here)
 *     ./server.mjs    connect, normalizeUrl, ensureDevSetup     — EmDash HTTP transport
 *     ./rehearse.mjs  rehearse(root, opts), assertModelLiveParity — boots Astro
 *     ./plan.mjs      buildPlan                                 — pure; used by apply CLI
 *     ./live-ops.mjs  applyOpLive                               — REST apply of one op
 *     ./backfill.mjs  runBackfill, findBlockers                 — content HTTP
 *
 * Shapes
 *   seed collections  raw `seed.json` collections/fields.
 *   seed blockTypes   raw `seed.json` blockTypes (versioned shapes for `blocks` fields).
 *   canonical         { v, collections: [...], blockTypes: [{slug,label,currentVersion,versions:[{version,fields}],...}] }
 *                     defaults filled, volatile keys stripped, collections sorted by (sortOrder, slug),
 *                     blockTypes sorted by slug / versions by version.
 *   migration         { id, seq, name, file, description, destructive, ops, backfills, preOps, postOps }
 *   position          { k, n, hash, canonical, kind: base|pre|full|partial, label }
 *                     built by one replay (`buildPositions`); coarse chain is a view (base|pre|full only).
 *   chain             { states, history, final, errors }; state = { index, migration, phase: base|pre|full, hash, canonical }
 *                     compatibility view of positions (see buildChain / chainFromBuilt).
 *   stop              { code, details, hint }   (generator STOP, exit 3)
 *
 * Seed / live
 *   loadSeedSchema(root?) -> { path, seed, collections, blockTypes, canonical, hash, errors }
 *   lintSchemaOnly(seed) -> [{code,message}]                      content / menus / ... that belong in seed/content or seed/demo
 *   validateSeedData(seed) -> Promise<[{code,message}]>          EmDash `validateSeed`, lazy import
 *   canonicalFromSeed(seedOrCollections) -> canonical
 *   canonicalFromLive(liveOrCollections) -> canonical              `{collections, blockTypes}` or bare collections array
 *   hashSchema(canonical) -> sha256 hex ; stableStringify(v) ; diffPaths(a, b) -> [{path, a, b}]
 *
 * Migrations / positions
 *   loadMigrations(root?) -> { dir, migrations, errors }          static validation incl. backfill module checks
 *   buildPositions(migrations) -> { positions, history, final, errors }
 *   locate(positions, hash) / nearest(positions, canonical) / positionAt(positions, k, n)
 *   buildChain(migrations) / locateInChain(chain, hash)           coarse view (base|pre|full)
 *
 * Schema state (seed + migrations + positions; offline disk)
 *   loadSchemaState(root?, { strictSeed? }) -> { seed, migrations, positions, built, chain, seedInSync, errors }
 *   loadSchemaStateOrFail(root?, { strictSeed? })                 throws LoopError on errors / seed drift
 *
 * Model (single module: scripts/schema/lib/model.mjs; defaults table, refusal rules, op semantics)
 *   applyOps(canonical, ops, { history?, offset? }) -> canonical  throws ModelError { code, opIndex, op }
 *   phaseOf(op) -> "pre" | "post" ; splitOps(ops) -> { pre, post, ordered } ; isDestructive(op)
 *   normalizeCollection / normalizeField / minimizeCollection / minimizeField
 *   normalizeBlockType / normalizeBlockField / minimizeBlockType / minimizeBlockField / compareBlockFields
 *   COLLECTION_DEFAULTS, FIELD_DEFAULTS, BLOCK_FIELD_TYPES
 *   CLEARABLE_COLLECTION_KEYS / CLEARABLE_FIELD_KEYS / CLEARABLE_BLOCK_TYPE_KEYS
 *
 * Differ
 *   diffSchemas(oldCanonical, newCanonical, { renames, dropAdd, allowDestructive, history })
 *       -> { ops, pre, post, backfills, stops, notes }
 *       block-type ops (createBlockType / updateBlockType / activateBlockTypeVersion) are pre and precede
 *       collection/field ops; removal of a block type is STOP BLOCK_TYPE_REMOVAL_UNSUPPORTED.
 *
 * Repo checks
 *   checkImmutability(root?) -> { errors, base, skipped }         git merge-base based
 *   lintRefs(history, root?) -> [{ code, file, line, message }]   src/** references to removed fields/collections
 *   repoRoot() (env SCHEMA_REPO_ROOT overrides)
 *
 * Exit codes shared by every schema script: 0 ok, 1 check failed, 2 usage, 3 generator STOP, 4 live DRIFT,
 * 5 blocked, 6 remote/API error. Exported as EXIT (from errors.mjs).
 *
 * Not exported here (online / apply / EmDash-coupled — import from the file):
 *   execute.mjs, project.mjs, cli.mjs, server.mjs, rehearse.mjs, plan.mjs, live-ops.mjs, backfill.mjs
 */
export { EXIT, LoopError, asLoopError } from "./errors.mjs";

export { stableStringify, hashSchema, sha256, deepEqual } from "./hash.mjs";
export { canonicalFromSeed, canonicalFromLive, diffPaths } from "./canonical.mjs";
export { loadSeedSchema, lintSchemaOnly, lintSeedCollections, lintSeedBlockTypes, validateSeedData } from "./seed.mjs";
export { loadMigrations, validateMigrationDoc, backfillModuleName, TODO_STUB } from "./migrations.mjs";
export {
	buildPositions, locate, nearest, positionAt, buildChain, locateInChain, chainFromBuilt,
} from "./position.mjs";
export { loadSchemaState, loadSchemaStateOrFail } from "./state.mjs";
export { diffSchemas, UsageError } from "./differ.mjs";
export { checkImmutability } from "./git.mjs";
export { lintRefs } from "./refs.mjs";
export { repoRoot, seedPath, migrationsDir } from "./paths.mjs";
export {
	applyOps, ModelError, MODEL_ONLY_CODES, phaseOf, splitOps, isDestructive, describeOp, newHistory, cloneHistory,
	normalizeCollection, normalizeField, minimizeCollection, minimizeField,
	normalizeBlockType, normalizeBlockField, minimizeBlockType, minimizeBlockField, compareBlockFields,
	emptyCanonical, sortCollections, sortBlockTypes,
	COLLECTION_DEFAULTS, FIELD_DEFAULTS, FIELD_TYPE_TO_COLUMN, TEXT_ALIAS_TYPES, BLOCK_FIELD_TYPES, CANONICAL_VERSION,
	CLEARABLE_COLLECTION_KEYS, CLEARABLE_FIELD_KEYS, CLEARABLE_BLOCK_TYPE_KEYS,
	SEED_COLLECTION_KEYS, SEED_FIELD_KEYS, SEED_BLOCK_TYPE_KEYS, SEED_BLOCK_FIELD_KEYS, SEED_BLOCK_TYPE_VERSION_KEYS,
	OP_NAMES,
} from "./model.mjs";
