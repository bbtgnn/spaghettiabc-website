import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	CONTACT_EXPERIENCE_SLUG_FIELD,
	CONTACT_FIELD_MAX,
	CONTACT_HONEYPOT_FIELD,
} from "./form.ts";
import { parseContactForm } from "./parse.ts";

function form(entries: Record<string, string>): FormData {
	const fd = new FormData();
	for (const [key, value] of Object.entries(entries)) {
		fd.set(key, value);
	}
	return fd;
}

describe("parseContactForm", () => {
	it("accepts valid fields without topic", () => {
		const result = parseContactForm(
			form({
				name: "Ada Lovelace",
				email: "ada@example.org",
				message: "Hello there.",
			}),
		);
		assert.equal(result.ok, true);
		if (!result.ok) return;
		assert.equal(result.honeypotFilled, false);
		assert.equal(result.fields.name, "Ada Lovelace");
		assert.equal(result.fields.topic, null);
		assert.equal(result.fields.experienceSlug, null);
	});

	it("accepts optional experience attribution", () => {
		const result = parseContactForm(
			form({
				name: "Ada",
				email: "ada@example.org",
				message: "Book me in.",
				[CONTACT_EXPERIENCE_SLUG_FIELD]: "olive-oil-day",
			}),
		);
		assert.equal(result.ok, true);
		if (!result.ok) return;
		assert.equal(result.fields.experienceSlug, "olive-oil-day");
		assert.equal(result.fields.topic, null);
	});

	it("ignores topic when experience attribution is present", () => {
		const result = parseContactForm(
			form({
				name: "Ada",
				email: "ada@example.org",
				message: "Book me in.",
				topic: "press",
				[CONTACT_EXPERIENCE_SLUG_FIELD]: "olive-oil-day",
			}),
		);
		assert.equal(result.ok, true);
		if (!result.ok) return;
		assert.equal(result.fields.topic, null);
	});

	it("drops an experience slug with newlines", () => {
		const result = parseContactForm(
			form({
				name: "Ada",
				email: "ada@example.org",
				message: "Hi",
				[CONTACT_EXPERIENCE_SLUG_FIELD]: "bad\nslug",
			}),
		);
		assert.equal(result.ok, true);
		if (!result.ok) return;
		assert.equal(result.fields.experienceSlug, null);
	});

	it("accepts optional topic allowlist values", () => {
		const result = parseContactForm(
			form({
				name: "Test",
				email: "t@example.org",
				message: "Hi",
				topic: "press",
			}),
		);
		assert.equal(result.ok, true);
		if (!result.ok) return;
		assert.equal(result.fields.topic, "press");
	});

	it("counts a CRLF line break as one character, like maxlength", () => {
		const atLimit = "a\r\n".repeat(CONTACT_FIELD_MAX.message / 2 - 1) + "ab";
		const base = { name: "A", email: "a@b.co" };
		const result = parseContactForm(form({ ...base, message: atLimit }));
		assert.equal(result.ok, true);
		if (!result.ok) return;
		assert.equal(result.fields.message.length, CONTACT_FIELD_MAX.message);
		assert.equal(
			parseContactForm(form({ ...base, message: `${atLimit}c` })).ok,
			false,
		);
	});

	it("rejects invalid email and unknown topic", () => {
		assert.equal(
			parseContactForm(
				form({ name: "A", email: "not-an-email", message: "x" }),
			).ok,
			false,
		);
		assert.equal(
			parseContactForm(
				form({
					name: "A",
					email: "a@b.co",
					message: "x",
					topic: "spam",
				}),
			).ok,
			false,
		);
	});

	it("flags honeypot without validating other fields", () => {
		const result = parseContactForm(
			form({
				[CONTACT_HONEYPOT_FIELD]: "https://evil.test",
				name: "",
				email: "bad",
				message: "",
			}),
		);
		assert.equal(result.ok, true);
		if (!result.ok) return;
		assert.equal(result.honeypotFilled, true);
	});
});
