import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	capitalizeIngredientLine,
	displayRecipeIngredients,
	splitRecipeTimes,
} from "./recipe-facts.ts";

describe("splitRecipeTimes", () => {
	it("keeps prep-only times intact", () => {
		assert.deepEqual(splitRecipeTimes("60 minutes"), {
			prep: "60 minutes",
			rest: "",
		});
	});

	it("splits wait time after a plus", () => {
		assert.deepEqual(splitRecipeTimes("45 minutes + 60 minutes resting"), {
			prep: "45 minutes",
			rest: "60 minutes",
		});
	});
});

describe("capitalizeIngredientLine", () => {
	it("capitalizes a line that starts with a letter", () => {
		assert.equal(capitalizeIngredientLine("salt"), "Salt");
		assert.equal(capitalizeIngredientLine("evo oil"), "Evo oil");
	});

	it("leaves quantity-first lines unchanged", () => {
		assert.equal(capitalizeIngredientLine("150 g flour"), "150 g flour");
	});
});

describe("displayRecipeIngredients indicatedTime", () => {
	it("keeps the original Time line, including rest wording", () => {
		const facts = displayRecipeIngredients(
			"en",
			"Ingredients for 4 persons\nflour\nTime: 45 minutes + 60 minutes resting",
			null,
			null,
			null,
		);
		assert.equal(facts.indicatedTime, "45 minutes + 60 minutes resting");
		assert.equal(facts.prepTime, "45 minutes");
		assert.equal(facts.restTime, "60 minutes");
		assert.deepEqual(
			facts.lines.map((line) => line.text),
			["Flour"],
		);
	});

	it("prefers CMS prep and rest fields over the blob", () => {
		const facts = displayRecipeIngredients(
			"en",
			"Time: 45 minutes + 60 minutes resting",
			"40 minutes",
			"1 hour",
			null,
		);
		assert.equal(facts.indicatedTime, "40 minutes + 1 hour");
	});
});

describe("displayRecipeIngredients headings", () => {
	it("peels a bare Ingredients heading and keeps pastry subheads", () => {
		const facts = displayRecipeIngredients(
			"en",
			"Ingredients\n2 organic oranges\nsugar cane\nTime: 20 minutes",
			null,
			null,
			null,
		);
		assert.deepEqual(
			facts.lines.map((line) => line.text),
			["2 organic oranges", "Sugar cane"],
		);

		const pastiera = displayRecipeIngredients(
			"en",
			"Ingredients for 8 persons\nIngredients for the shortcrust pastry\n250 g flour\nIngredients for the filling\n80 g farro\nTime: 3 hours",
			null,
			null,
			null,
		);
		assert.equal(pastiera.servings, "8 persons");
		assert.deepEqual(
			pastiera.lines.map((line) => line.text),
			[
				"Ingredients for the shortcrust pastry",
				"250 g flour",
				"Ingredients for the filling",
				"80 g farro",
			],
		);
	});

	it("keeps later recipe yield headings after the first servings line", () => {
		const facts = displayRecipeIngredients(
			"en",
			"Ingredients for 2 persons\n1 aubergine\nTime: 45 minutes\n\nIngredients for 2 persons\n200 g of linguine\nTime: 15 minutes",
			null,
			null,
			null,
		);
		assert.equal(facts.servings, "2 persons");
		assert.deepEqual(
			facts.lines.map((line) => line.text),
			["1 aubergine", "Ingredients for 2 persons", "200 g of linguine"],
		);
		assert.equal(facts.indicatedTime, "45 minutes");
	});
});
