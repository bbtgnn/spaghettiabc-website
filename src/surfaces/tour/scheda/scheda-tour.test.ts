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

	it("defaults to a tour whose booking is unavailable without a URL", () => {
		const { hero } = buildSchedaTour(
			tourSource({ calendly_url: "  " }),
			{ data: { calendly_url: "" }, edit: {} },
			"en",
		);
		assert.equal(hero.kind, "tour");
		assert.deepEqual(hero.action, { type: "unavailable" });
	});

	it("offers Prenotazione with the tour URL, else the one in Impostazioni sito", () => {
		const globals: SchedaTourGlobalsSource = {
			data: { calendly_url: " https://calendly.com/site " },
			edit: {},
		};
		const edit = { calendly_url: { "data-edit": "calendly_url" } };
		assert.deepEqual(
			buildSchedaTour(
				tourSource({ calendly_url: " https://calendly.com/tour " }, edit),
				globals,
				"en",
			).hero.action,
			{
				type: "prenotazione",
				url: "https://calendly.com/tour",
				edit: { "data-edit": "calendly_url" },
			},
		);
		assert.deepEqual(
			buildSchedaTour(tourSource({}, edit), globals, "en").hero.action,
			{
				type: "prenotazione",
				url: "https://calendly.com/site",
				edit: { "data-edit": "calendly_url" },
			},
		);
	});

	it("offers Richiesta for other, with slug and form settings, ignoring Calendly", () => {
		const privacyNotice = [{ _type: "block", children: [] }] as never;
		const { hero } = buildSchedaTour(
			tourSource({
				kind: "other",
				slug: " narrative-dinner ",
				calendly_url: "https://calendly.com/ignored",
			}),
			{
				data: {
					calendly_url: "https://calendly.com/global",
					contact_privacy_notice: privacyNotice,
					contact_email: "flavia@example.test",
				},
				edit: { contact_privacy_notice: { "data-edit": "notice" } },
			},
			"en",
		);
		assert.equal(hero.kind, "other");
		assert.deepEqual(hero.action, {
			type: "richiesta",
			experienceSlug: "narrative-dinner",
			settings: {
				privacyNotice,
				privacyNoticeEdit: { "data-edit": "notice" },
				inbox: "flavia@example.test",
			},
		});
	});

	it("leaves the Richiesta unattributed when the entry has no slug", () => {
		const { action } = buildSchedaTour(
			tourSource({ kind: "other", slug: null }),
			null,
			"en",
		).hero;
		assert.equal(action.type === "richiesta" && action.experienceSlug, null);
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
