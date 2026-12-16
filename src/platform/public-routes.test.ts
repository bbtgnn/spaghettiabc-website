import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	bookEntryPath,
	contentPublicPath,
	entrySlug,
	legalPagePath,
	LEGAL_PAGE_SLUGS,
	matchPublicContentPath,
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
	it("builds catalog, entry, training, and legal paths without hardcoded segments", () => {
		assert.equal(toursCatalogPath(), "tours");
		assert.equal(tourEntryPath("polignano"), "tours/polignano");
		assert.equal(tourEntryPath("/it/polignano"), "tours/polignano");
		assert.equal(bookEntryPath("puglia"), "books/puglia");
		assert.equal(trainingPath(), TRAINING_PAGE_SLUG);
		assert.equal(trainingPath(), contentPublicPath("pages", "training"));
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

describe("matchPublicContentPath", () => {
	it("matches entry routes and ignores catalogs/home/reserved", () => {
		assert.deepEqual(matchPublicContentPath("/tours/polignano/"), {
			collection: "tours",
			slug: "polignano",
		});
		assert.deepEqual(matchPublicContentPath("/books/puglia"), {
			collection: "libri",
			slug: "puglia",
		});
		assert.deepEqual(matchPublicContentPath("/training/"), {
			collection: "pages",
			slug: "training",
		});
		assert.equal(matchPublicContentPath("/"), null);
		assert.equal(matchPublicContentPath("/tours"), null);
		assert.equal(matchPublicContentPath("/tours/"), null);
		assert.equal(matchPublicContentPath("/api"), null);
	});
});
