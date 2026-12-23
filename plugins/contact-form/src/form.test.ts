import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	parseContactSubmitStatus,
	resolveContactInbox,
	resolveTurnstileSiteKey,
} from "./form.ts";

describe("parseContactSubmitStatus", () => {
	it("accepts only known status tokens", () => {
		assert.equal(parseContactSubmitStatus("sent"), "sent");
		assert.equal(parseContactSubmitStatus("unconfirmed"), "unconfirmed");
		assert.equal(parseContactSubmitStatus("oops"), null);
		assert.equal(parseContactSubmitStatus(null), null);
	});
});

describe("resolveContactInbox", () => {
	it("accepts a real inbox", () => {
		assert.deepEqual(resolveContactInbox("  flavia@example.org "), {
			ok: true,
			to: "flavia@example.org",
		});
	});

	it("rejects missing and seed placeholder", () => {
		for (const raw of [null, undefined, "  "]) {
			assert.deepEqual(resolveContactInbox(raw), { ok: false, reason: "missing" });
		}
		assert.deepEqual(resolveContactInbox("Hello@Example.com"), {
			ok: false,
			reason: "placeholder",
		});
	});
});

describe("resolveTurnstileSiteKey", () => {
	it("is on only for a non-blank key", () => {
		assert.equal(resolveTurnstileSiteKey(" 0x4AAA "), "0x4AAA");
		for (const raw of [null, undefined, "", "  "]) {
			assert.equal(resolveTurnstileSiteKey(raw), null);
		}
	});
});
