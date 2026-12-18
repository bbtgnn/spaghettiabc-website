import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clientIpFromRequest, contactRateLimitKey } from "./client-ip.ts";

function requestWith(headers: Record<string, string>): Request {
	return new Request("https://example.test/api/contact", { headers });
}

describe("clientIpFromRequest", () => {
	it("prefers CF-Connecting-IP", () => {
		assert.equal(
			clientIpFromRequest(
				requestWith({
					"cf-connecting-ip": "1.2.3.4",
					"x-forwarded-for": "9.9.9.9, 8.8.8.8",
				}),
			),
			"1.2.3.4",
		);
	});

	it("uses the first X-Forwarded-For hop when CF is absent", () => {
		assert.equal(
			clientIpFromRequest(
				requestWith({ "x-forwarded-for": " 9.9.9.9 , 8.8.8.8" }),
			),
			"9.9.9.9",
		);
	});

	it("skips blank CF and falls through to XFF", () => {
		assert.equal(
			clientIpFromRequest(
				requestWith({
					"cf-connecting-ip": "   ",
					"x-forwarded-for": "7.7.7.7",
				}),
			),
			"7.7.7.7",
		);
	});

	it("returns null when no usable header is present", () => {
		assert.equal(clientIpFromRequest(requestWith({})), null);
		assert.equal(
			clientIpFromRequest(requestWith({ "x-forwarded-for": " , " })),
			null,
		);
	});
});

describe("contactRateLimitKey", () => {
	it("keeps cf: and xff: prefixes", () => {
		assert.equal(
			contactRateLimitKey(requestWith({ "cf-connecting-ip": "1.2.3.4" })),
			"cf:1.2.3.4",
		);
		assert.equal(
			contactRateLimitKey(
				requestWith({ "x-forwarded-for": "9.9.9.9, 8.8.8.8" }),
			),
			"xff:9.9.9.9",
		);
	});

	it("returns unknown without a client IP", () => {
		assert.equal(contactRateLimitKey(requestWith({})), "unknown");
	});
});
