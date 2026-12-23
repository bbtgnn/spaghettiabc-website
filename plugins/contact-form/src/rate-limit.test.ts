import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fakeRateLimit } from "./rate-limit.fake.ts";
import { allowAttempt, pruneAttempts } from "./rate-limit.ts";

const QUARTER_HOUR = 15 * 60 * 1000;
const START = 1_000 * QUARTER_HOUR;

describe("allowAttempt", () => {
	it("allows 8 submissions per IP and window", async () => {
		const { context } = fakeRateLimit();
		for (let i = 0; i < 8; i++) {
			assert.equal(await allowAttempt(context, "203.0.113.10", START), true);
		}
		assert.equal(await allowAttempt(context, "203.0.113.10", START), false);
		assert.equal(await allowAttempt(context, "203.0.113.11", START), true);
		assert.equal(
			await allowAttempt(context, "203.0.113.10", START + QUARTER_HOUR),
			true,
		);
	});

	it("stores a hash that depends on the IP and a per-site salt", async () => {
		const sites = [fakeRateLimit(), fakeRateLimit()];
		for (const { context } of sites) {
			await allowAttempt(context, "203.0.113.10", START);
			await allowAttempt(context, "203.0.113.11", START);
			await allowAttempt(context, null, START);
		}
		const ids = sites.flatMap(({ rows }) => [...rows.keys()]);
		assert.equal(new Set(ids).size, 6);
		for (const id of ids) assert.match(id, /^[0-9a-f]{64}:\d+$/);
	});
});

describe("pruneAttempts", () => {
	it("deletes every ended window and keeps the current one", async () => {
		const { context, rows } = fakeRateLimit();
		for (let i = 0; i < 250; i++) {
			await allowAttempt(context, `ended-${i}`, START);
		}
		await allowAttempt(context, "current", START + QUARTER_HOUR);
		await pruneAttempts(context.attempts, START + QUARTER_HOUR + 1);
		assert.deepEqual(
			[...rows.values()],
			[{ count: 1, windowStart: START + QUARTER_HOUR }],
		);
	});
});
