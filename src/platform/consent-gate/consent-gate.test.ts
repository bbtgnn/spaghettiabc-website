import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	CONSENT_COOKIE,
	CONSENT_MAX_AGE_SEC,
	consentCookieOptions,
	consentGrantsFromCookieHeader,
	encodeConsentGrants,
	grantConsentPurpose,
	hasConsentGrant,
	isConsentPurpose,
	parseConsentGrants,
	safeConsentReturnPath,
} from "./index.ts";

describe("consent purpose allowlist", () => {
	it("accepts known purposes only", () => {
		assert.equal(isConsentPurpose("calendly"), true);
		assert.equal(isConsentPurpose("turnstile"), true);
		assert.equal(isConsentPurpose("youtube"), false);
		assert.equal(isConsentPurpose(""), false);
		assert.equal(isConsentPurpose(undefined), false);
	});
});

describe("consent grants cookie", () => {
	it("parses and encodes sorted purpose tokens", () => {
		assert.deepEqual([...parseConsentGrants("calendly")], ["calendly"]);
		assert.deepEqual([...parseConsentGrants("")], []);
		assert.deepEqual([...parseConsentGrants(undefined)], []);
		assert.deepEqual([...parseConsentGrants("evil.calendly")], ["calendly"]);
		assert.equal(encodeConsentGrants(["calendly"]), "calendly");
		assert.equal(encodeConsentGrants(new Set(["calendly"])), "calendly");
	});

	it("hasConsentGrant checks one purpose", () => {
		assert.equal(hasConsentGrant("calendly", "calendly"), true);
		assert.equal(hasConsentGrant("", "calendly"), false);
		assert.equal(hasConsentGrant(undefined, "calendly"), false);
	});

	it("grantConsentPurpose is idempotent", () => {
		assert.equal(grantConsentPurpose(undefined, "calendly"), "calendly");
		assert.equal(grantConsentPurpose("calendly", "calendly"), "calendly");
	});

	it("parses Cookie header for the shared grant", () => {
		assert.deepEqual(
			[...consentGrantsFromCookieHeader(
				`session=abc; ${CONSENT_COOKIE}=calendly; other=1`,
			)],
			["calendly"],
		);
		assert.deepEqual(
			[...consentGrantsFromCookieHeader(`${CONSENT_COOKIE}=0`)],
			[],
		);
		assert.deepEqual([...consentGrantsFromCookieHeader(null)], []);
	});

	it("cookie options for grant stay ≤6 months and httpOnly", () => {
		const opts = consentCookieOptions(true, CONSENT_MAX_AGE_SEC);
		assert.equal(opts.maxAge, CONSENT_MAX_AGE_SEC);
		assert.ok(opts.maxAge <= 60 * 60 * 24 * 183);
		assert.equal(opts.httpOnly, true);
		assert.equal(opts.sameSite, "lax");
		assert.equal(opts.path, "/");
		assert.equal(opts.secure, true);
		assert.equal(consentCookieOptions(false, CONSENT_MAX_AGE_SEC).secure, false);
	});

	it("cookie options for clear expire immediately", () => {
		const opts = consentCookieOptions(true, 0);
		assert.equal(opts.maxAge, 0);
		assert.equal(opts.httpOnly, true);
		assert.equal(opts.path, "/");
		assert.equal(opts.secure, true);
	});
});

describe("safeConsentReturnPath", () => {
	it("keeps same-origin relative paths", () => {
		assert.equal(safeConsentReturnPath("/experiences/foo"), "/experiences/foo");
		assert.equal(
			safeConsentReturnPath("/it/experiences/foo?x=1"),
			"/it/experiences/foo?x=1",
		);
		assert.equal(
			safeConsentReturnPath("/experiences/foo#prenota-calendly"),
			"/experiences/foo#prenota-calendly",
		);
	});

	it("rejects open redirects", () => {
		assert.equal(safeConsentReturnPath("//evil.test"), "/");
		assert.equal(safeConsentReturnPath("https://evil.test/"), "/");
		assert.equal(safeConsentReturnPath("/\\evil"), "/");
		assert.equal(safeConsentReturnPath("experiences/foo"), "/");
		assert.equal(safeConsentReturnPath("/ok\nLocation: https://evil.test"), "/");
	});

	it("rejects paths that become protocol-relative once normalized", () => {
		for (const raw of [
			"/.//evil.test",
			"/..//evil.test",
			"/%2e//evil.test",
			"/x/..//evil.test",
			"/\t/evil.test",
			"//[",
		]) {
			assert.equal(safeConsentReturnPath(raw), "/", JSON.stringify(raw));
		}
	});

	it("uses custom fallback when raw is empty", () => {
		assert.equal(safeConsentReturnPath(null, "/experiences"), "/experiences");
		assert.equal(safeConsentReturnPath("  ", "/experiences"), "/experiences");
	});
});
