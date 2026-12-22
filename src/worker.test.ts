import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const workerSource = readFileSync(new URL("./worker.ts", import.meta.url), "utf8");

describe("Cloudflare worker entry", () => {
	it("re-exports EmDashWorker as default with room and plugin classes", () => {
		assert.match(
			workerSource,
			/export\s*\{[\s\S]*EmDashWorker as default[\s\S]*\}\s*from\s*"@emdash-cms\/cloudflare\/worker"/,
		);
		assert.match(workerSource, /\bEmDashRoom\b/);
		assert.match(workerSource, /\bEmDashRoomSite\b/);
		assert.match(workerSource, /\bPluginBridge\b/);
		assert.doesNotMatch(workerSource, /^\s*default,/m);
	});
});
