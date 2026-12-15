import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	createContactMailTransport,
	localContactMailDeliveryCount,
	resetLocalContactMailSinkForTests,
} from "./transport.ts";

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