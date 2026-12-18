import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	readTurnstileToken,
	TURNSTILE_RESPONSE_FIELD,
	verifyTurnstileToken,
} from "./turnstile.ts";

describe("readTurnstileToken", () => {
	it("reads and truncates the Turnstile response field", () => {
		const form = new FormData();
		form.set(TURNSTILE_RESPONSE_FIELD, "  tok  ");
		assert.equal(readTurnstileToken(form), "tok");
	});
});

describe("verifyTurnstileToken", () => {
	it("returns false when secret or token is empty", async () => {
		assert.equal(
			await verifyTurnstileToken({ secret: "", token: "x" }),
			false,
		);
		assert.equal(
			await verifyTurnstileToken({ secret: "s", token: "" }),
			false,
		);
	});

	it("posts siteverify and trusts success", async () => {
		const calls: { url: string; body: string }[] = [];
		const fetchImpl: typeof fetch = async (input, init) => {
			calls.push({
				url: String(input),
				body: String(init?.body ?? ""),
			});
			return new Response(JSON.stringify({ success: true }), { status: 200 });
		};
		assert.equal(
			await verifyTurnstileToken({
				secret: "sec",
				token: "tok",
				remoteIp: "1.2.3.4",
				fetchImpl,
			}),
			true,
		);
		assert.equal(calls.length, 1);
		assert.match(calls[0]!.url, /siteverify/);
		assert.match(calls[0]!.body, /secret=sec/);
		assert.match(calls[0]!.body, /response=tok/);
		assert.match(calls[0]!.body, /remoteip=1\.2\.3\.4/);
	});

	it("returns false when siteverify fails", async () => {
		const fetchImpl: typeof fetch = async () =>
			new Response(JSON.stringify({ success: false }), { status: 200 });
		assert.equal(
			await verifyTurnstileToken({
				secret: "sec",
				token: "tok",
				fetchImpl,
			}),
			false,
		);
	});
});
