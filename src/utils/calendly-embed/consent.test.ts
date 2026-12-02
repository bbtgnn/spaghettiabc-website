import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	alwaysAllowCalendlyEmbedBoot,
	type CalendlyEmbedBootConsent,
} from "./consent.ts";

describe("calendly-embed boot consent", () => {
	it("always-allow adapter enhances every host (ADR-0005 until gate)", () => {
		const host = { id: "host" } as unknown as HTMLElement;
		assert.equal(alwaysAllowCalendlyEmbedBoot.mayEnhance(host), true);
	});

	it("deny adapter holds boot — second adapter justifies the seam", () => {
		const denyAll: CalendlyEmbedBootConsent = {
			mayEnhance: () => false,
		};
		const host = { id: "host" } as unknown as HTMLElement;
		assert.equal(denyAll.mayEnhance(host), false);
	});
});
