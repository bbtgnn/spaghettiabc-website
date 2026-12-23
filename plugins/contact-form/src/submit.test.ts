import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EmailMessage } from "emdash";
import { fakeRateLimit } from "./rate-limit.fake.ts";
import {
	CONTACT_EXPERIENCE_SLUG_FIELD,
	CONTACT_HONEYPOT_FIELD,
	TURNSTILE_ACTION,
} from "./form.ts";
import { submitEnquiry, type EnquiryContext } from "./submit.ts";
import { TURNSTILE_RESPONSE_FIELD } from "./turnstile.ts";

const KEYS = { turnstileSiteKey: "site", turnstileSecret: "secret" };

type Entry = { slug: string; locale: string; data: Record<string, unknown> };

const site = (contact_email: unknown): Entry => ({
	slug: "site",
	locale: "en",
	data: { contact_email },
});

const tour = (slug: string, title: string, locale = "en"): Entry => ({
	slug,
	locale,
	data: { title },
});

function form(overrides: Record<string, string> = {}) {
	return new Map(
		Object.entries({
			name: "Ada",
			email: "ada@example.org",
			message: "Hello from the test suite",
			topic: "other",
			locale: "en",
			...overrides,
		}),
	);
}

function setup(
	options: {
		settings?: Record<string, string | Error>;
		globals?: Entry[];
		tours?: Entry[];
		siteverify?: unknown;
		/** `null`: no active provider. */
		send?: (() => Promise<void>) | null;
		overrides?: Partial<EnquiryContext>;
	} = {},
) {
	const sent: EmailMessage[] = [];
	const logged: string[] = [];
	const collections: Record<string, Entry[]> = {
		site_globals: options.globals ?? [site("inbox@example.org")],
		tours: options.tours ?? [],
	};
	const log = (message: string) => {
		logged.push(message);
	};
	const ctx = {
		settings: {
			get: async (key: string) => {
				const value = options.settings?.[key] ?? null;
				if (value instanceof Error) throw value;
				return value;
			},
		},
		content: {
			// One entry per page, so lookups that ignore the cursor fail.
			list: async (collection: string, { cursor }: { cursor?: string }) => {
				const index = Number(cursor ?? 0);
				const entries = collections[collection] ?? [];
				const more = index + 1 < entries.length;
				return {
					items: entries.slice(index, index + 1),
					hasMore: more,
					cursor: more ? String(index + 1) : undefined,
				};
			},
		},
		http: { fetch: async () => Response.json(options.siteverify) },
		email:
			options.send === null
				? undefined
				: {
						send: async (message: EmailMessage) => {
							await options.send?.();
							sent.push(message);
						},
					},
		log: { error: log, warn: log },
		rateLimit: fakeRateLimit().context,
		ip: "203.0.113.10",
		hostname: "example.test",
		...options.overrides,
	} as unknown as EnquiryContext;
	return { ctx, sent, logged };
}

const solved = {
	success: true,
	hostname: "example.test",
	action: TURNSTILE_ACTION,
};
const withToken = { [TURNSTILE_RESPONSE_FIELD]: "tok" };

describe("submitEnquiry", () => {
	it("sends to the Impostazioni sito inbox with the visitor as Reply-To", async () => {
		const { ctx, sent, logged } = setup();
		assert.equal(await submitEnquiry(ctx, form()), "sent");
		assert.equal(sent.length, 1);
		assert.equal(sent[0]?.to, "inbox@example.org");
		assert.equal(sent[0]?.replyTo, "ada@example.org");
		assert.deepEqual(logged, []);
	});

	it("reports sent without delivery when the honeypot is filled", async () => {
		const { ctx, sent } = setup();
		const status = await submitEnquiry(
			ctx,
			form({ [CONTACT_HONEYPOT_FIELD]: "http://spam.test" }),
		);
		assert.equal(status, "sent");
		assert.equal(sent.length, 0);
	});

	it("returns invalid for a bad parse", async () => {
		const { ctx, sent } = setup();
		assert.equal(await submitEnquiry(ctx, form({ email: "nope" })), "invalid");
		assert.equal(sent.length, 0);
	});

	it("stops the ninth enquiry from one visitor", async () => {
		const { ctx, sent } = setup();
		for (let i = 0; i < 8; i++) {
			assert.equal(await submitEnquiry(ctx, form()), "sent");
		}
		assert.equal(await submitEnquiry(ctx, form()), "error");
		assert.equal(sent.length, 8);
	});

	it("still delivers when the rate limit cannot be read", async () => {
		const { ctx, sent } = setup({
			overrides: { rateLimit: {} as EnquiryContext["rateLimit"] },
		});
		assert.equal(await submitEnquiry(ctx, form()), "sent");
		assert.equal(sent.length, 1);
	});

	it("delivers only with a verified token once the site key is set", async () => {
		for (const [siteverify, fields, status] of [
			[solved, withToken, "sent"],
			[solved, {}, "unverified"],
			[{ success: false }, withToken, "unverified"],
			[{ ...solved, hostname: "evil.test" }, withToken, "unverified"],
		] as const) {
			const { ctx, sent } = setup({ settings: KEYS, siteverify });
			assert.equal(await submitEnquiry(ctx, form(fields)), status);
			assert.equal(sent.length, status === "sent" ? 1 : 0);
		}
	});

	it("takes the experience title from the CMS, in the form's language", async () => {
		const tours = [
			tour("wine-day", "Wine day"),
			tour("olive-oil-day", "Giornata dell'olio", "it"),
			tour("olive-oil-day", "Olive oil day"),
		];
		for (const [slug, locale, title] of [
			["olive-oil-day", "en", "Olive oil day"],
			["olive-oil-day", "it", "Giornata dell'olio"],
			["wine-day", "it", "Wine day"],
			["no-such-experience", "en", "General"],
		] as const) {
			const { ctx, sent } = setup({ tours });
			const status = await submitEnquiry(
				ctx,
				form({
					[CONTACT_EXPERIENCE_SLUG_FIELD]: slug,
					experience_title: "Forged",
					locale,
				}),
			);
			assert.equal(status, "sent");
			assert.equal(sent[0]?.subject, `[Spaghetti ABC] Contact — ${title}`);
			assert.doesNotMatch(sent[0]?.text ?? "", /Forged/);
		}
	});

	it("logs why an enquiry was not delivered, without visitor data", async () => {
		const failWith = (error: Error) => async () => {
			throw error;
		};
		const refused = Object.assign(new Error("ada@example.org refused"), {
			code: "E_DELIVERY_FAILED",
		});
		const noSecret = "turnstile secret missing or unreadable";
		for (const [options, status, cause] of [
			[{ send: failWith(refused) }, "error", "send failed E_DELIVERY_FAILED"],
			[
				{ send: failWith(new Error("Hook timeout after 5000ms")) },
				"unconfirmed",
				"provider timeout, delivery unconfirmed",
			],
			[{ send: null }, "error", "no email provider"],
			[{ globals: [site("hello@example.com")] }, "error", "inbox placeholder"],
			[{ globals: [] }, "error", "inbox missing"],
			[{ settings: { turnstileSiteKey: "site" } }, "error", noSecret],
			[
				{ settings: { ...KEYS, turnstileSecret: new Error("key gone") } },
				"error",
				noSecret,
			],
			[
				{
					settings: KEYS,
					siteverify: { success: false, "error-codes": ["invalid-input-secret"] },
				},
				"unverified",
				"turnstile invalid-input-secret",
			],
			[
				{
					settings: KEYS,
					siteverify: { success: false, "error-codes": ["timeout-or-duplicate"] },
				},
				"unverified",
				null,
			],
		] as const) {
			const { ctx, sent, logged } = setup(options as Parameters<typeof setup>[0]);
			assert.equal(await submitEnquiry(ctx, form(withToken)), status);
			assert.equal(sent.length, 0);
			assert.deepEqual(logged, cause ? [`enquiry not delivered: ${cause}`] : []);
		}
	});
});
