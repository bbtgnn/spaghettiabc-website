import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildContactFormSettings, buildContactIntro } from "./index.ts";

const notice = [
	{ _type: "block", _key: "a1b2c3", children: [{ _type: "span", text: "Notice" }] },
] as never;

describe("buildContactIntro", () => {
	it("uses the Impostazioni sito title and subtitle", () => {
		const intro = buildContactIntro(
			{ data: { contact_title: " Write to us ", contact_subtitle: "Hello" }, edit: {} },
			"en",
		);
		assert.equal(intro.title, "Write to us");
		assert.equal(intro.subtitle, "Hello");
	});

	it("falls back to ui.ts copy when the fields or the entry are empty", () => {
		for (const globals of [null, { data: { contact_title: "  " }, edit: {} }]) {
			const intro = buildContactIntro(globals, "en");
			assert.equal(intro.title, "Contact");
			assert.ok(intro.subtitle.length > 0);
		}
	});
});

describe("buildContactFormSettings", () => {
	it("keeps the notice whatever block keys the admin generated", () => {
		const settings = buildContactFormSettings({
			data: { contact_privacy_notice: notice, contact_email: "inbox@example.org" },
			edit: {},
		});
		assert.equal(settings.privacyNotice, notice);
		assert.equal(settings.mailtoHref, "mailto:inbox@example.org");
	});

	it("has no notice or mailto when nothing is configured", () => {
		const settings = buildContactFormSettings({
			data: { contact_privacy_notice: [], contact_email: "hello@example.com" },
			edit: {},
		});
		assert.equal(settings.privacyNotice, null);
		assert.equal(settings.mailtoHref, null);
	});
});
