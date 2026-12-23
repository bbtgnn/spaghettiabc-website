import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";

const configUrl = pathToFileURL(new URL("./cloudflare.config.ts", import.meta.url).pathname);
const configSource = readFileSync(new URL("./cloudflare.config.ts", import.meta.url), "utf8");

function stagingPin(field: "d1" | "kv" | "r2"): string {
	const match = configSource.match(
		new RegExp(`const STAGING = \\{[\\s\\S]*?${field}: "([^"]+)"`),
	);
	assert.ok(match, `STAGING.${field} pin`);
	return match[1];
}

const STAGING_D1 = stagingPin("d1");
const STAGING_KV = stagingPin("kv");
const STAGING_R2 = stagingPin("r2");

type ConfigFn = (ctx: { mode?: string; isPreview?: boolean }) => unknown;

async function loadConfig(): Promise<ConfigFn> {
	assert.equal(existsSync(new URL("./cloudflare.config.ts", import.meta.url)), true);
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

describe("cloudflare.config.ts shape (seam 2)", () => {
	it("pins staging IDs and does not omit production IDs", () => {
		assert.match(STAGING_D1, /^[0-9a-f-]{36}$/);
		assert.match(STAGING_KV, /^[0-9a-f]{32}$/);
		assert.equal(STAGING_R2, "spaghettiabc-staging-media");
		assert.match(configSource, /IDs are not provisioned yet/);
	});

	it("staging binds pinned IDs, cron, Durable Object, and nodejs_compat", async () => {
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
		assert.equal(worker.name, "spaghettiabc-staging");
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
		binding(env, "EMAIL");
		const rooms = binding(env, "EMDASH_ROOMS");

		assert.equal(db.id, STAGING_D1);
		assert.equal(db.name, "spaghettiabc-staging");
		assert.equal(media.name, STAGING_R2);
		assert.equal(session.id, STAGING_KV);
		assert.equal(rooms.exportName ?? rooms.className, "EmDashRoom");

		const roomExport = worker.exports?.EmDashRoom as Record<string, unknown> | undefined;
		assert.ok(roomExport);
		assert.equal(roomExport.storage, "sqlite");
	});

	it("production throws at evaluation while D1 and KV ids are missing", async () => {
		await assert.rejects(
			async () => {
				await evaluate("production");
			},
			(error: unknown) => {
				assert.ok(error instanceof Error);
				assert.match(error.message, /D1|KV|id/i);
				assert.match(error.message, /not provisioned yet/i);
				return true;
			},
		);
	});

	it("Vite's default production mode fails closed on missing IDs", async () => {
		await assert.rejects(
			async () => {
				await evaluate("production");
			},
			(error: unknown) => {
				assert.ok(error instanceof Error);
				assert.equal(existsSync(new URL("./cloudflare.config.ts", import.meta.url)), true);
				assert.match(error.message, /production/i);
				return true;
			},
		);
	});
});
