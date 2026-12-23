import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	filledSetting,
	parseContactSubmitStatus,
} from "./form.ts";

describe("parseContactSubmitStatus", () => {
	it("accepts only known status tokens", () => {
		assert.equal(parseContactSubmitStatus("sent"), "sent");
		assert.equal(parseContactSubmitStatus("unconfirmed"), "unconfirmed");
		assert.equal(parseContactSubmitStatus("oops"), null);
		assert.equal(parseContactSubmitStatus(null), null);
	});
});

describe("filledSetting", () => {
	it("treats a blank setting as not set", () => {
		assert.equal(filledSetting("  flavia@example.org "), "flavia@example.org");
		for (const raw of [null, undefined, "", "  "]) {
			assert.equal(filledSetting(raw), null);
		}
	});
});
