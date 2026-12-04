import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	CALENDLY_CONSENT_PURPOSE,
	CALENDLY_EMBED_CONSENT_DATASET,
	PRENOTAZIONE_BOOKING_ANCHOR,
} from "./consent.ts";

describe("calendly-embed consent markers", () => {
	it("exports the Consent Gate purpose, SSR/client dataset key, and booking anchor", () => {
		assert.equal(CALENDLY_CONSENT_PURPOSE, "calendly");
		assert.equal(CALENDLY_EMBED_CONSENT_DATASET, "calendlyConsent");
		assert.equal(PRENOTAZIONE_BOOKING_ANCHOR, "prenota-calendly");
	});
});
