import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	IMPOSTAZIONI_SITO_COLLECTION,
	IMPOSTAZIONI_SITO_SLUG,
} from "./load.ts";

describe("impostazioni-sito constants", () => {
	it("keeps ADR-0001 collection and slug fixed", () => {
		assert.equal(IMPOSTAZIONI_SITO_COLLECTION, "site_globals");
		assert.equal(IMPOSTAZIONI_SITO_SLUG, "site");
	});
});
