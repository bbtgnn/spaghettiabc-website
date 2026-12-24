import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifySchema } from "../../lib/local-schema.mjs";
import { loadSchemaState, loadSeedSchema, repoRoot } from "../lib/index.mjs";

const root = repoRoot();
const status = (dbSeed) => classifySchema(dbSeed, root).status;

describe("local database schema against the seed", () => {
	const { seed } = loadSeedSchema(root);

	it("tells an up-to-date database from one without collections", () => {
		assert.equal(status(seed), "current");
		assert.equal(status({ version: "1", collections: [] }), "empty");
	});

	it("knows an older committed schema, which is safe to wipe", () => {
		const older = loadSchemaState(root).positions.filter((p) => p.kind === "full").at(-2);
		assert.equal(status(older.canonical), "committed");
	});

	it("knows a field added in the local admin, which a wipe would lose", () => {
		const edited = structuredClone(seed);
		edited.collections[0].fields.push({ slug: "only_here", label: "Only here", type: "string" });
		assert.equal(status(edited), "edited");
	});
});
