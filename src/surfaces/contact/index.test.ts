import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	CONTACT_SUBMIT_STATUSES,
	CONTACT_TOPICS,
} from "@spaghettiabc/contact-form/form";
import {
	CONTACT_STATUS_PRESENTATION,
	buildContactFormSettings,
	buildContactIntro,
	contactTopicPath,
	requestedContactTopic,
} from "./index.ts";

const notice = [
	{ _type: "block", _key: "a1b2c3", children: [{ _type: "span", text: "Notice" }] },
] as never;

describe("CONTACT_STATUS_PRESENTATION", () => {
	it("never makes an undelivered enquiry look delivered", () => {
		const looksDelivered = CONTACT_SUBMIT_STATUSES.filter(
			(status) => CONTACT_STATUS_PRESENTATION[status].tone === "success",
		);
		assert.deepEqual(looksDelivered, ["sent"]);
	});
});

describe("requestedContactTopic", () => {
	const requested = (path: string) =>
		requestedContactTopic(new URL(path, "https://site.test"));

	it("reads back every topic a link can ask for", () => {
		for (const topic of CONTACT_TOPICS) {
			assert.equal(requested(contactTopicPath(topic)), topic);
		}
	});

	it("selects nothing for an unknown, empty or missing topic", () => {
		for (const path of ["/contact?topic=bogus", "/contact?topic=", "/contact"]) {
			assert.equal(requested(path), null);
		}
	});
});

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
		assert.equal(settings.inbox, "inbox@example.org");
	});

	it("has no notice or fallback email when nothing is configured", () => {
		const settings = buildContactFormSettings({
			data: { contact_privacy_notice: [], contact_email: "hello@example.com" },
			edit: {},
		});
		assert.equal(settings.privacyNotice, null);
		assert.equal(settings.inbox, null);
	});
});
