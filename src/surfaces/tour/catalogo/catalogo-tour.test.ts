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
			first: { href: "/experiences", label: "First page" },
			next: undefined,
		});

		const withNext = buildCatalogoTour([], [], "it", {
			nextCursor: "x y",
			catalogHref: "/it/experiences",
		});
		assert.deepEqual(withNext.pager, {
			ariaLabel: "Paginazione",
			first: undefined,
			next: {
				href: "/it/experiences?cursor=x%20y",
				label: "Pagina successiva",
			},
		});
	});
});
