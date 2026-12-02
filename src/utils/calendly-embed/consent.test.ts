import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	alwaysAllowCalendlyEmbedBoot,
	CALENDLY_CONSENT_PURPOSE,
	CALENDLY_EMBED_CONSENT_DATASET,
	cookieGatedCalendlyEmbedBoot,
	hasCalendlyEmbedConsent,
	type CalendlyEmbedBootConsent,
} from "./consent.ts";

function hostWithConsent(granted: boolean): HTMLElement {
	const host = { dataset: {} as DOMStringMap } as unknown as HTMLElement;
	if (granted) {
		host.dataset[CALENDLY_EMBED_CONSENT_DATASET] = "1";
	}
	return host;
}

describe("calendly-embed boot consent", () => {
	it("always-allow adapter enhances every host", () => {
		assert.equal(alwaysAllowCalendlyEmbedBoot.mayEnhance(hostWithConsent(false)), true);
		assert.equal(alwaysAllowCalendlyEmbedBoot.mayEnhance(hostWithConsent(true)), true);
	});

	it("cookie-gated adapter enhances only hosts stamped after grant", () => {
		assert.equal(cookieGatedCalendlyEmbedBoot.mayEnhance(hostWithConsent(false)), false);
		assert.equal(cookieGatedCalendlyEmbedBoot.mayEnhance(hostWithConsent(true)), true);
	});

	it("deny adapter holds boot — seam accepts multiple adapters", () => {
		const denyAll: CalendlyEmbedBootConsent = {
			mayEnhance: () => false,
		};
		assert.equal(denyAll.mayEnhance(hostWithConsent(true)), false);
	});

	it("hasCalendlyEmbedConsent reads the shared gate purpose", () => {
		assert.equal(CALENDLY_CONSENT_PURPOSE, "calendly");
		assert.equal(hasCalendlyEmbedConsent("calendly"), true);
		assert.equal(hasCalendlyEmbedConsent(""), false);
		assert.equal(hasCalendlyEmbedConsent(undefined), false);
	});
});
