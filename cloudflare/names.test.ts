import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	APP_TAG,
	BINDINGS,
	JURISDICTION,
	isCfEnv,
	resourceNames,
	resourceTags,
} from "./names.ts";

describe("cloudflare names (seam 1)", () => {
	it("uses EU jurisdiction and stable binding names", () => {
		assert.equal(JURISDICTION, "eu");
		assert.deepEqual(BINDINGS, {
			DB: "DB",
			MEDIA: "MEDIA",
			SESSION: "SESSION",
			IMAGES: "IMAGES",
			EMDASH_ROOMS: "EMDASH_ROOMS",
		});
	});

	it("resolves staging Worker/D1/R2/KV names from #119", () => {
		assert.deepEqual(resourceNames("staging"), {
			worker: "spaghettiabc-staging",
			d1: "spaghettiabc-staging",
			r2: "spaghettiabc-staging-media",
			kv: "spaghettiabc-staging-session",
		});
	});

	it("resolves production Worker/D1/R2/KV names from #119", () => {
		assert.deepEqual(resourceNames("production"), {
			worker: "spaghettiabc",
			d1: "spaghettiabc",
			r2: "spaghettiabc-media",
			kv: "spaghettiabc-session",
		});
	});

	it("tags with app=spaghettiabc and environment=<env>", () => {
		assert.deepEqual(resourceTags("staging"), {
			app: APP_TAG,
			environment: "staging",
		});
		assert.deepEqual(resourceTags("production"), {
			app: APP_TAG,
			environment: "production",
		});
	});

	it("accepts only staging|production as CfEnv", () => {
		assert.equal(isCfEnv("staging"), true);
		assert.equal(isCfEnv("production"), true);
		assert.equal(isCfEnv("preview"), false);
	});
});
