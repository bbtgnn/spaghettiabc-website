import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildRecipeCard } from "./recipe-card.ts";

describe("buildRecipeCard", () => {
	it("maps the entry's CMS fields onto the card", () => {
		const image = { id: "photo" };
		const edit = { title: {}, featured_image: {} };
		const card = buildRecipeCard("en", {
			id: "agnolotti",
			data: {
				title: " Agnolotti ",
				featured_image: image,
				prep_time: "45 minutes",
				rest_time: "1 hour",
				plant_based: true,
				gluten_free: true,
			},
			edit,
		});
		assert.deepEqual(card, {
			hrefSlug: "agnolotti",
			title: "Agnolotti",
			featuredImage: image,
			edit,
			prepTime: "45 minutes",
			restTime: "1 hour",
			plantBased: true,
			glutenFree: true,
		});
	});

	it("puts prep and rest times from the ingredients separately on the card", () => {
		const card = buildRecipeCard("en", {
			id: "agnolotti",
			data: {
				ingredients:
					"Ingredients for 4 persons\nflour\nTime: 45 minutes + 60 minutes resting",
			},
			edit: {},
		});
		assert.equal(card.prepTime, "45 minutes");
		assert.equal(card.restTime, "60 minutes");
	});

	it("sets each diet mark from its own flag", () => {
		const card = buildRecipeCard("en", {
			id: "pie",
			data: { title: "Pie", plant_based: true, gluten_free: null },
			edit: {},
		});
		assert.equal(card.plantBased, true);
		assert.equal(card.glutenFree, false);
	});

	it("does not set diet marks from category terms alone", () => {
		const entry = {
			id: "salad",
			data: {
				title: "Salad",
				terms: {
					recipe_category: [
						{ slug: "vegan", label: "Vegan" },
						{ slug: "gluten-free", label: "Gluten free" },
					],
				},
			},
			edit: {},
		};
		const card = buildRecipeCard("en", entry);
		assert.equal(card.plantBased, false);
		assert.equal(card.glutenFree, false);
	});
});
