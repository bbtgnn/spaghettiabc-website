import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { splitContactPageContent } from "./index.ts";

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
