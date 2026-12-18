import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	allowContactSubmission,
	resetContactRateLimitForTests,
	type ContactRateLimitStore,
} from "./rate-limit.ts";

describe("allowContactSubmission", () => {
	it("limits in-process hits", async () => {
		resetContactRateLimitForTests();
		const key = "test-in-process";
		for (let i = 0; i < 8; i++) {
			assert.equal(await allowContactSubmission(key), true);
		}
		assert.equal(await allowContactSubmission(key), false);
	});

	it("uses the shared store when provided", async () => {
		const map = new Map<string, string>();
		const store: ContactRateLimitStore = {
			async get(key) {
				return map.get(key) ?? null;
			},
			async put(key, value) {
				map.set(key, value);
			},
		};
		const key = "test-kv";
		for (let i = 0; i < 8; i++) {
			assert.equal(await allowContactSubmission(key, store), true);
		}
		assert.equal(await allowContactSubmission(key, store), false);
		assert.ok([...map.keys()].some((k) => k.startsWith("contact-rl:")));
	});
});
