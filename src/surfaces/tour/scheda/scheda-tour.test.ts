import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildSchedaTour,
	type SchedaTourGlobalsSource,
	type SchedaTourSource,
} from "./scheda-tour.ts";

function tourSource(
	overrides: Partial<SchedaTourSource["data"]> = {},
	edit: SchedaTourSource["edit"] = {},
): SchedaTourSource {
	return {
		data: {
			title: "Polignano sensory food tour",
			slug: null,
			...overrides,
		},
		edit,
	};
}

describe("buildSchedaTour", () => {
	it("orders gallery as featured then gallery rows; drops empty rows", () => {
		const featured = { id: "feat" };
		const second = { id: "g2" };
		const model = buildSchedaTour(
			tourSource({
				featured_image: featured,
				gallery: [{ image: second }, { image: undefined as never }],
			}),
			null,
			"en",
		);
		assert.deepEqual(
			model.hero.galleryImages.map((image) => image.id),
			["feat", "g2"],
		);
	});

	it("emits only present specs with localized terms; place/price stay off hero", () => {
		const model = buildSchedaTour(
			tourSource(
				{
					destination: "Polignano",
					duration: "3h",
					price: "€75",
				},
				{
					destination: { "data-edit": "destination" },
					price: { "data-edit": "price" },
				},
			),
			null,
			"en",
		);
		assert.deepEqual(
			model.hero.specs.map((spec) => [spec.key, spec.term, spec.value]),
			[
				["place", "Place", "Polignano"],
				["duration", "Duration", "3h"],
				["price", "Price", "€75"],
			],
		);
		assert.deepEqual(model.hero.specs[0]?.edit, {
			"data-edit": "destination",
		});
		assert.deepEqual(model.hero.specs[2]?.edit, {
			"data-edit": "price",
		});
		assert.equal("destination" in model.hero, false);
		assert.equal("price" in model.hero, false);
		assert.equal("destination" in model.hero.edit, false);
		assert.equal("price" in model.hero.edit, false);
	});

	it("defaults kind to tour; other ignores calendly even when set", () => {
		const tourKind = buildSchedaTour(
			tourSource({ kind: "tour" }),
			null,
			"en",
		);
		assert.equal(tourKind.hero.kind, "tour");

		const other = buildSchedaTour(
			tourSource({
				kind: "other",
				calendly_url: "https://calendly.com/ignored",
			}),
			{
				data: { calendly_url: "https://calendly.com/global" },
				edit: {},
			},
			"en",
		);
		assert.equal(other.hero.kind, "other");
		assert.equal(other.hero.calendlyUrl, "");
	});

	it("resolves Prenotazione URL tour → globals → empty", () => {
		const globals: SchedaTourGlobalsSource = {
			data: { calendly_url: " https://calendly.com/site " },
			edit: {},
		};
		const fromTour = buildSchedaTour(
			tourSource({ calendly_url: " https://calendly.com/tour " }),
			globals,
			"en",
		);
		assert.equal(fromTour.hero.calendlyUrl, "https://calendly.com/tour");

		const fromGlobals = buildSchedaTour(tourSource(), globals, "en");
		assert.equal(fromGlobals.hero.calendlyUrl, "https://calendly.com/site");

		const empty = buildSchedaTour(tourSource(), null, "en");
		assert.equal(empty.hero.calendlyUrl, "");
	});

	it("keeps content and FAQ only when present; filters incomplete FAQ rows", () => {
		const blocks = [{ _type: "block", children: [] }] as never;
		const withBoth = buildSchedaTour(
			tourSource({ content: blocks }, { content: { "data-edit": "content" } }),
			{
				data: {
					faq: [
						{ question: "Q1", answer: "A1" },
						{ question: "orphan", answer: "" },
						{ question: "", answer: "nope" },
					],
				},
				edit: { faq: { "data-edit": "faq" } },
			},
			"it",
		);
		assert.deepEqual(withBoth.content, {
			value: blocks,
			edit: { "data-edit": "content" },
		});
		assert.deepEqual(withBoth.faq?.items, [{ question: "Q1", answer: "A1" }]);
		assert.deepEqual(withBoth.faq?.edit, { "data-edit": "faq" });
		assert.equal(withBoth.hero.locale, "it");

		const empty = buildSchedaTour(tourSource(), { data: { faq: [] }, edit: {} }, "en");
		assert.equal(empty.content, null);
		assert.equal(empty.faq, null);
	});
});
