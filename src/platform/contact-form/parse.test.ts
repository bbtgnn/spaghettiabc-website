import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	CONTACT_HONEYPOT_FIELD,
	parseContactForm,
} from "./parse.ts";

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