import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Locale } from "../i18n/ui.ts";
import type { LookupTranslations } from "../site-chrome/locale-switch-href.ts";
import {
	PUBLIC_LOCALES,
	isPublicLocale,
	localeSwitcherPolicy,
	projectHreflangAlternates,
	projectSitemapEntries,
	redirectTarget,
} from "./index.ts";

function toLocaleHref(locale: Locale, path = "/"): string {
	const body = !path || path === "/" ? "" : path.replace(/^\//, "");
	if (locale === "en") return body ? `/${body}` : "/";
	return body ? `/it/${body}` : "/it/";
}

describe("publicLocaleAvailability", () => {
	describe("allowlist", () => {
		it("exposes only en while Italian is temporarily hidden", () => {
			assert.deepEqual([...PUBLIC_LOCALES], ["en"]);
			assert.equal(isPublicLocale("en"), true);
			assert.equal(isPublicLocale("it"), false);
			assert.equal(isPublicLocale(null), false);
			assert.deepEqual(localeSwitcherPolicy(), { kind: "omit" });
		});
	});

	describe("projectSitemapEntries", () => {
		it("keeps public-locale rows and strips non-public locs and hreflang siblings", () => {
			const entries = [
				{ id: "en-1", locale: "en", loc: "https://example.com/tours/a" },
				{ id: "it-1", locale: "it", loc: "https://example.com/it/tours/a" },
				{ id: "en-2", locale: "en", loc: "https://example.com/tours/b" },
			];

			const publicEntries = projectSitemapEntries(entries);
			assert.deepEqual(
				publicEntries.map((e) => e.locale),
				["en", "en"],
			);
			assert.ok(publicEntries.every((e) => !e.loc.includes("/it/")));

			const alternates = projectSitemapEntries([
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

	describe("projectHreflangAlternates", () => {
		it("keeps public-locale and matching x-default; strips non-public hreflang", () => {
			const alternates = projectHreflangAlternates([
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
			const alternates = projectHreflangAlternates([
				{ hreflang: "it", href: "https://example.com/it/tours/a" },
				{ hreflang: "x-default", href: "https://example.com/it/tours/a" },
			]);

			assert.deepEqual(alternates, []);
		});
	});

	describe("redirectTarget", () => {
		it("passes through paths without a locale prefix and public locales", async () => {
			const unused = {
				resolveEntryId: async () => {
					throw new Error("unused");
				},
				lookupTranslations: async () => {
					throw new Error("unused");
				},
				toLocaleHref,
			};
			assert.equal(await redirectTarget("/", unused), null);
			assert.equal(await redirectTarget("/tours/foo", unused), null);
			// EN is public — pass even with a prefix
			assert.equal(await redirectTarget("/en/tours/foo", unused), null);
		});

		it("redirects unknown two-letter roots to EN home", async () => {
			assert.equal(
				await redirectTarget("/fr/whatever", {
					resolveEntryId: async () => {
						throw new Error("unused");
					},
					lookupTranslations: async () => {
						throw new Error("unused");
					},
					toLocaleHref,
				}),
				"/",
			);
		});

		it("falls back to EN home for catalog and locale root", async () => {
			for (const pathname of ["/it/", "/it/tours", "/it/tours/"]) {
				const href = await redirectTarget(pathname, {
					resolveEntryId: async () => {
						throw new Error("should not resolve");
					},
					lookupTranslations: async () => {
						throw new Error("should not look up");
					},
					toLocaleHref,
				});
				assert.equal(href, "/");
			}
		});

		it("pairs tour entry slug to EN public path", async () => {
			const lookupTranslations: LookupTranslations = async (
				collection,
				id,
			) => {
				assert.equal(collection, "tours");
				assert.equal(id, "tour-it-id");
				return {
					translations: [
						{ locale: "en", slug: "polignano-food-tour" },
						{ locale: "it", slug: "tour-enogastronomico-polignano" },
					],
				};
			};

			const href = await redirectTarget(
				"/it/tours/tour-enogastronomico-polignano/",
				{
					resolveEntryId: async (collection, slug, locale) => {
						assert.equal(collection, "tours");
						assert.equal(slug, "tour-enogastronomico-polignano");
						assert.equal(locale, "it");
						return "tour-it-id";
					},
					lookupTranslations,
					toLocaleHref,
				},
			);
			assert.equal(href, "/tours/polignano-food-tour");
		});

		it("pairs pages entry (training) to EN path", async () => {
			const href = await redirectTarget("/it/training/", {
				resolveEntryId: async () => "page-it-id",
				lookupTranslations: async () => ({
					translations: [
						{ locale: "en", slug: "training" },
						{ locale: "it", slug: "training" },
					],
				}),
				toLocaleHref,
			});
			assert.equal(href, "/training");
		});

		it("falls back to EN home when entry resolve misses", async () => {
			const href = await redirectTarget("/it/tours/missing/", {
				resolveEntryId: async () => null,
				lookupTranslations: async () => {
					throw new Error("should not look up");
				},
				toLocaleHref,
			});
			assert.equal(href, "/");
		});
	});
});
