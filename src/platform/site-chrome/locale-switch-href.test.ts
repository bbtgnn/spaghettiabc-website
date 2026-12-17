import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	localeSwitchHref,
	type LookupTranslations,
} from "./locale-switch-href.ts";
import type { Locale } from "../i18n/ui";

function toLocaleHref(locale: Locale, path = "/"): string {
	const body = !path || path === "/" ? "" : path.replace(/^\//, "");
	if (locale === "en") return body ? `/${body}` : "/";
	return body ? `/it/${body}` : "/it/";
}

describe("localeSwitchHref", () => {
	it("returns currentPath when target equals current locale", async () => {
		const href = await localeSwitchHref({
			currentLocale: "en",
			targetLocale: "en",
			currentPath: "/experiences/polignano",
			lookupTranslations: async () => {
				throw new Error("should not look up");
			},
			toLocaleHref,
		});
		assert.equal(href, "/experiences/polignano");
	});

	it("uses paired slug via contentPublicPath when translations match", async () => {
		const lookupTranslations: LookupTranslations = async (
			collection,
			id,
		) => {
			assert.equal(collection, "tours");
			assert.equal(id, "tour-en");
			return {
				translations: [
					{ locale: "en", slug: "polignano" },
					{ locale: "it", slug: "polignano-it" },
				],
			};
		};

		const href = await localeSwitchHref({
			currentLocale: "en",
			targetLocale: "it",
			currentPath: "/experiences/polignano",
			content: { collection: "tours", id: "tour-en" },
			lookupTranslations,
			toLocaleHref,
		});
		assert.equal(href, "/it/experiences/polignano-it");
	});

	it("falls back to locale home when no paired row", async () => {
		const href = await localeSwitchHref({
			currentLocale: "en",
			targetLocale: "it",
			currentPath: "/training",
			content: { collection: "pages", id: "page-en" },
			lookupTranslations: async () => ({
				translations: [{ locale: "en", slug: "training" }],
			}),
			toLocaleHref,
		});
		assert.equal(href, "/it/");
	});

	it("falls back to locale home when lookup errors", async () => {
		const href = await localeSwitchHref({
			currentLocale: "it",
			targetLocale: "en",
			currentPath: "/it/experiences/x",
			content: { collection: "tours", id: "x" },
			lookupTranslations: async () => ({
				translations: [],
				error: new Error("boom"),
			}),
			toLocaleHref,
		});
		assert.equal(href, "/");
	});

	it("falls back to locale home when lookup throws", async () => {
		const href = await localeSwitchHref({
			currentLocale: "en",
			targetLocale: "it",
			currentPath: "/books/puglia",
			content: { collection: "libri", id: "book-1" },
			lookupTranslations: async () => {
				throw new Error("no group");
			},
			toLocaleHref,
		});
		assert.equal(href, "/it/");
	});

	it("falls back to locale home without content ref", async () => {
		const href = await localeSwitchHref({
			currentLocale: "en",
			targetLocale: "it",
			currentPath: "/",
			lookupTranslations: async () => {
				throw new Error("should not look up");
			},
			toLocaleHref,
		});
		assert.equal(href, "/it/");
	});

	it("maps libri empty public path through contentPublicPath then home", async () => {
		// libri path("") → "" — toLocaleHref("/",) still home; empty string is falsy path
		const href = await localeSwitchHref({
			currentLocale: "en",
			targetLocale: "it",
			currentPath: "/books/puglia",
			content: { collection: "libri", id: "book-en" },
			lookupTranslations: async () => ({
				translations: [{ locale: "it", slug: "" }],
			}),
			toLocaleHref,
		});
		// contentPublicPath("libri", "") → "" → toLocaleHref("it", "") → "/it/"
		assert.equal(href, "/it/");
	});
});
