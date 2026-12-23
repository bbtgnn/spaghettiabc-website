import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { siteRoot } from "../site-root.ts";
import {
	createFakeEnsureClient,
	createFetchEnsureClient,
	isTaggingResourceNotFound,
	TAGGING_RESOURCE_TYPE,
	taggingApiResourceType,
} from "./client.ts";
import { resolveAccountId } from "./cli.ts";
import {
	decideCheck,
	decideCreate,
	decideEncryptionKey,
	stillManualMessages,
} from "./decide.ts";
import { runEnsure } from "./run.ts";
import { patchIdsFileContent } from "./write-ids.ts";

describe("cf:ensure decide (seam 2)", () => {
	it("create: missing → create; EU present → already_present", () => {
		assert.deepEqual(decideCreate("d1", "spaghettiabc-staging", null), {
			kind: "create",
		});
		assert.deepEqual(
			decideCreate("d1", "spaghettiabc-staging", {
				id: "db-1",
				name: "spaghettiabc-staging",
				jurisdiction: "eu",
			}),
			{ kind: "already_present", id: "db-1" },
		);
	});

	it("create: present non-EU → hard error (no delete/recreate)", () => {
		const decision = decideCreate("kv", "spaghettiabc-staging-session", {
			id: "kv-1",
			name: "spaghettiabc-staging-session",
			jurisdiction: null,
		});
		assert.equal(decision.kind, "error");
		if (decision.kind === "error") {
			assert.equal(decision.code, "wrong_jurisdiction");
			assert.match(decision.message, /Never delete\/recreate/i);
		}
	});

	it("check: missing / wrong jurisdiction / id mismatch fail with ensure hint", () => {
		const missing = decideCheck(
			"d1",
			"spaghettiabc",
			null,
			"expected-id",
			"production",
		);
		assert.equal(missing.kind, "error");
		if (missing.kind === "error") {
			assert.equal(missing.code, "missing");
			assert.match(missing.message, /npm run cf:ensure -- production/);
		}

		const wrongJ = decideCheck(
			"r2",
			"spaghettiabc-media",
			{ id: "spaghettiabc-media", name: "spaghettiabc-media", jurisdiction: "us" },
			"spaghettiabc-media",
			"production",
		);
		assert.equal(wrongJ.kind, "error");
		if (wrongJ.kind === "error") {
			assert.equal(wrongJ.code, "wrong_jurisdiction");
		}

		const mismatch = decideCheck(
			"d1",
			"spaghettiabc-staging",
			{
				id: "live-id",
				name: "spaghettiabc-staging",
				jurisdiction: "eu",
			},
			"committed-id",
			"staging",
		);
		assert.equal(mismatch.kind, "error");
		if (mismatch.kind === "error") {
			assert.equal(mismatch.code, "id_mismatch");
			assert.match(mismatch.message, /npm run cf:ensure -- staging/);
		}
	});

	it("check: ok when present, EU, and ID matches", () => {
		assert.deepEqual(
			decideCheck(
				"kv",
				"spaghettiabc-staging-session",
				{
					id: "d30d896b9e2b4b22bfd270bd524d1ca2",
					name: "spaghettiabc-staging-session",
					jurisdiction: "eu",
				},
				"d30d896b9e2b4b22bfd270bd524d1ca2",
				"staging",
			),
			{ kind: "ok" },
		);
	});

	it("check: production without committed D1/KV fails closed", () => {
		const decision = decideCheck(
			"d1",
			"spaghettiabc",
			{ id: "some-uuid", name: "spaghettiabc", jurisdiction: "eu" },
			undefined,
			"production",
		);
		assert.equal(decision.kind, "error");
		if (decision.kind === "error") {
			assert.equal(decision.code, "missing_committed_id");
		}
	});

	it("encryption-key decision tree covers present/missing/unknown", () => {
		assert.deepEqual(decideEncryptionKey("present"), {
			action: "leave_alone",
			reason: "already_present",
		});
		assert.deepEqual(decideEncryptionKey("missing"), {
			action: "generate_and_set",
			reason: "missing",
		});
		assert.deepEqual(decideEncryptionKey("unknown"), {
			action: "print_manual",
			reason: "cannot_probe_without_live_calls",
		});
		assert.ok(stillManualMessages("staging").length >= 2);
	});

	it("resolveAccountId requires CLOUDFLARE_ACCOUNT_ID at runtime", () => {
		assert.throws(() => resolveAccountId({}), /CLOUDFLARE_ACCOUNT_ID/);
		assert.equal(
			resolveAccountId({ CLOUDFLARE_ACCOUNT_ID: "acct-test" }),
			"acct-test",
		);
	});
});

describe("cf:ensure run with fake client (seam 2)", () => {
	it("create is idempotent: second path reports already present and exits 0", async () => {
		const client = createFakeEnsureClient({
			resources: {
				d1: {
					id: "db-eu",
					name: "spaghettiabc-staging",
					jurisdiction: "eu",
				},
				kv: {
					id: "kv-eu",
					name: "spaghettiabc-staging-session",
					jurisdiction: "eu",
				},
				r2: {
					id: "spaghettiabc-staging-media",
					name: "spaghettiabc-staging-media",
					jurisdiction: "eu",
				},
			},
		});
		const written: unknown[] = [];
		const result = await runEnsure("staging", "create", {
			client,
			writeIds: async (env, ids) => {
				written.push({ env, ids });
			},
			committedIds: {
				d1: "db-eu",
				kv: "kv-eu",
				r2: "spaghettiabc-staging-media",
			},
		});
		assert.equal(result.ok, true);
		assert.equal(result.exitCode, 0);
		assert.equal(client.created.length, 0);
		assert.match(result.messages.join("\n"), /already present/i);
		assert.equal(written.length, 1);
	});

	it("create provisions missing EU resources and tags them", async () => {
		const client = createFakeEnsureClient({ resources: {} });
		const result = await runEnsure("production", "create", {
			client,
			writeIds: async () => {},
			committedIds: {},
		});
		assert.equal(result.ok, true);
		assert.deepEqual(client.created.sort(), ["d1", "kv", "r2"]);
		assert.ok(client.tagged.length >= 3);
		assert.deepEqual(
			client.tagged.map((t) => t.type).sort(),
			["d1_database", "kv_namespace", "r2_bucket"],
		);
		assert.equal(result.ids?.r2, "spaghettiabc-media");
		assert.ok(result.ids?.d1);
		assert.ok(result.ids?.kv);
	});

	it("Resource Tagging uses API resource_type values, not kind shortcuts", async () => {
		assert.deepEqual(TAGGING_RESOURCE_TYPE, {
			d1: "d1_database",
			r2: "r2_bucket",
			kv: "kv_namespace",
		});
		assert.equal(taggingApiResourceType("d1"), "d1_database");
		assert.equal(taggingApiResourceType("r2"), "r2_bucket");
		assert.equal(taggingApiResourceType("kv"), "kv_namespace");

		const bodies: unknown[] = [];
		const headers: Array<Record<string, string>> = [];
		const client = createFetchEnsureClient({
			accountId: "acct",
			apiToken: "tok",
			fetch: async (_url, init) => {
				bodies.push(JSON.parse(String(init?.body)));
				headers.push({ ...(init?.headers as Record<string, string>) });
				return new Response(JSON.stringify({ success: true, result: null }), {
					status: 200,
					headers: { "Content-Type": "application/json" },
				});
			},
		});
		await client.putTags("d1", "db-id", { app: "spaghettiabc" });
		await client.putTags("r2", "bucket-name", { app: "spaghettiabc" });
		await client.putTags("kv", "kv-id", { app: "spaghettiabc" });
		assert.deepEqual(
			bodies.map((b) => (b as { resource_type: string }).resource_type),
			["d1_database", "r2_bucket", "kv_namespace"],
		);
		assert.equal(headers[0]?.["cf-r2-jurisdiction"], undefined);
		assert.equal(headers[1]?.["cf-r2-jurisdiction"], "eu");
		assert.equal(headers[2]?.["cf-r2-jurisdiction"], undefined);
		assert.equal(
			isTaggingResourceNotFound(
				new Error(
					"Cloudflare API /accounts/acct/tags: Resource not found (r2_bucket spaghettiabc-staging-media)",
				),
			),
			true,
		);
	});

	it("create writes IDs even when EU R2 tagging returns Resource not found", async () => {
		const client = createFakeEnsureClient({
			resources: {
				d1: {
					id: "db-eu",
					name: "spaghettiabc-staging",
					jurisdiction: "eu",
				},
				kv: {
					id: "kv-eu",
					name: "spaghettiabc-staging-session",
					jurisdiction: "eu",
				},
				r2: {
					id: "spaghettiabc-staging-media",
					name: "spaghettiabc-staging-media",
					jurisdiction: "eu",
				},
			},
			failTags: (kind) =>
				kind === "r2"
					? new Error(
							"Cloudflare API /accounts/acct/tags: Resource not found (r2_bucket spaghettiabc-staging-media)",
						)
					: undefined,
		});
		const written: unknown[] = [];
		const result = await runEnsure("staging", "create", {
			client,
			writeIds: async (env, ids) => {
				written.push({ env, ids });
			},
			committedIds: {
				d1: "old-d1",
				kv: "old-kv",
				r2: "spaghettiabc-staging-media",
			},
		});
		assert.equal(result.ok, true);
		assert.equal(result.exitCode, 0);
		assert.equal(written.length, 1);
		assert.deepEqual(written[0], {
			env: "staging",
			ids: {
				d1: "db-eu",
				kv: "kv-eu",
				r2: "spaghettiabc-staging-media",
			},
		});
		assert.deepEqual(
			client.tagged.map((t) => t.type).sort(),
			["d1_database", "kv_namespace"],
		);
		assert.match(result.messages.join("\n"), /r2 tags skipped/i);
	});

	it("create hard-fails on non-EU without creating anything else after", async () => {
		const client = createFakeEnsureClient({
			resources: {
				d1: {
					id: "db-us",
					name: "spaghettiabc",
					jurisdiction: "us",
				},
			},
		});
		const result = await runEnsure("production", "create", {
			client,
			committedIds: {},
		});
		assert.equal(result.ok, false);
		assert.equal(result.exitCode, 1);
		assert.match(result.messages.join("\n"), /jurisdiction/i);
		assert.equal(client.created.length, 0);
	});

	it("check logs ok lines when remote resources match committed IDs", async () => {
		const client = createFakeEnsureClient({
			resources: {
				d1: {
					id: "a293e92a-e835-4210-90da-10b1a1e0f8d9",
					name: "spaghettiabc-staging",
					jurisdiction: "eu",
				},
				kv: {
					id: "873d0e1d00284e1db3df4c0d9114e3ad",
					name: "spaghettiabc-staging-session",
					jurisdiction: "eu",
				},
				r2: {
					id: "spaghettiabc-staging-media",
					name: "spaghettiabc-staging-media",
					jurisdiction: "eu",
				},
			},
		});
		const logged: string[] = [];
		const result = await runEnsure("staging", "check", {
			client,
			committedIds: {
				d1: "a293e92a-e835-4210-90da-10b1a1e0f8d9",
				kv: "873d0e1d00284e1db3df4c0d9114e3ad",
				r2: "spaghettiabc-staging-media",
			},
			log: (line) => logged.push(line),
		});
		assert.equal(result.ok, true);
		assert.deepEqual(logged, [
			'd1 "spaghettiabc-staging" ok',
			'kv "spaghettiabc-staging-session" ok',
			'r2 "spaghettiabc-staging-media" ok',
		]);
	});

	it("check fails when remote ID mismatches committed file", async () => {
		const client = createFakeEnsureClient({
			resources: {
				d1: {
					id: "live-other",
					name: "spaghettiabc-staging",
					jurisdiction: "eu",
				},
				kv: {
					id: "d30d896b9e2b4b22bfd270bd524d1ca2",
					name: "spaghettiabc-staging-session",
					jurisdiction: "eu",
				},
				r2: {
					id: "spaghettiabc-staging-media",
					name: "spaghettiabc-staging-media",
					jurisdiction: "eu",
				},
			},
		});
		const result = await runEnsure("staging", "check", {
			client,
			committedIds: {
				d1: "9e31e1ba-bccd-4222-8fc8-ab40e327eb61",
				kv: "d30d896b9e2b4b22bfd270bd524d1ca2",
				r2: "spaghettiabc-staging-media",
			},
		});
		assert.equal(result.ok, false);
		assert.match(result.messages.join("\n"), /cf:ensure -- staging/);
	});
});

describe("cf:ensure ids writer", () => {
	it("patches only the requested env block", () => {
		const source = `export const resources = {
	staging: {
		d1: "old-staging-d1",
		kv: "old-staging-kv",
		r2: "spaghettiabc-staging-media",
	},
	production: {
		r2: "spaghettiabc-media",
	},
} as const;
`;
		const next = patchIdsFileContent(source, "production", {
			d1: "new-prod-d1",
			kv: "new-prod-kv",
			r2: "spaghettiabc-media",
		});
		assert.match(next, /new-prod-d1/);
		assert.match(next, /new-prod-kv/);
		assert.match(next, /old-staging-d1/);
		assert.doesNotMatch(next, /production: \{\s*r2:/);
	});

	it("patches the committed cloudflare.ids.ts production block and omits unset keys", () => {
		const source = readFileSync(path.join(siteRoot(), "cloudflare.ids.ts"), "utf8");
		const next = patchIdsFileContent(source, "production", {
			d1: "new-prod-d1",
			kv: "new-prod-kv",
			r2: "spaghettiabc-media",
		});
		assert.match(next, /new-prod-d1/);
		assert.match(next, /new-prod-kv/);
		assert.match(next, /a293e92a-e835-4210-90da-10b1a1e0f8d9/);
		assert.match(next, /staging: \{ d1\?: string; kv\?: string; r2\?: string \}/);
		assert.doesNotMatch(next, /d1: null/);
		assert.doesNotMatch(next, /kv: null/);

		const cleared = patchIdsFileContent(source, "production", {
			r2: "spaghettiabc-media",
		});
		assert.match(cleared, /\/\/ d1 and kv intentionally unset until cf:ensure -- production/);
		assert.doesNotMatch(cleared, /production: \{\s*d1:/);
	});

	it("patches the value object when resources has a type annotation", () => {
		const source = `export const resources: {
	staging: { d1?: string; kv?: string; r2?: string };
	production: { d1?: string; kv?: string; r2?: string };
} = {
	staging: {
		d1: "old-staging-d1",
		kv: "old-staging-kv",
		r2: "spaghettiabc-staging-media",
	},
	production: {
		r2: "spaghettiabc-media",
	},
};
`;
		const next = patchIdsFileContent(source, "staging", {
			d1: "new-staging-d1",
			kv: "new-staging-kv",
			r2: "spaghettiabc-staging-media",
		});
		assert.match(next, /staging: \{ d1\?: string; kv\?: string; r2\?: string \}/);
		assert.match(next, /d1: "new-staging-d1"/);
		assert.match(next, /kv: "new-staging-kv"/);
		assert.doesNotMatch(next, /old-staging-d1/);
		assert.doesNotMatch(next, /\},;/);
		assert.match(next, /r2: "spaghettiabc-media"/);
	});
});
