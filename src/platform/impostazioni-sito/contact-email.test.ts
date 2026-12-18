import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	contactMailtoHref,
	isPlaceholderContactEmail,
	resolveContactInbox,
	SEED_PLACEHOLDER_CONTACT_EMAIL,
} from "./contact-email.ts";

describe("resolveContactInbox", () => {
	it("accepts a real inbox", () => {
		assert.deepEqual(resolveContactInbox("  flavia@example.org "), {
			ok: true,
			to: "flavia@example.org",
		});
	});

	it("rejects missing and seed placeholder", () => {
		assert.deepEqual(resolveContactInbox(null), {
			ok: false,
			reason: "missing",
		});
		assert.deepEqual(resolveContactInbox("  "), {
			ok: false,
			reason: "missing",
		});
		assert.deepEqual(resolveContactInbox(SEED_PLACEHOLDER_CONTACT_EMAIL), {
			ok: false,
			reason: "placeholder",
		});
		assert.equal(isPlaceholderContactEmail("Hello@Example.com"), true);
	});
});

describe("contactMailtoHref", () => {
	it("builds mailto only for a deliverable inbox", () => {
		assert.equal(
			contactMailtoHref("  flavia@example.org "),
			"mailto:flavia@example.org",
		);
		assert.equal(contactMailtoHref(null), null);
		assert.equal(contactMailtoHref(SEED_PLACEHOLDER_CONTACT_EMAIL), null);
	});
});
