import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveTourCtaCard } from "./tour-cta.ts";

describe("resolveTourCtaCard", () => {
	it("maps title and button label; omits when title is blank", () => {
		assert.deepEqual(
			resolveTourCtaCard({
				data: {
					tour_cta_title: "Tailored experience?",
					tour_cta_button_label: "Contact me",
				},
				edit: {
					tour_cta_title: { "data-edit": "tour_cta_title" },
					tour_cta_button_label: { "data-edit": "tour_cta_button_label" },
				},
			}),
			{
				title: "Tailored experience?",
				buttonLabel: "Contact me",
				edit: {
					tour_cta_title: { "data-edit": "tour_cta_title" },
					tour_cta_button_label: { "data-edit": "tour_cta_button_label" },
				},
			},
		);
		assert.deepEqual(
			resolveTourCtaCard({
				data: {
					tour_cta_title: "Tailored experience?",
					tour_cta_button_label: "   ",
				},
			}),
			{
				title: "Tailored experience?",
				edit: {
					tour_cta_title: undefined,
					tour_cta_button_label: undefined,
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
