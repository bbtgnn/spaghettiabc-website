import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createHookPipeline, definePlugin } from "emdash";
import { buildContactMail, isDeliveryTimeout, sendErrorCode } from "./mail.ts";

const fields = {
	name: "Ada",
	email: "ada@example.org",
	message: "Hello",
	topic: null,
	experienceSlug: null,
};

describe("buildContactMail", () => {
	it("uses the experience name as the enquiry subject", () => {
		const mail = buildContactMail(fields, "inbox@example.org", {
			slug: "olive-oil-day",
			title: "Olive oil day",
		});
		assert.equal(mail.to, "inbox@example.org");
		assert.equal(mail.replyTo, "ada@example.org");
		assert.equal(mail.subject, "[Spaghetti ABC] Contact — Olive oil day");
		assert.match(mail.text, /Experience: Olive oil day \(olive-oil-day\)/);
		assert.doesNotMatch(mail.text, /Topic:/);
	});

	it("falls back to the topic, then to a general subject", () => {
		const subject = (topic: "press" | null) =>
			buildContactMail({ ...fields, topic }, "inbox@example.org", null).subject;
		assert.equal(subject("press"), "[Spaghetti ABC] Contact — Press");
		assert.equal(subject(null), "[Spaghetti ABC] Contact — General");
	});

	it("names a tailored experience request in subject and body", () => {
		const mail = buildContactMail(
			{ ...fields, topic: "tailored" },
			"inbox@example.org",
			null,
		);
		assert.equal(mail.subject, "[Spaghetti ABC] Contact — Tailored experience");
		assert.match(mail.text, /^Topic: Tailored experience\n/);
	});
});

describe("isDeliveryTimeout", () => {
	it("recognises the timeout EmDash raises for a slow provider", async () => {
		const provider = definePlugin({
			id: "slow-mail",
			version: "1.0.0",
			capabilities: ["hooks.email-transport:register"],
			hooks: {
				"email:deliver": {
					exclusive: true,
					timeout: 10,
					handler: () => new Promise<void>(() => {}),
				},
			},
		});
		const pipeline = createHookPipeline([provider], { db: {} as never });
		pipeline.setExclusiveSelection("email:deliver", "slow-mail");
		const result = await pipeline.invokeExclusiveHook("email:deliver", {
			message: { to: "a@example.org", subject: "s", text: "t" },
			source: "contact-form",
		});
		assert.ok(result?.error, "the slow provider must time out");
		assert.equal(isDeliveryTimeout(result.error), true, result.error.message);
	});

	it("leaves other failures alone", () => {
		assert.equal(isDeliveryTimeout(new Error("Request timeout")), false);
		assert.equal(isDeliveryTimeout("Hook timeout after 5000ms"), false);
	});
});

describe("sendErrorCode", () => {
	it("reports provider codes and never the message", () => {
		const coded = (code: string) =>
			Object.assign(new Error("ada@example.org refused"), { code });
		assert.equal(sendErrorCode(coded("E_DELIVERY_FAILED")), "E_DELIVERY_FAILED");
		assert.equal(sendErrorCode(coded("ada@example.org")), "unknown");
		assert.equal(sendErrorCode(new TypeError("ada@example.org")), "TypeError");
		assert.equal(sendErrorCode(null), "unknown");
	});
});
