import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildContactMailPayload,
	createContactMailTransport,
	localContactMailDeliveryCount,
	resetLocalContactMailSinkForTests,
} from "./transport.ts";

describe("buildContactMailPayload", () => {
	it("uses the experience name as the enquiry subject", () => {
		const payload = buildContactMailPayload(
			{
				name: "Ada",
				email: "ada@example.org",
				message: "Hello",
				topic: null,
				experienceSlug: "olive-oil-day",
				experienceTitle: "Olive oil day",
			},
			"inbox@example.org",
		);
		assert.equal(payload.subject, "[Spaghetti ABC] Contact — Olive oil day");
		assert.match(payload.text, /Experience: Olive oil day \(olive-oil-day\)/);
		assert.doesNotMatch(payload.text, /Topic:/);
	});
});

describe("createContactMailTransport", () => {
	it("uses local sink without Worker runtime", async () => {
		resetLocalContactMailSinkForTests();
		const lines: unknown[][] = [];
		const original = console.info;
		console.info = (...args: unknown[]) => {
			lines.push(args);
		};
		try {
			const transport = createContactMailTransport(undefined);
			const result = await transport.send({
				to: "inbox@example.org",
				replyTo: "visitor@example.org",
				subject: "test",
				text: "body",
			});
			assert.equal(result.ok, true);
			assert.equal(localContactMailDeliveryCount(), 1);
			assert.equal(lines.length, 1);
			assert.match(String(lines[0]?.[0]), /local sink/);
			assert.equal(lines[0]?.[1], "inbox@example.org");
			assert.equal(lines[0]?.[2], "visitor@example.org");
		} finally {
			console.info = original;
		}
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