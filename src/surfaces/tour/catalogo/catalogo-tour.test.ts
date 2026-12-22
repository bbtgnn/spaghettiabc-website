import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCatalogoTour } from "./catalogo-tour.ts";

function tour(id: string, title: string) {
	return { id, data: { title } };
}

describe("buildCatalogoTour", () => {
	it("orders featured ids first, then title among the rest", () => {
		const model = buildCatalogoTour(
			[
				tour("c", "Ceglie"),
				tour("a", "Alberobello"),
				tour("b", "Bari"),
			],
			["b", "a"],
			"en",
		);
		assert.deepEqual(
			model.tours.map((entry) => entry.id),
			["b", "a", "c"],
		);
	});

	it("title-sorts ties and unknown featured ids with locale collator", () => {
		const en = buildCatalogoTour(
			[tour("z", "Zingaro"), tour("a", "Altamura")],
			[],
			"en",
		);
		assert.deepEqual(
			en.tours.map((entry) => entry.id),
			["a", "z"],
		);

		const it = buildCatalogoTour(
			[tour("z", "Zingaro"), tour("a", "Altamura")],
			["missing"],
			"it",
		);
		assert.deepEqual(
			it.tours.map((entry) => entry.id),
			["a", "z"],
		);
	});

	it("assembles intro and empty copy for the locale", () => {
		const en = buildCatalogoTour([], [], "en");
		assert.equal(en.intro.title, "Tours & experiences");
		assert.match(en.intro.lede, /Puglia/);
		assert.equal(en.empty.message, "No tours or experiences yet.");
		assert.equal(en.empty.createLabel, "Create one");
		assert.equal(en.empty.createHref, "/_emdash/admin/content/tours/new");

		const it = buildCatalogoTour([], [], "it");
		assert.equal(it.intro.title, "Tour ed esperienze");
		assert.equal(it.empty.createLabel, "Creane uno");
	});

	it("uses Impostazioni sito catalog copy when present", () => {
		const model = buildCatalogoTour([], [], "en", undefined, {
			title: "Walks in Puglia",
			subtitle: "Custom catalog lede.",
		});
		assert.equal(model.intro.title, "Walks in Puglia");
		assert.equal(model.intro.lede, "Custom catalog lede.");
	});

	it("falls back to ui.ts when catalog title or subtitle is empty", () => {
		const en = buildCatalogoTour([], [], "en", undefined, {
			title: "   ",
			subtitle: "",
		});
		assert.equal(en.intro.title, "Tours & experiences");
		assert.equal(
			en.intro.lede,
			"Guided tours and bespoke experiences in Puglia — flavours, stories, and encounters.",
		);

		const it = buildCatalogoTour([], [], "it", undefined, {
			title: null,
			subtitle: "Solo il sottotitolo CMS",
		});
		assert.equal(it.intro.title, "Tour ed esperienze");
		assert.equal(it.intro.lede, "Solo il sottotitolo CMS");
	});

	it("builds pager only when cursor or nextCursor is present", () => {
		assert.equal(buildCatalogoTour([], [], "en").pager, null);
		assert.equal(
			buildCatalogoTour([], [], "en", {
				catalogHref: "/experiences",
			}).pager,
			null,
		);

		const withCursor = buildCatalogoTour([], [], "en", {
			cursor: "abc",
			catalogHref: "/experiences",
		});
		assert.deepEqual(withCursor.pager, {
			ariaLabel: "Pagination",
			start: { href: "/experiences", label: "First page" },
			next: undefined,
		});

		const withNext = buildCatalogoTour([], [], "it", {
			nextCursor: "x y",
			catalogHref: "/it/experiences",
		});
		assert.deepEqual(withNext.pager, {
			ariaLabel: "Paginazione",
			start: undefined,
			next: {
				href: "/it/experiences?cursor=x%20y",
				label: "Pagina successiva",
			},
		});
	});
});
