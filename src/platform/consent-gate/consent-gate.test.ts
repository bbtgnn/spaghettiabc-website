import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	CONSENT_COOKIE,
	CONSENT_MAX_AGE_SEC,
	consentCookieOptions,
	grantConsentPurpose,
	isConsentPurpose,
	readConsentGrant,
	safeConsentReturnPath,
	type ConsentPurpose,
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
	it("grants add up in a stable order, once each, dropping unknown tokens", () => {
		assert.equal(grantConsentPurpose(undefined, "calendly"), "calendly");
		assert.equal(grantConsentPurpose("calendly", "calendly"), "calendly");
		assert.equal(grantConsentPurpose("turnstile", "calendly"), "calendly.turnstile");
		assert.equal(grantConsentPurpose("evil.turnstile", "turnstile"), "turnstile");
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

describe("readConsentGrant", () => {
	function ask(cookieValue: string | undefined, purpose: ConsentPurpose) {
		const headers = new Headers({ "Cache-Control": "public, max-age=60" });
		const granted = readConsentGrant(
			{
				cookies: {
					get: (name) =>
						name === CONSENT_COOKIE && cookieValue !== undefined
							? { value: cookieValue }
							: undefined,
				},
				response: { headers },
			},
			purpose,
		);
		return { granted, cacheControl: headers.get("Cache-Control") };
	}

	it("is granted when the cookie holds the purpose, alone or among others", () => {
		assert.equal(ask("calendly", "calendly").granted, true);
		assert.equal(ask("calendly.turnstile", "turnstile").granted, true);
	});

	it("is not granted without a cookie, after withdrawal, or for garbage", () => {
		for (const value of [undefined, "", "0", "calendlyx"]) {
			assert.equal(ask(value, "calendly").granted, false, String(value));
		}
	});

	it("does not count a grant for another purpose", () => {
		assert.equal(ask("calendly", "turnstile").granted, false);
		assert.equal(ask("turnstile", "calendly").granted, false);
	});

	it("keeps the response out of shared caches whatever the answer", () => {
		assert.equal(ask("turnstile", "turnstile").cacheControl, "private, no-store");
		assert.equal(ask(undefined, "turnstile").cacheControl, "private, no-store");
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

	it("returns home when the path is missing or blank", () => {
		assert.equal(safeConsentReturnPath(null), "/");
		assert.equal(safeConsentReturnPath("  "), "/");
	});
});
