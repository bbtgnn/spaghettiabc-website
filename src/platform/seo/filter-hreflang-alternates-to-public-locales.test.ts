import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { filterHreflangAlternatesToPublicLocales } from "./filter-hreflang-alternates-to-public-locales.ts";

describe("filterHreflangAlternatesToPublicLocales", () => {
	it("keeps public-locale and matching x-default; strips non-public hreflang", () => {
		const alternates = filterHreflangAlternatesToPublicLocales([
			{ hreflang: "en", href: "https://example.com/tours/a" },
			{ hreflang: "it", href: "https://example.com/it/tours/a" },
			{ hreflang: "x-default", href: "https://example.com/tours/a" },
		]);

		assert.deepEqual(
			alternates.map((a) => a.hreflang),
			["en", "x-default"],
		);
		assert.ok(alternates.every((a) => a.hreflang !== "it"));
		assert.ok(alternates.every((a) => !a.href.includes("/it/")));
	});

	it("drops x-default when it only pointed at a non-public locale", () => {
		const alternates = filterHreflangAlternatesToPublicLocales([
			{ hreflang: "it", href: "https://example.com/it/tours/a" },
			{ hreflang: "x-default", href: "https://example.com/it/tours/a" },
		]);

		assert.deepEqual(alternates, []);
	});
});
