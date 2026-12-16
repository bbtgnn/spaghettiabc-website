import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { filterSitemapEntriesToPublicLocales } from "./filter-sitemap-entries-to-public-locales.ts";

describe("filterSitemapEntriesToPublicLocales", () => {
	it("keeps public-locale rows and strips non-public locs and hreflang siblings", () => {
		const entries = [
			{ id: "en-1", locale: "en", loc: "https://example.com/tours/a" },
			{ id: "it-1", locale: "it", loc: "https://example.com/it/tours/a" },
			{ id: "en-2", locale: "en", loc: "https://example.com/tours/b" },
		];

		const publicEntries = filterSitemapEntriesToPublicLocales(entries);
		assert.deepEqual(
			publicEntries.map((e) => e.locale),
			["en", "en"],
		);
		assert.ok(publicEntries.every((e) => !e.loc.includes("/it/")));

		const alternates = filterSitemapEntriesToPublicLocales([
			{ locale: "en", hreflang: "en", href: "https://example.com/tours/a" },
			{ locale: "it", hreflang: "it", href: "https://example.com/it/tours/a" },
		]);
		assert.deepEqual(
			alternates.map((a) => a.hreflang),
			["en"],
		);
		assert.ok(alternates.every((a) => a.hreflang !== "it"));
		assert.ok(alternates.every((a) => !a.href.includes("/it/")));
	});
});
