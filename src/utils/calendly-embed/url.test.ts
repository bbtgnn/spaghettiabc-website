import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildCalendlyEmbedUrl,
	CALENDLY_FALLBACK_PRIMARY_COLOR,
	CALENDLY_FALLBACK_TEXT_COLOR,
	cssColorToCalendlyHex,
} from "./url.ts";

describe("buildCalendlyEmbedUrl", () => {
	it("adds hide flags, colors, and button_text", () => {
		const out = buildCalendlyEmbedUrl("https://calendly.com/flavia/tour", {
			primaryColor: CALENDLY_FALLBACK_PRIMARY_COLOR,
			textColor: CALENDLY_FALLBACK_TEXT_COLOR,
			buttonText: "Prenota tour",
		});
		const params = new URL(out).searchParams;
		assert.equal(params.get("hide_event_type_details"), "1");
		assert.equal(params.get("hide_landing_page_details"), "1");
		assert.equal(params.get("hide_gdpr_banner"), "1");
		assert.equal(params.get("primary_color"), CALENDLY_FALLBACK_PRIMARY_COLOR);
		assert.equal(params.get("text_color"), CALENDLY_FALLBACK_TEXT_COLOR);
		assert.equal(params.get("button_text"), "Prenota tour");
	});

	it("live color refresh preserves existing button_text when omitted", () => {
		const ssr = buildCalendlyEmbedUrl("https://calendly.com/flavia/tour", {
			primaryColor: "c43c2c",
			textColor: "101010",
			buttonText: "Book tour",
		});
		const live = buildCalendlyEmbedUrl(ssr, {
			primaryColor: "aabbcc",
			textColor: "112233",
		});
		const params = new URL(live).searchParams;
		assert.equal(params.get("button_text"), "Book tour");
		assert.equal(params.get("primary_color"), "aabbcc");
		assert.equal(params.get("text_color"), "112233");
	});

	it("returns invalid raw unchanged", () => {
		assert.equal(
			buildCalendlyEmbedUrl("not-a-url", {
				primaryColor: "c43c2c",
				textColor: "101010",
			}),
			"not-a-url",
		);
	});
});

describe("cssColorToCalendlyHex", () => {
	it("parses #rgb and #rrggbb", () => {
		assert.equal(cssColorToCalendlyHex("#aB3", "000000"), "aabb33");
		assert.equal(cssColorToCalendlyHex("#c43c2c", "000000"), "c43c2c");
	});

	it("parses rgb() and falls back on unknown", () => {
		assert.equal(cssColorToCalendlyHex("rgb(196, 60, 44)", "000000"), "c43c2c");
		assert.equal(cssColorToCalendlyHex("oklch(0.5 0.1 30)", "c43c2c"), "c43c2c");
	});
});
