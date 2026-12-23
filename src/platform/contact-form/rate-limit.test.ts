import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	allowContactSubmission,
	contactRateLimitKey,
	resetContactRateLimitForTests,
	type ContactRateLimitStore,
} from "./rate-limit.ts";

function requestWith(headers: Record<string, string>): Request {
	return new Request("https://example.test/api/contact", { headers });
}

describe("contactRateLimitKey", () => {
	it("prefers CF-Connecting-IP, then the first X-Forwarded-For hop", () => {
		assert.equal(
			contactRateLimitKey(
				requestWith({
					"cf-connecting-ip": "1.2.3.4",
					"x-forwarded-for": "9.9.9.9, 8.8.8.8",
				}),
			),
			"cf:1.2.3.4",
		);
		assert.equal(
			contactRateLimitKey(
				requestWith({ "x-forwarded-for": " 9.9.9.9 , 8.8.8.8" }),
			),
			"xff:9.9.9.9",
		);
	});

	it("skips blank headers", () => {
		assert.equal(
			contactRateLimitKey(
				requestWith({
					"cf-connecting-ip": "   ",
					"x-forwarded-for": "7.7.7.7",
				}),
			),
			"xff:7.7.7.7",
		);
		assert.equal(
			contactRateLimitKey(requestWith({ "x-forwarded-for": " , " })),
			"unknown",
		);
	});

	it("keeps cf: and xff: prefixes", () => {
		assert.equal(
			contactRateLimitKey(requestWith({ "cf-connecting-ip": "1.2.3.4" })),
			"cf:1.2.3.4",
		);
		assert.equal(
			contactRateLimitKey(
				requestWith({ "x-forwarded-for": "9.9.9.9, 8.8.8.8" }),
			),
			"xff:9.9.9.9",
		);
	});

	it("returns unknown without a client IP", () => {
		assert.equal(contactRateLimitKey(requestWith({})), "unknown");
	});
});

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
