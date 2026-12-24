import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	blogCatalogPath,
	blogEntryPath,
	bookEntryPath,
	contactPath,
	contentPublicPath,
	entrySlug,
	legalPagePath,
	LEGAL_PAGE_SLUGS,
	recipeEntryPath,
	recipesCatalogPath,
	tourEntryPath,
	toursCatalogPath,
	trainingPath,
	TRAINING_PAGE_SLUG,
	PREFIXED_PAGE_LOCALES,
	RESERVED_ROOT_SEGMENTS,
} from "./public-routes.ts";

describe("entrySlug", () => {
	it("strips leading slashes and locale prefixes", () => {
		assert.equal(entrySlug("/it/polignano"), "polignano");
		assert.equal(entrySlug("en/en/x"), "x");
		assert.equal(entrySlug(null), "");
	});
});

describe("call-site path helpers", () => {
	it("builds catalog, entry, training, contact, and legal paths without hardcoded segments", () => {
		assert.equal(toursCatalogPath(), "experiences");
		assert.equal(tourEntryPath("polignano"), "experiences/polignano");
		assert.equal(tourEntryPath("/it/polignano"), "experiences/polignano");
		assert.equal(bookEntryPath("puglia"), "books/puglia");
		assert.equal(blogCatalogPath(), "blog");
		assert.equal(blogEntryPath("olive-oil-morning"), "blog/olive-oil-morning");
		assert.equal(blogEntryPath("/it/olive-oil-morning"), "blog/olive-oil-morning");
		assert.equal(recipesCatalogPath(), "recipes");
		assert.equal(recipeEntryPath("cavatelli"), "recipes/cavatelli");
		assert.equal(recipeEntryPath("/it/cavatelli"), "recipes/cavatelli");
		assert.equal(trainingPath(), TRAINING_PAGE_SLUG);
		assert.equal(trainingPath(), contentPublicPath("pages", "training"));
		assert.equal(contactPath(), "contact");
		assert.ok(RESERVED_ROOT_SEGMENTS.has(contactPath()));
		assert.deepEqual(
			[...LEGAL_PAGE_SLUGS],
			["privacy-policy", "cookies-policy", "terms-of-service"],
		);
		for (const slug of LEGAL_PAGE_SLUGS) {
			assert.equal(legalPagePath(slug), slug);
			assert.equal(legalPagePath(slug), contentPublicPath("pages", slug));
		}
	});

	it("keeps libri empty-slug fallthrough (no books hub)", () => {
		assert.equal(bookEntryPath(""), "");
		assert.equal(contentPublicPath("libri", null), "");
	});
});

describe("prefixed locale pages", () => {
	it("generates no prefixed folders while the site is EN-only", () => {
		assert.deepEqual([...PREFIXED_PAGE_LOCALES], []);
	});
});
