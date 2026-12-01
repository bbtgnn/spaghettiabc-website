import assert from "node:assert/strict";
import { test } from "node:test";
import { executePlan } from "../lib/execute.mjs";
import { EXIT } from "../lib/errors.mjs";
import { applyOpLive } from "../lib/live-ops.mjs";
import { loadMigrations } from "../lib/migrations.mjs";
import { buildPositions, locate } from "../lib/position.mjs";
import { connect } from "../lib/server.mjs";
import { stubServer } from "./stub-server.mjs";
import { collection, liveFixture, run, tempRepo } from "./util.mjs";

const toursField = (seed, slug) => collection(seed, "tours").fields.find((f) => f.slug === slug);
const liveSlugs = (stub) => stub.state.find((c) => c.slug === "tours").fields.map((f) => f.slug);

/** temp repo whose seed renames tours.group_size -> party_size, with the generated 0002 migration */
function repoWithRename() {
	const t = tempRepo();
	const seed = t.seed();
	toursField(seed, "group_size").slug = "party_size";
	t.writeSeed(seed);
	const r = run("generate", ["rename-group-size", "--rename", "tours.group_size=party_size", "--allow-destructive"], t.root);
	assert.equal(r.status, 0, r.out);
	return t;
}

/** migrations + positions + a hand-built pre-ops plan starting from live at S1 (baseline applied) */
function renamePreSetup(root) {
	const { migrations, errors: loadErrors } = loadMigrations(root);
	assert.equal(loadErrors.length, 0, loadErrors.map((e) => e.message).join("\n"));
	const { positions, errors: posErrors } = buildPositions(migrations);
	assert.equal(posErrors.length, 0, posErrors.map((e) => e.message).join("\n"));
	const m = migrations[1];
	assert.ok(m, "expect 0002 rename migration");
	const plan = {
		steps: [
			{
				kind: "ops",
				migration: m.id,
				k: 1,
				from: 0,
				to: m.preOps.length,
				ops: m.preOps,
				label: `${m.id} pre`,
			},
		],
	};
	return { migrations, positions, plan, migration: m };
}

test("executePlan: happy-path pre ops exit OK and leave live at the expected hash", async () => {
	const t = repoWithRename();
	const stub = await stubServer(liveFixture());
	try {
		const { migrations, positions, plan, migration } = renamePreSetup(t.root);
		const server = await connect({ url: stub.url, token: stub.token });
		const before = await server.readLiveSchema();
		assert.ok(locate(positions, before.hash), "live starts on the baseline position");

		const logs = [];
		const outcome = await executePlan({
			server,
			plan,
			positions,
			migrations,
			opts: { log: (...a) => logs.push(a.join(" ")) },
		});

		assert.equal(outcome.exit, EXIT.OK, logs.join("\n"));
		assert.equal(outcome.steps.length, 1);
		assert.equal(outcome.steps[0].kind, "ops");
		assert.ok(liveSlugs(stub).includes("party_size"));
		assert.ok(liveSlugs(stub).includes("group_size"), "pre ops never remove");
		assert.equal(outcome.finalLive.hash, outcome.steps[0].expectedHash);
		assert.match(outcome.finalLive.position, new RegExp(migration.id));
	} finally {
		await stub.close();
		t.cleanup();
	}
});

test("executePlan: hash mismatch after ops returns DRIFT", async () => {
	const t = repoWithRename();
	const stub = await stubServer(liveFixture(), {
		mangle: (f) => (f.slug === "party_size" ? { ...f, translatable: false } : f),
	});
	try {
		const { migrations, positions, plan } = renamePreSetup(t.root);
		const server = await connect({ url: stub.url, token: stub.token });

		const logs = [];
		const outcome = await executePlan({
			server,
			plan,
			positions,
			migrations,
			opts: { log: (...a) => logs.push(a.join(" ")) },
		});

		assert.equal(outcome.exit, EXIT.DRIFT, logs.join("\n"));
		assert.equal(outcome.steps.length, 1);
		assert.ok(outcome.steps[0].diff?.length);
		assert.match(logs.join("\n"), /MISMATCH/);
		assert.ok(liveSlugs(stub).includes("party_size"));
		assert.ok(liveSlugs(stub).includes("group_size"), "mismatch stops before destructive work");
	} finally {
		await stub.close();
		t.cleanup();
	}
});

test("applyOpLive: createBlockType then blocks field with allowedTypes (order matters)", async () => {
	const stub = await stubServer(liveFixture());
	try {
		const server = await connect({ url: stub.url, token: stub.token });
		const createOp = {
			op: "createBlockType",
			blockType: {
				slug: "editorial_prose",
				label: "Text",
				description: "Single-column long-form copy",
				fields: [
					{ slug: "heading", label: "Heading", type: "string" },
					{ slug: "body", label: "Body", type: "portableText", required: true },
				],
			},
		};
		const addBlocksField = {
			op: "addField",
			collection: "tours",
			field: {
				slug: "layout",
				label: "Layout",
				type: "blocks",
				validation: { allowedTypes: ["editorial_prose"] },
			},
		};

		await assert.rejects(
			() => applyOpLive(server, addBlocksField),
			(e) => e.code === "BLOCK_TYPE_NOT_FOUND",
			"blocks field before createBlockType must be refused",
		);

		const callsBefore = stub.calls.length;
		await applyOpLive(server, createOp);
		await applyOpLive(server, addBlocksField);
		const after = stub.calls.slice(callsBefore);

		const createCall = after.find((c) => c.method === "POST" && c.path.endsWith("/schema/block-types"));
		const blocksFieldCall = after.find((c) => c.method === "POST" && c.path.endsWith("/schema/collections/tours/fields") && c.body?.type === "blocks");
		assert.ok(createCall, "createBlockType was POSTed");
		assert.ok(blocksFieldCall, "blocks field was POSTed");
		assert.ok(after.indexOf(createCall) < after.indexOf(blocksFieldCall), "createBlockType runs before addField(blocks)");
		assert.ok(stub.blockTypes.some((bt) => bt.slug === "editorial_prose"));
		assert.ok(liveSlugs(stub).includes("layout"));
	} finally {
		await stub.close();
	}
});

test("applyOpLive: updateBlockType / activateBlockTypeVersion inject live fingerprints", async () => {
	const stub = await stubServer(liveFixture());
	try {
		const server = await connect({ url: stub.url, token: stub.token });
		await applyOpLive(server, {
			op: "createBlockType",
			blockType: {
				slug: "editorial_prose",
				label: "Text",
				fields: [{ slug: "body", label: "Body", type: "portableText", required: true }],
			},
		});
		const before = stub.blockTypes.find((bt) => bt.slug === "editorial_prose");
		const activeFp = before.versions.find((v) => v.version === 1).fingerprint;

		await applyOpLive(server, {
			op: "updateBlockType",
			slug: "editorial_prose",
			set: {
				fields: [
					{ slug: "body", label: "Body", type: "portableText", required: true },
					{ slug: "heading", label: "Heading", type: "string" },
				],
			},
			breaking: true,
		});
		const put = stub.calls.find((c) => c.method === "PUT" && c.path.endsWith("/schema/block-types/editorial_prose"));
		assert.ok(put, "updateBlockType was PUTed");
		assert.equal(put.body.expectedFingerprint, activeFp);
		assert.equal(put.body.breaking, true);
		assert.ok(!("expectedFingerprint" in (put.body.set ?? {})));

		const mid = stub.blockTypes.find((bt) => bt.slug === "editorial_prose");
		assert.equal(mid.currentVersion, 1);
		assert.equal(mid.versions.length, 2);
		const stillActiveFp = mid.versions.find((v) => v.version === 1).fingerprint;

		await applyOpLive(server, { op: "activateBlockTypeVersion", slug: "editorial_prose", version: 2 });
		const activate = stub.calls.find((c) => c.method === "POST" && c.path.endsWith("/schema/block-types/editorial_prose/versions/2/activate"));
		assert.ok(activate, "activate was POSTed");
		assert.equal(activate.body.expectedFingerprint, stillActiveFp);
		assert.equal(stub.blockTypes.find((bt) => bt.slug === "editorial_prose").currentVersion, 2);
	} finally {
		await stub.close();
	}
});
