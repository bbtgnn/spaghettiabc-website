import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildCatalogoRicette,
	buildCatalogoRicetteCard,
} from "./catalogo-ricette.ts";

describe("buildCatalogoRicette", () => {
	it("hides the pager when there is only one page", () => {
		assert.equal(buildCatalogoRicette("en").pager, null);
		assert.equal(
			buildCatalogoRicette("en", {
				page: 1,
				totalPages: 1,
				catalogHref: "/recipes",
			}).pager,
			null,
		);
	});

	it("builds numbered pages and marks the current one", () => {
		const model = buildCatalogoRicette("en", {
			page: 2,
			totalPages: 4,
			catalogHref: "/recipes",
		});
		assert.deepEqual(model.pager, {
			ariaLabel: "Pagination",
			start: { href: "/recipes", label: "Previous page" },
			next: { href: "/recipes?page=3", label: "Next page" },
			pages: [
				{ href: "/recipes", label: "1", current: false },
				{ href: "/recipes?page=2", label: "2", current: true },
				{ href: "/recipes?page=3", label: "3", current: false },
				{ href: "/recipes?page=4", label: "4", current: false },
			],
		});
	});

	it("localizes pager labels", () => {
		const model = buildCatalogoRicette("it", {
			page: 1,
			totalPages: 2,
			catalogHref: "/it/recipes",
		});
		assert.equal(model.pager?.ariaLabel, "Paginazione");
		assert.equal(model.pager?.next?.label, "Pagina successiva");
		assert.equal(model.pager?.pages?.[1]?.href, "/it/recipes?page=2");
	});
});

describe("buildCatalogoRicetteCard", () => {
	it("puts prep and rest times separately on the card", () => {
		const card = buildCatalogoRicetteCard("en", {
			id: "1",
			hrefSlug: "agnolotti",
			title: "Agnolotti",
			featuredImage: null,
			edit: {},
			categories: [{ slug: "pasta", label: "Pasta" }],
			plantBased: true,
			glutenFree: true,
			ingredients:
				"Ingredients for 4 persons\nflour\nTime: 45 minutes + 60 minutes resting",
		});
		assert.equal(card.prepTime, "45 minutes");
		assert.equal(card.restTime, "60 minutes");
		assert.equal(card.plantBased, true);
		assert.equal(card.glutenFree, true);
	});

	it("marks plant-based recipes from the plantBased flag", () => {
		const card = buildCatalogoRicetteCard("en", {
			id: "2",
			hrefSlug: "pie",
			title: "Pie",
			featuredImage: null,
			edit: {},
			categories: [{ slug: "pasta", label: "Pasta" }],
			plantBased: true,
		});
		assert.equal(card.plantBased, true);
		assert.equal(card.glutenFree, false);
	});

	it("does not set diet marks from category slugs alone", () => {
		const card = buildCatalogoRicetteCard("en", {
			id: "3",
			hrefSlug: "salad",
			title: "Salad",
			featuredImage: null,
			edit: {},
			categories: [
				{ slug: "vegan", label: "Vegan" },
				{ slug: "vegetarian", label: "vegetarian" },
				{ slug: "gluten-free", label: "Gluten free" },
			],
		});
		assert.equal(card.plantBased, false);
		assert.equal(card.glutenFree, false);
	});
});

