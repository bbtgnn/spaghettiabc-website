import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Locale } from "../i18n/ui.ts";
import { hiddenLocaleRedirectTarget } from "./hidden-locale-redirect-target.ts";
import type { LookupTranslations } from "./locale-switch-href.ts";

function toLocaleHref(locale: Locale, path = "/"): string {
	const body = !path || path === "/" ? "" : path.replace(/^\//, "");
	if (locale === "en") return body ? `/${body}` : "/";
	return body ? `/it/${body}` : "/it/";
}

describe("hiddenLocaleRedirectTarget", () => {
	it("falls back to EN home for catalog and locale root", async () => {
		for (const restPath of ["/", "/tours", "/tours/"]) {
			const href = await hiddenLocaleRedirectTarget({
				pathname: `/it${restPath === "/" ? "/" : restPath}`,
				restPath,
				currentLocale: "it",
				targetLocale: "en",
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

		const href = await hiddenLocaleRedirectTarget({
			pathname: "/it/tours/tour-enogastronomico-polignano/",
			restPath: "/tours/tour-enogastronomico-polignano/",
			currentLocale: "it",
			targetLocale: "en",
			resolveEntryId: async (collection, slug, locale) => {
				assert.equal(collection, "tours");
				assert.equal(slug, "tour-enogastronomico-polignano");
				assert.equal(locale, "it");
				return "tour-it-id";
			},
			lookupTranslations,
			toLocaleHref,
		});
		assert.equal(href, "/tours/polignano-food-tour");
	});

	it("pairs pages entry (training) to EN path", async () => {
		const href = await hiddenLocaleRedirectTarget({
			pathname: "/it/training/",
			restPath: "/training/",
			currentLocale: "it",
			targetLocale: "en",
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
		const href = await hiddenLocaleRedirectTarget({
			pathname: "/it/tours/missing/",
			restPath: "/tours/missing/",
			currentLocale: "it",
			targetLocale: "en",
			resolveEntryId: async () => null,
			lookupTranslations: async () => {
				throw new Error("should not look up");
			},
			toLocaleHref,
		});
		assert.equal(href, "/");
	});
});
