import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildContactMailPayload,
	createContactMailTransport,
	localContactMailDeliveryCount,
	resetLocalContactMailSinkForTests,
} from "./transport.ts";

describe("buildContactMailPayload", () => {
	it("includes experience attribution when present", () => {
		const payload = buildContactMailPayload(
			{
				name: "Ada",
				email: "ada@example.org",
				message: "Hello",
				topic: "other",
				experienceSlug: "olive-oil-day",
				experienceTitle: "Olive oil day",
			},
			"inbox@example.org",
		);
		assert.match(payload.text, /Experience: Olive oil day \(olive-oil-day\)/);
		assert.match(payload.text, /Topic: Other/);
	});
});

describe("createContactMailTransport", () => {
	it("uses local sink without Worker runtime", async () => {
		resetLocalContactMailSinkForTests();
		const transport = createContactMailTransport(undefined);
		const result = await transport.send({
			to: "inbox@example.org",
			replyTo: "visitor@example.org",
			subject: "test",
			text: "body",
		});
		assert.equal(result.ok, true);
		assert.equal(localContactMailDeliveryCount(), 1);
	});

	it("returns not_configured when Worker env lacks send_email binding", async () => {
		const transport = createContactMailTransport({
			runtime: { env: { DB: {} } },
		});
		const result = await transport.send({
			to: "inbox@example.org",
			replyTo: "visitor@example.org",
			subject: "test",
			text: "body",
		});
		assert.equal(result.ok, false);
		if (result.ok) return;
		assert.equal(result.reason, "not_configured");
	});
});