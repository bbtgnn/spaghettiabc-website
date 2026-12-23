import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
	APP_TAG,
	BINDINGS,
	JURISDICTION,
	NAMES,
	hasStorageIds,
	isCfEnv,
	requireStorageIds,
	resolveIds,
	resourceNames,
	resourceTags,
	resources,
} from "./index.ts";
import { siteRoot } from "./site-root.ts";

const root = siteRoot();
const idsSource = readFileSync(path.join(root, "cloudflare.ids.ts"), "utf8");
const namesSource = readFileSync(path.join(root, "cloudflare.names.ts"), "utf8");

describe("cloudflare names and ids (seam 1)", () => {
	it("keeps names and IDs as data-only root modules", () => {
		assert.doesNotMatch(idsSource, /\bfunction\b/);
		assert.doesNotMatch(namesSource, /\bfunction\b/);
		assert.match(idsSource, /export const resources/);
		assert.match(namesSource, /export const NAMES/);
	});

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
		assert.deepEqual(NAMES.staging, resourceNames("staging"));
	});

	it("resolves production Worker/D1/R2/KV names from #119", () => {
		assert.deepEqual(resourceNames("production"), {
			worker: "spaghettiabc",
			d1: "spaghettiabc",
			r2: "spaghettiabc-media",
			kv: "spaghettiabc-session",
		});
		assert.deepEqual(NAMES.production, resourceNames("production"));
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

	it("pins staging to the spaghettiabc-account D1, KV, and R2", () => {
		assert.deepEqual(resources.staging, {
			d1: "a293e92a-e835-4210-90da-10b1a1e0f8d9",
			kv: "873d0e1d00284e1db3df4c0d9114e3ad",
			r2: "spaghettiabc-staging-media",
		});
		assert.deepEqual(resolveIds("staging"), {
			d1: "a293e92a-e835-4210-90da-10b1a1e0f8d9",
			kv: "873d0e1d00284e1db3df4c0d9114e3ad",
			r2: "spaghettiabc-staging-media",
		});
		assert.equal(hasStorageIds("staging"), true);
		assert.deepEqual(requireStorageIds("staging"), {
			d1: "a293e92a-e835-4210-90da-10b1a1e0f8d9",
			kv: "873d0e1d00284e1db3df4c0d9114e3ad",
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
