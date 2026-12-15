import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	parseContactFormStatus,
	splitContactPageContent,
} from "./index.ts";

describe("splitContactPageContent", () => {
	it("keeps privacy prose out of the intro list", () => {
		const { intro, privacyProse } = splitContactPageContent([
			{
				_type: "editorial_prose",
				_key: "contact-en-intro",
				_version: 1,
				body: [],
			},
			{
				_type: "editorial_prose",
				_key: "contact-en-privacy-prose",
				_version: 1,
				body: [],
			},
		]);
		assert.equal(intro.length, 1);
		assert.equal(intro[0]?._key, "contact-en-intro");
		assert.equal(privacyProse?._key, "contact-en-privacy-prose");
	});
});

describe("parseContactFormStatus", () => {
	it("accepts only known status tokens", () => {
		assert.equal(parseContactFormStatus("sent"), "sent");
		assert.equal(parseContactFormStatus("error"), "error");
		assert.equal(parseContactFormStatus("invalid"), "invalid");
		assert.equal(parseContactFormStatus("oops"), null);
		assert.equal(parseContactFormStatus(null), null);
	});
});