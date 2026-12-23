import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { TURNSTILE_ACTION } from "./form.ts";
import {
	readTurnstileToken,
	TURNSTILE_RESPONSE_FIELD,
	TURNSTILE_TEST_KEYS,
	verifyTurnstileToken,
} from "./turnstile.ts";

function formWithToken(token: string): FormData {
	const form = new FormData();
	form.set(TURNSTILE_RESPONSE_FIELD, token);
	return form;
}

describe("readTurnstileToken", () => {
	it("rejects missing and oversized tokens", () => {
		assert.equal(readTurnstileToken(new FormData()), null);
		assert.equal(readTurnstileToken(formWithToken("")), null);
		assert.equal(readTurnstileToken(formWithToken("x".repeat(2049))), null);
		assert.equal(readTurnstileToken(formWithToken("tok")), "tok");
	});
});

describe("verifyTurnstileToken", () => {
	const options = { secret: "sec", token: "tok", hostname: "site.test" };
	const solvedHere = {
		success: true,
		hostname: "site.test",
		action: TURNSTILE_ACTION,
	};
	const respondWith =
		(payload: unknown) =>
		async () =>
			Response.json(payload);

	it("sends the secret and token", async () => {
		const bodies: string[] = [];
		const check = await verifyTurnstileToken(options, async (_input, init) => {
			bodies.push(String(init?.body));
			return Response.json(solvedHere);
		});
		assert.deepEqual(check, { ok: true });
		assert.deepEqual(bodies, ["secret=sec&response=tok"]);
	});

	it("refuses a token solved on another host or for another form", async () => {
		for (const [payload, fault] of [
			[{ ...solvedHere, hostname: "evil.test" }, "hostname-mismatch"],
			[{ ...solvedHere, action: "login" }, "action-mismatch"],
			[{ success: true, hostname: "site.test" }, "action-mismatch"],
		] as const) {
			assert.deepEqual(
				await verifyTurnstileToken(options, respondWith(payload)),
				{ ok: false, fault },
			);
		}
	});

	it("reports a fault only when the refusal is not about the token", async () => {
		for (const [codes, fault] of [
			[["timeout-or-duplicate"], null],
			[["invalid-input-response"], null],
			[["invalid-input-secret"], "invalid-input-secret"],
			[undefined, null],
		] as const) {
			assert.deepEqual(
				await verifyTurnstileToken(
					options,
					respondWith({ success: false, "error-codes": codes }),
				),
				{ ok: false, fault },
			);
		}
	});

	it("accepts the dummy response of Cloudflare's test secrets only for them", async () => {
		const dummy = respondWith({ success: true, hostname: "example.com" });
		const { secret } = TURNSTILE_TEST_KEYS;
		assert.deepEqual(
			await verifyTurnstileToken({ ...options, secret }, dummy),
			{ ok: true },
		);
		assert.deepEqual(await verifyTurnstileToken(options, dummy), {
			ok: false,
			fault: "hostname-mismatch",
		});
	});

	it("fails closed when Cloudflare cannot be reached", async () => {
		assert.deepEqual(
			await verifyTurnstileToken(options, async () => {
				throw new Error("offline");
			}),
			{ ok: false, fault: "unreachable" },
		);
	});
});
