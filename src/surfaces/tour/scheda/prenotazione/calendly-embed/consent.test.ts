import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	CALENDLY_CONSENT_PURPOSE,
	CALENDLY_EMBED_CONSENT_DATASET,
} from "./consent.ts";

describe("calendly-embed consent markers", () => {
	it("exports the Consent Gate purpose and SSR/client dataset key", () => {
		assert.equal(CALENDLY_CONSENT_PURPOSE, "calendly");
		assert.equal(CALENDLY_EMBED_CONSENT_DATASET, "calendlyConsent");
	});
});
