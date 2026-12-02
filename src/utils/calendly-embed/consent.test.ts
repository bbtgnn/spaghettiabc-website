import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	alwaysAllowCalendlyEmbedBoot,
	CALENDLY_EMBED_CONSENT_COOKIE,
	CALENDLY_EMBED_CONSENT_DATASET,
	CALENDLY_EMBED_CONSENT_MAX_AGE_SEC,
	CALENDLY_EMBED_CONSENT_VALUE,
	calendlyEmbedConsentCookieSetOptions,
	calendlyEmbedConsentFromCookieHeader,
	cookieGatedCalendlyEmbedBoot,
	hasCalendlyEmbedConsent,
	safeConsentReturnPath,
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
});

describe("calendly-embed consent cookie", () => {
	it("grants only on exact consent value", () => {
		assert.equal(hasCalendlyEmbedConsent(CALENDLY_EMBED_CONSENT_VALUE), true);
		assert.equal(hasCalendlyEmbedConsent("0"), false);
		assert.equal(hasCalendlyEmbedConsent(""), false);
		assert.equal(hasCalendlyEmbedConsent(undefined), false);
	});

	it("parses Cookie header for the calendly grant", () => {
		assert.equal(
			calendlyEmbedConsentFromCookieHeader(
				`session=abc; ${CALENDLY_EMBED_CONSENT_COOKIE}=${CALENDLY_EMBED_CONSENT_VALUE}; other=1`,
			),
			true,
		);
		assert.equal(
			calendlyEmbedConsentFromCookieHeader(
				`${CALENDLY_EMBED_CONSENT_COOKIE}=0`,
			),
			false,
		);
		assert.equal(calendlyEmbedConsentFromCookieHeader(null), false);
	});

	it("cookie set options stay ≤6 months and httpOnly", () => {
		const opts = calendlyEmbedConsentCookieSetOptions(true);
		assert.equal(opts.maxAge, CALENDLY_EMBED_CONSENT_MAX_AGE_SEC);
		assert.ok(opts.maxAge <= 60 * 60 * 24 * 183);
		assert.equal(opts.httpOnly, true);
		assert.equal(opts.sameSite, "lax");
		assert.equal(opts.path, "/");
		assert.equal(opts.secure, true);
		assert.equal(calendlyEmbedConsentCookieSetOptions(false).secure, false);
	});
});

describe("safeConsentReturnPath", () => {
	it("keeps same-origin relative paths", () => {
		assert.equal(safeConsentReturnPath("/tours/foo"), "/tours/foo");
		assert.equal(safeConsentReturnPath("/it/tours/foo?x=1"), "/it/tours/foo?x=1");
	});

	it("rejects open redirects", () => {
		assert.equal(safeConsentReturnPath("//evil.test"), "/");
		assert.equal(safeConsentReturnPath("https://evil.test/"), "/");
		assert.equal(safeConsentReturnPath("/\\evil"), "/");
		assert.equal(safeConsentReturnPath("tours/foo"), "/");
		assert.equal(safeConsentReturnPath("/ok\nLocation: https://evil.test"), "/");
	});

	it("uses custom fallback when raw is empty", () => {
		assert.equal(safeConsentReturnPath(null, "/tours"), "/tours");
		assert.equal(safeConsentReturnPath("  ", "/tours"), "/tours");
	});
});
