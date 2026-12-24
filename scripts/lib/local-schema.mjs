/**
 * How the collections/fields in this checkout's `data.db` compare with `seed/seed.json`.
 * Reads the DB with the public `emdash export-seed` (no content), so it needs no server.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { canonicalFromSeed, hashSchema, loadSchemaState, loadSeedSchema, locate } from "../schema/lib/index.mjs";

/**
 * -> { status, dbHash?, seedHash? }
 *   missing     no data.db
 *   unreadable  export-seed failed
 *   empty       no collections yet (a server started without data, before its setup)
 *   current     same as the seed
 *   committed   differs from the seed but matches a migration state: an older branch, or a seed edited since
 *   edited      matches nothing committed: changed in the local admin and never saved. Also when the migrations
 *               cannot be read, because then a local edit cannot be ruled out.
 */
export function localSchemaStatus(root) {
	if (!existsSync(path.join(root, "data.db"))) return { status: "missing" };
	const exported = spawnSync("npx --no-install emdash export-seed --database data.db --no-pretty", {
		cwd: root,
		shell: true,
		encoding: "utf8",
		maxBuffer: 256 * 1024 * 1024,
		env: { ...process.env, NODE_NO_WARNINGS: "1" },
	});
	let dbSeed;
	try {
		dbSeed = JSON.parse(exported.stdout.slice(exported.stdout.indexOf("{")));
	} catch {
		return { status: "unreadable" };
	}
	return classifySchema(dbSeed, root);
}

export function classifySchema(dbSeed, root) {
	if (!dbSeed.collections?.length) return { status: "empty" };
	const dbHash = hashSchema(canonicalFromSeed(dbSeed));
	const seedHash = loadSeedSchema(root).hash;
	if (dbHash === seedHash) return { status: "current", dbHash, seedHash };
	const state = loadSchemaState(root);
	const committed = !state.errors.length && locate(state.positions, dbHash);
	return { status: committed ? "committed" : "edited", dbHash, seedHash };
}
