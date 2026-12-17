import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveTourCtaCard } from "./tour-cta.ts";

describe("resolveTourCtaCard", () => {
	it("maps title; omits when blank", () => {
		assert.deepEqual(
			resolveTourCtaCard({
				data: { tour_cta_title: "Tailored experience?" },
				edit: {
					tour_cta_title: { "data-edit": "tour_cta_title" },
				},
			}),
			{
				title: "Tailored experience?",
				edit: {
					tour_cta_title: { "data-edit": "tour_cta_title" },
				},
			},
		);
		assert.equal(
			resolveTourCtaCard({ data: { tour_cta_title: "   " } }),
			undefined,
		);
		assert.equal(resolveTourCtaCard(null), undefined);
	});
});
