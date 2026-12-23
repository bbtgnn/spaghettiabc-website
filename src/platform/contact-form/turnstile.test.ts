import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	readTurnstileToken,
	TURNSTILE_RESPONSE_FIELD,
	turnstileConfig,
	verifyTurnstileToken,
} from "./turnstile.ts";

function formWithToken(token: string): FormData {
	const form = new FormData();
	form.set(TURNSTILE_RESPONSE_FIELD, token);
	return form;
}

describe("turnstileConfig", () => {
	it("is switched on by the site key alone", () => {
		assert.equal(turnstileConfig({}), null);
		assert.equal(turnstileConfig({ TURNSTILE_SECRET_KEY: "secret" }), null);
		assert.deepEqual(turnstileConfig({ TURNSTILE_SITE_KEY: " site " }), {
			siteKey: "site",
			secret: null,
		});
	});
});

describe("readTurnstileToken", () => {
	it("rejects missing and oversized tokens", () => {
		assert.equal(readTurnstileToken(new FormData()), null);
		assert.equal(readTurnstileToken(formWithToken("")), null);
		assert.equal(readTurnstileToken(formWithToken("x".repeat(2049))), null);
		assert.equal(readTurnstileToken(formWithToken("tok")), "tok");
	});
});

describe("verifyTurnstileToken", () => {
	it("sends the secret and token, and trusts only success: true", async () => {
		const bodies: string[] = [];
		const respondWith =
			(payload: unknown): typeof fetch =>
			async (_input, init) => {
				bodies.push(String(init?.body));
				return Response.json(payload);
			};
		const options = { secret: "sec", token: "tok" };
		assert.equal(
			await verifyTurnstileToken(options, respondWith({ success: true })),
			true,
		);
		assert.equal(
			await verifyTurnstileToken(options, respondWith({ success: false })),
			false,
		);
		assert.equal(bodies[0], "secret=sec&response=tok");
	});

	it("fails closed when Cloudflare cannot be reached", async () => {
		assert.equal(
			await verifyTurnstileToken({ secret: "sec", token: "tok" }, async () => {
				throw new Error("offline");
			}),
			false,
		);
	});
});
