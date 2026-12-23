import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	contactRedirectUrl,
	localeFromReturnPath,
	parseContactSubmitStatus,
} from "./return-path.ts";

describe("parseContactSubmitStatus", () => {
	it("accepts only known status tokens", () => {
		assert.equal(parseContactSubmitStatus("sent"), "sent");
		assert.equal(parseContactSubmitStatus("error"), "error");
		assert.equal(parseContactSubmitStatus("invalid"), "invalid");
		assert.equal(parseContactSubmitStatus("unverified"), "unverified");
		assert.equal(parseContactSubmitStatus("oops"), null);
		assert.equal(parseContactSubmitStatus(null), null);
	});
});

describe("localeFromReturnPath", () => {
	it("detects IT prefix", () => {
		assert.equal(localeFromReturnPath("/it/contact"), "it");
		assert.equal(localeFromReturnPath("/contact"), "en");
	});
});

describe("contactRedirectUrl", () => {
	it("appends status on safe return paths", () => {
		assert.equal(
			contactRedirectUrl("/contact", "en", "sent"),
			"/contact?status=sent#contact-form",
		);
		assert.equal(
			contactRedirectUrl("/it/contact", "it", "invalid"),
			"/it/contact?status=invalid#contact-form",
		);
		assert.equal(
			contactRedirectUrl("/experiences/olive-oil-day", "en", "sent"),
			"/experiences/olive-oil-day?status=sent#contact-form",
		);
		assert.equal(
			contactRedirectUrl("/it/experiences/olive-oil-day", "it", "error"),
			"/it/experiences/olive-oil-day?status=error#contact-form",
		);
	});

	it("rejects open redirects", () => {
		assert.equal(
			contactRedirectUrl("https://evil.test/", "en", "error"),
			"/contact?status=error#contact-form",
		);
		assert.equal(
			contactRedirectUrl("//evil.test", "en", "sent"),
			"/contact?status=sent#contact-form",
		);
		assert.equal(
			contactRedirectUrl("/.//evil.test", "en", "sent"),
			"/contact?status=sent#contact-form",
		);
	});
});