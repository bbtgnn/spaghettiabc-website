import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	IMPOSTAZIONI_SITO_COLLECTION,
	IMPOSTAZIONI_SITO_SLUG,
	toSiteChromeGlobalsSource,
	type ImpostazioniSitoResult,
} from "./load.ts";

describe("impostazioni-sito constants", () => {
	it("keeps ADR-0001 collection and slug fixed", () => {
		assert.equal(IMPOSTAZIONI_SITO_COLLECTION, "site_globals");
		assert.equal(IMPOSTAZIONI_SITO_SLUG, "site");
	});
});

describe("toSiteChromeGlobalsSource", () => {
	it("projects entry data and cache hint for the chrome adapter", () => {
		const result = {
			entry: {
				data: {
					business_name: "Flavia Giordano",
					calendly_url: "https://calendly.com/site",
				},
			},
			isPreview: false,
			cacheHint: { tags: ["site_globals"] },
		} as ImpostazioniSitoResult;

		assert.deepEqual(toSiteChromeGlobalsSource(result), {
			data: result.entry?.data ?? null,
			cacheHint: { tags: ["site_globals"] },
		});
	});

	it("projects null data when the entry is missing", () => {
		assert.deepEqual(
			toSiteChromeGlobalsSource({
				entry: null,
				isPreview: false,
				cacheHint: { tags: ["site_globals"] },
			}),
			{
				data: null,
				cacheHint: { tags: ["site_globals"] },
			},
		);
	});
});
