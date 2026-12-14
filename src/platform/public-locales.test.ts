import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	PUBLIC_LOCALES,
	isPublicLocale,
	showPublicLocaleSwitcher,
} from "./public-locales.ts";

describe("publicLocales", () => {
	it("exposes only en while Italian is temporarily hidden", () => {
		assert.deepEqual([...PUBLIC_LOCALES], ["en"]);
		assert.equal(isPublicLocale("en"), true);
		assert.equal(isPublicLocale("it"), false);
		assert.equal(isPublicLocale(null), false);
		assert.equal(showPublicLocaleSwitcher(), false);
	});
});
