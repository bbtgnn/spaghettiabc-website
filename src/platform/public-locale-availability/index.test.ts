import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Locale } from "../i18n/ui.ts";
import type { LookupTranslations } from "../site-chrome/locale-switch-href.ts";
import {
	PUBLIC_LOCALES,
	isPublicLocale,
	localeSwitcherPolicy,
	projectSitemapXml,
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

	describe("projectSitemapXml", () => {
		it("drops non-public <loc> rows and strips hreflang=it / non-public xhtml", () => {
			const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>https://example.com/tours/a</loc>
    <xhtml:link rel="alternate" hreflang="en" href="https://example.com/tours/a" />
    <xhtml:link rel="alternate" hreflang="it" href="https://example.com/it/tours/a" />
    <xhtml:link rel="alternate" hreflang="x-default" href="https://example.com/tours/a" />
  </url>
  <url>
    <loc>https://example.com/it/tours/a</loc>
    <xhtml:link rel="alternate" hreflang="en" href="https://example.com/tours/a" />
    <xhtml:link rel="alternate" hreflang="it" href="https://example.com/it/tours/a" />
    <xhtml:link rel="alternate" hreflang="x-default" href="https://example.com/tours/a" />
  </url>
  <url>
    <loc>https://example.com/tours/b</loc>
    <xhtml:link rel="alternate" hreflang="en" href="https://example.com/tours/b" />
    <xhtml:link rel="alternate" hreflang="x-default" href="https://example.com/tours/b" />
  </url>
</urlset>`;

			const projected = projectSitemapXml(xml);
			assert.equal(projected.includes("/it/"), false);
			assert.equal(projected.includes('hreflang="it"'), false);
			assert.equal(projected.includes("https://example.com/tours/a"), true);
			assert.equal(projected.includes("https://example.com/tours/b"), true);
			assert.equal(projected.includes('hreflang="en"'), true);
			assert.equal(projected.includes('hreflang="x-default"'), true);
			assert.equal((projected.match(/<url\b/g) ?? []).length, 2);
			assert.match(
				projected,
				/\n    <xhtml:link rel="alternate" hreflang="x-default"/,
			);
		});

		it("drops x-default when it only pointed at a non-public locale", () => {
			const xml = `<urlset>
  <url>
    <loc>https://example.com/tours/a</loc>
    <xhtml:link rel="alternate" hreflang="it" href="https://example.com/it/tours/a" />
    <xhtml:link rel="alternate" hreflang="x-default" href="https://example.com/it/tours/a" />
  </url>
</urlset>`;

			const projected = projectSitemapXml(xml);
			assert.equal(projected.includes('hreflang="it"'), false);
			assert.equal(projected.includes('hreflang="x-default"'), false);
			assert.equal(projected.includes("<loc>https://example.com/tours/a</loc>"), true);
		});

		it("leaves sitemapindex locs untouched", () => {
			const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>https://example.com/sitemap-tours.xml</loc>
  </sitemap>
</sitemapindex>`;
			assert.equal(projectSitemapXml(xml), xml);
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
