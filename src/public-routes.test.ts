import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	bookEntryPath,
	contentPublicPath,
	entrySlug,
	tourEntryPath,
	toursCatalogPath,
	trainingPath,
	TRAINING_PAGE_SLUG,
} from "./public-routes.ts";

describe("entrySlug", () => {
	it("strips leading slashes and locale prefixes", () => {
		assert.equal(entrySlug("/it/polignano"), "polignano");
		assert.equal(entrySlug("en/en/x"), "x");
		assert.equal(entrySlug(null), "");
	});
});

describe("call-site path helpers", () => {
	it("builds catalog, entry, and training paths without hardcoded segments", () => {
		assert.equal(toursCatalogPath(), "tours");
		assert.equal(tourEntryPath("polignano"), "tours/polignano");
		assert.equal(tourEntryPath("/it/polignano"), "tours/polignano");
		assert.equal(bookEntryPath("puglia"), "books/puglia");
		assert.equal(trainingPath(), TRAINING_PAGE_SLUG);
		assert.equal(trainingPath(), contentPublicPath("pages", "training"));
	});

	it("keeps libri empty-slug fallthrough (no books hub)", () => {
		assert.equal(bookEntryPath(""), "");
		assert.equal(contentPublicPath("libri", null), "");
	});
});
