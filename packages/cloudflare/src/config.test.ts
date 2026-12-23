import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { JURISDICTION, resourceNames, resources } from "./index.ts";
import { siteRoot } from "./site-root.ts";

const root = siteRoot();
const configPath = path.join(root, "cloudflare.config.ts");
const configUrl = pathToFileURL(configPath);
const configSource = readFileSync(configPath, "utf8");

type ConfigFn = (ctx: { mode?: string; isPreview?: boolean }) => unknown;

async function loadConfig(): Promise<ConfigFn> {
	assert.equal(existsSync(configPath), true);
	const mod = await import(configUrl.href);
	assert.equal(typeof mod.default, "function");
	return mod.default as ConfigFn;
}

async function evaluate(mode: string | undefined) {
	const config = await loadConfig();
	return await config({ mode, isPreview: false });
}

function binding(env: Record<string, unknown>, name: string) {
	const value = env[name];
	assert.ok(value && typeof value === "object", `missing binding ${name}`);
	return value as Record<string, unknown>;
}

describe("cloudflare.config.ts imports IDs (seam 3)", () => {
	it("imports the package instead of inlining resource pins", () => {
		assert.match(configSource, /from\s+["']@spaghettiabc\/cloudflare["']/);
		assert.match(configSource, /requireStorageIds/);
		assert.match(configSource, /resourceNames/);
		assert.match(configSource, /BINDINGS/);
		assert.doesNotMatch(configSource, /cloudflare\/ids\.ts/);
		assert.doesNotMatch(configSource, /cloudflare\/names\.ts/);
		assert.doesNotMatch(configSource, /cloudflare\/resources\.ts/);
		assert.doesNotMatch(
			configSource,
			/9e31e1ba-bccd-4222-8fc8-ab40e327eb61/,
			"staging D1 id must come from cloudflare.ids.ts, not a literal",
		);
		assert.doesNotMatch(
			configSource,
			/spaghettiabc-staging-media/,
			"resource names must come from cloudflare.names.ts, not a literal",
		);
	});

	it("ensure does not evaluate Worker config", () => {
		const ensureSources = [
			"packages/cloudflare/src/ensure/cli.ts",
			"packages/cloudflare/src/ensure/run.ts",
			"packages/cloudflare/src/resources.ts",
			"packages/cloudflare/src/site.ts",
		].map((rel) => readFileSync(path.join(root, rel), "utf8"));
		for (const source of ensureSources) {
			assert.doesNotMatch(source, /cloudflare\.config\.ts/);
		}
	});

	it("staging binds from committed staging IDs without R2 jurisdiction", async () => {
		const names = resourceNames("staging");
		const ids = resources.staging;
		assert.ok(ids.d1 && ids.kv && ids.r2);

		const resolved = (await evaluate("staging")) as {
			worker?: {
				name?: string;
				compatibilityDate?: string;
				compatibilityFlags?: string[];
				entrypoint?: unknown;
				workersDev?: boolean;
				previewUrls?: boolean;
				triggers?: Array<{ schedule?: string }>;
				env?: Record<string, unknown>;
				exports?: Record<string, unknown>;
			};
		};
		const worker = resolved.worker;
		assert.ok(worker);
		assert.equal(worker.name, names.worker);
		assert.equal(worker.compatibilityDate, "2026-11-25");
		assert.ok(worker.compatibilityFlags?.includes("nodejs_compat"));
		assert.equal(worker.workersDev, true);
		assert.equal(worker.previewUrls, true);
		assert.ok(
			worker.triggers?.some((trigger) => trigger.schedule === "* * * * *"),
			"cron * * * * *",
		);

		const env = worker.env ?? {};
		const db = binding(env, "DB");
		const media = binding(env, "MEDIA");
		const session = binding(env, "SESSION");
		binding(env, "IMAGES");
		const rooms = binding(env, "EMDASH_ROOMS");

		assert.equal(db.id, ids.d1);
		assert.equal(db.name, names.d1);
		assert.equal(media.name, ids.r2);
		assert.equal(media.jurisdiction, undefined);
		assert.equal(session.id, ids.kv);
		assert.equal(rooms.exportName ?? rooms.className, "EmDashRoom");

		const roomExport = worker.exports?.EmDashRoom as Record<string, unknown> | undefined;
		assert.ok(roomExport);
		assert.equal(roomExport.storage, "sqlite");
	});

	it("production throws at evaluation while D1 and KV ids are missing", async () => {
		assert.equal(resources.production.d1, undefined);
		assert.equal(resources.production.kv, undefined);

		await assert.rejects(
			async () => {
				await evaluate("production");
			},
			(error: unknown) => {
				assert.ok(error instanceof Error);
				assert.match(error.message, /D1|KV|id/i);
				assert.match(error.message, /cf:ensure/);
				return true;
			},
		);
	});

	it("production path would bind EU R2 jurisdiction once storage IDs exist", () => {
		assert.match(configSource, /r2Jurisdiction:\s*JURISDICTION/);
		assert.equal(JURISDICTION, "eu");
		assert.match(configSource, /jurisdiction:\s*options\.r2Jurisdiction/);
	});

	it("Vite's default production mode fails closed on missing IDs", async () => {
		await assert.rejects(
			async () => {
				await evaluate("production");
			},
			(error: unknown) => {
				assert.ok(error instanceof Error);
				assert.equal(existsSync(configPath), true);
				assert.match(error.message, /production/i);
				return true;
			},
		);
	});
});
