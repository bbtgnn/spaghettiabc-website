import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	hasStorageIds,
	requireStorageIds,
	resolveIds,
	resources,
} from "./ids.ts";

describe("cloudflare ids (seam 1)", () => {
	it("pins staging to the current old-account D1, KV, and R2", () => {
		assert.deepEqual(resources.staging, {
			d1: "9e31e1ba-bccd-4222-8fc8-ab40e327eb61",
			kv: "d30d896b9e2b4b22bfd270bd524d1ca2",
			r2: "spaghettiabc-staging-media",
		});
		assert.deepEqual(resolveIds("staging"), {
			d1: "9e31e1ba-bccd-4222-8fc8-ab40e327eb61",
			kv: "d30d896b9e2b4b22bfd270bd524d1ca2",
			r2: "spaghettiabc-staging-media",
		});
		assert.equal(hasStorageIds("staging"), true);
		assert.deepEqual(requireStorageIds("staging"), {
			d1: "9e31e1ba-bccd-4222-8fc8-ab40e327eb61",
			kv: "d30d896b9e2b4b22bfd270bd524d1ca2",
			r2: "spaghettiabc-staging-media",
		});
	});

	it("leaves production D1/KV unset while keeping the R2 name", () => {
		assert.equal(resources.production.d1, undefined);
		assert.equal(resources.production.kv, undefined);
		assert.equal(resources.production.r2, "spaghettiabc-media");
		assert.deepEqual(resolveIds("production"), {
			d1: undefined,
			kv: undefined,
			r2: "spaghettiabc-media",
		});
		assert.equal(hasStorageIds("production"), false);
	});

	it("throws from requireStorageIds when production D1/KV are absent", () => {
		assert.throws(
			() => requireStorageIds("production"),
			(error: unknown) => {
				assert.ok(error instanceof Error);
				assert.match(error.message, /cf:ensure.*production/i);
				assert.match(error.message, /D1|KV/i);
				return true;
			},
		);
	});
});
