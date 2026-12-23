import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contactRedirectPath } from "./return-path.ts";

describe("contactRedirectPath", () => {
	it("returns to the page the form was on, with the outcome", () => {
		assert.equal(
			contactRedirectPath("/contact", "sent"),
			"/contact?status=sent#contact-form",
		);
		assert.equal(
			contactRedirectPath("/it/experiences/olive-oil-day?status=error", "invalid"),
			"/it/experiences/olive-oil-day?status=invalid#contact-form",
		);
	});

	it("never leaves the site", () => {
		for (const raw of [
			"https://evil.test/",
			"//evil.test",
			"/\t/evil.test",
			"/\\evil.test",
			"/.//evil.test",
			"javascript:alert(1)",
			"",
			undefined,
		]) {
			assert.equal(contactRedirectPath(raw, "sent"), "/?status=sent#contact-form");
		}
	});
});
