import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	resolveCalendlyEmbedHost,
	type CalendlyEmbedHostFrame,
} from "./host.ts";

describe("resolveCalendlyEmbedHost", () => {
	it("returns the host whose frameWindow is the message source", () => {
		const sourceA = { id: "a" } as unknown as Window;
		const sourceB = { id: "b" } as unknown as Window;
		const hostA = { id: "host-a" } as unknown as HTMLElement;
		const hostB = { id: "host-b" } as unknown as HTMLElement;
		const hosts: CalendlyEmbedHostFrame[] = [
			{ host: hostA, frameWindow: sourceA },
			{ host: hostB, frameWindow: sourceB },
		];

		assert.equal(resolveCalendlyEmbedHost(hosts, sourceB), hostB);
		assert.equal(resolveCalendlyEmbedHost(hosts, sourceA), hostA);
	});

	it("returns null for unknown or missing source (no fan-out)", () => {
		const host = { id: "host" } as unknown as HTMLElement;
		const frame = { id: "frame" } as unknown as Window;
		const hosts: CalendlyEmbedHostFrame[] = [
			{ host, frameWindow: frame },
			{ host, frameWindow: null },
		];

		assert.equal(
			resolveCalendlyEmbedHost(hosts, { id: "other" } as unknown as Window),
			null,
		);
		assert.equal(resolveCalendlyEmbedHost(hosts, null), null);
	});
});
