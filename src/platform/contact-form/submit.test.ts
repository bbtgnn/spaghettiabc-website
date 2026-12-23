import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CONTACT_EXPERIENCE_SLUG_FIELD, CONTACT_HONEYPOT_FIELD } from "./parse.ts";
import { resetContactRateLimitForTests } from "./rate-limit.ts";
import { submitContactEnquiry } from "./submit.ts";
import type { ContactMailPayload, ContactMailTransport } from "./transport.ts";
import { TURNSTILE_RESPONSE_FIELD } from "./turnstile.ts";

function validForm(overrides?: Record<string, string>): FormData {
	const form = new FormData();
	form.set("name", "Ada");
	form.set("email", "ada@example.org");
	form.set("message", "Hello from the test suite");
	form.set("topic", "other");
	if (overrides) {
		for (const [key, value] of Object.entries(overrides)) {
			form.set(key, value);
		}
	}
	return form;
}

function requestWithIp(ip = "203.0.113.10"): Request {
	return new Request("https://example.test/api/contact", {
		method: "POST",
		headers: { "CF-Connecting-IP": ip },
	});
}

function recordingTransport(
	result: { ok: true } | { ok: false; reason: "not_configured" | "send_failed" } = {
		ok: true,
	},
): { transport: ContactMailTransport; payloads: ContactMailPayload[] } {
	const payloads: ContactMailPayload[] = [];
	return {
		payloads,
		transport: {
			async send(payload) {
				payloads.push(payload);
				return result;
			},
		},
	};
}

describe("submitContactEnquiry", () => {
	it("sends on the happy path", async () => {
		resetContactRateLimitForTests();
		const { transport, payloads } = recordingTransport();
		const status = await submitContactEnquiry(
			{
				form: validForm(),
				request: requestWithIp(),
				locale: "en",
			},
			{
				workerEnv: null,
				loadInbox: async () => ({ ok: true, to: "inbox@example.org" }),
				createTransport: () => transport,
			},
		);
		assert.equal(status, "sent");
		assert.equal(payloads.length, 1);
		assert.equal(payloads[0]?.to, "inbox@example.org");
		assert.equal(payloads[0]?.replyTo, "ada@example.org");
	});

	it("returns sent without delivery when honeypot is filled", async () => {
		resetContactRateLimitForTests();
		let inboxCalls = 0;
		let sendCalls = 0;
		const status = await submitContactEnquiry(
			{
				form: validForm({ [CONTACT_HONEYPOT_FIELD]: "http://spam.test" }),
				request: requestWithIp(),
				locale: "en",
			},
			{
				loadInbox: async () => {
					inboxCalls += 1;
					return { ok: true, to: "inbox@example.org" };
				},
				createTransport: () => ({
					async send() {
						sendCalls += 1;
						return { ok: true };
					},
				}),
			},
		);
		assert.equal(status, "sent");
		assert.equal(inboxCalls, 0);
		assert.equal(sendCalls, 0);
	});

	it("returns invalid for a bad parse", async () => {
		resetContactRateLimitForTests();
		const status = await submitContactEnquiry(
			{
				form: validForm({ email: "not-an-email" }),
				request: requestWithIp(),
				locale: "en",
			},
			{
				loadInbox: async () => ({ ok: true, to: "inbox@example.org" }),
				createTransport: () => recordingTransport().transport,
			},
		);
		assert.equal(status, "invalid");
	});

	it("returns error when rate-limited", async () => {
		resetContactRateLimitForTests();
		const status = await submitContactEnquiry(
			{
				form: validForm(),
				request: requestWithIp(),
				locale: "en",
			},
			{
				allowSubmission: async () => false,
				workerEnv: null,
				loadInbox: async () => ({ ok: true, to: "inbox@example.org" }),
				createTransport: () => recordingTransport().transport,
			},
		);
		assert.equal(status, "error");
	});

	it("delivers only with a verified Turnstile token once configured", async () => {
		const keys = { TURNSTILE_SITE_KEY: "site", TURNSTILE_SECRET_KEY: "secret" };
		const cases = [
			{ env: keys, token: "good", status: "sent", delivered: 1 },
			{ env: keys, token: "bad", status: "unverified", delivered: 0 },
			{ env: keys, token: null, status: "unverified", delivered: 0 },
			{
				env: { TURNSTILE_SITE_KEY: "site" },
				token: "good",
				status: "error",
				delivered: 0,
			},
		] as const;
		for (const { env, token, status: expected, delivered } of cases) {
			resetContactRateLimitForTests();
			const { transport, payloads } = recordingTransport();
			const status = await submitContactEnquiry(
				{
					form: validForm(token ? { [TURNSTILE_RESPONSE_FIELD]: token } : {}),
					request: requestWithIp(),
					locale: "en",
				},
				{
					workerEnv: env,
					verifyTurnstile: async (options) =>
						options.secret === "secret" && options.token === "good",
					loadInbox: async () => ({ ok: true, to: "inbox@example.org" }),
					createTransport: () => transport,
				},
			);
			assert.equal(status, expected);
			assert.equal(payloads.length, delivered);
		}
	});

	it("returns error when inbox is unavailable", async () => {
		resetContactRateLimitForTests();
		const status = await submitContactEnquiry(
			{
				form: validForm(),
				request: requestWithIp(),
				locale: "en",
			},
			{
				workerEnv: null,
				loadInbox: async () => ({ ok: false, reason: "placeholder" }),
				createTransport: () => recordingTransport().transport,
			},
		);
		assert.equal(status, "error");
	});

	it("takes the experience title from the CMS, not the form", async () => {
		for (const [slug, subject] of [
			["olive-oil-day", "[Spaghetti ABC] Contact — Olive oil day"],
			["no-such-experience", "[Spaghetti ABC] Contact — General"],
		] as const) {
			resetContactRateLimitForTests();
			const { transport, payloads } = recordingTransport();
			const status = await submitContactEnquiry(
				{
					form: validForm({
						[CONTACT_EXPERIENCE_SLUG_FIELD]: slug,
						experience_title: "Forged subject",
					}),
					request: requestWithIp(),
					locale: "en",
				},
				{
					workerEnv: null,
					loadInbox: async () => ({ ok: true, to: "inbox@example.org" }),
					loadExperience: async (requested) =>
						requested === "olive-oil-day"
							? { slug: requested, title: "Olive oil day" }
							: null,
					createTransport: () => transport,
				},
			);
			assert.equal(status, "sent");
			assert.equal(payloads[0]?.subject, subject);
			assert.doesNotMatch(payloads[0]?.text ?? "", /Forged/);
		}
	});

	it("returns error when transport send fails", async () => {
		resetContactRateLimitForTests();
		const status = await submitContactEnquiry(
			{
				form: validForm(),
				request: requestWithIp(),
				locale: "en",
			},
			{
				workerEnv: null,
				loadInbox: async () => ({ ok: true, to: "inbox@example.org" }),
				createTransport: () =>
					recordingTransport({ ok: false, reason: "send_failed" }).transport,
			},
		);
		assert.equal(status, "error");
	});

	it("fails closed on a Worker without a sending identity", async () => {
		const originalInfo = console.info;
		const logged: unknown[][] = [];
		console.info = (...args: unknown[]) => {
			logged.push(args);
		};
		try {
			const status = await submitContactEnquiry(
				{ form: validForm(), request: requestWithIp(), locale: "en" },
				{
					workerEnv: {
						SESSION: { get: async () => null, put: async () => {} },
						EMAIL: { send: async () => ({ messageId: "unused" }) },
					},
					loadInbox: async () => ({ ok: true, to: "inbox@example.org" }),
				},
			);
			assert.equal(status, "error");
			assert.equal(logged.length, 0);
		} finally {
			console.info = originalInfo;
		}
	});

	it("sends through the Worker binding and rate-limits in SESSION", async () => {
		const sent: { to: string; from: string; replyTo?: string }[] = [];
		const keys: string[] = [];
		const status = await submitContactEnquiry(
			{ form: validForm(), request: requestWithIp(), locale: "en" },
			{
				workerEnv: {
					CONTACT_SENDING_IDENTITY: "site@example.org",
					SESSION: {
						get: async () => null,
						put: async (key) => {
							keys.push(key);
						},
					},
					EMAIL: {
						send: async (message) => {
							sent.push(message);
							return { messageId: "1" };
						},
					},
				},
				loadInbox: async () => ({ ok: true, to: "inbox@example.org" }),
			},
		);
		assert.equal(status, "sent");
		assert.deepEqual(keys, ["contact-rl:cf:203.0.113.10"]);
		assert.equal(sent.length, 1);
		assert.equal(sent[0]?.to, "inbox@example.org");
		assert.equal(sent[0]?.from, "site@example.org");
		assert.equal(sent[0]?.replyTo, "ada@example.org");
	});
});
