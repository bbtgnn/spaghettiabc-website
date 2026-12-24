import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readRecipeFacts } from "./recipe-facts.ts";

describe("readRecipeFacts times", () => {
	it("keeps a prep-only Time line intact", () => {
		const facts = readRecipeFacts("en", { ingredients: "Time: 60 minutes" });
		assert.equal(facts.prepTime, "60 minutes");
		assert.equal(facts.restTime, "");
	});

	it("splits wait time after a plus and drops the Time line", () => {
		const facts = readRecipeFacts("en", {
			ingredients:
				"Ingredients for 4 persons\nflour\nTime: 45 minutes + 60 minutes resting",
		});
		assert.equal(facts.prepTime, "45 minutes");
		assert.equal(facts.restTime, "60 minutes");
		assert.deepEqual(facts.foodLines, ["Flour"]);
	});

	it("prefers CMS prep and rest fields over the blob", () => {
		const facts = readRecipeFacts("en", {
			ingredients: "Time: 45 minutes + 60 minutes resting",
			prep_time: "40 minutes",
			rest_time: "1 hour",
		});
		assert.equal(facts.prepTime, "40 minutes");
		assert.equal(facts.restTime, "1 hour");
	});
});

describe("readRecipeFacts servings", () => {
	it("prefers the CMS field and words a bare count", () => {
		const facts = readRecipeFacts("en", {
			ingredients: "Ingredients for 4 persons\nflour",
			servings: "1",
		});
		assert.equal(facts.servings, "1 person");
		assert.deepEqual(facts.foodLines, ["Flour"]);
	});
});

describe("readRecipeFacts food lines", () => {
	it("capitalizes lines that start with a letter, not quantity-first ones", () => {
		const facts = readRecipeFacts("en", {
			ingredients: "salt\nevo oil\n150 g flour",
		});
		assert.deepEqual(facts.foodLines, ["Salt", "Evo oil", "150 g flour"]);
	});

	it("peels a bare Ingredients heading", () => {
		const facts = readRecipeFacts("en", {
			ingredients: "Ingredients\n2 organic oranges\nsugar cane\nTime: 20 minutes",
		});
		assert.deepEqual(facts.foodLines, ["2 organic oranges", "Sugar cane"]);
	});

	it("keeps pastry subheads after the servings line", () => {
		const facts = readRecipeFacts("en", {
			ingredients:
				"Ingredients for 8 persons\nIngredients for the shortcrust pastry\n250 g flour\nIngredients for the filling\n80 g farro\nTime: 3 hours",
		});
		assert.equal(facts.servings, "8 persons");
		assert.deepEqual(facts.foodLines, [
			"Ingredients for the shortcrust pastry",
			"250 g flour",
			"Ingredients for the filling",
			"80 g farro",
		]);
	});

	it("keeps later recipe yield headings after the first servings line", () => {
		const facts = readRecipeFacts("en", {
			ingredients:
				"Ingredients for 2 persons\n1 aubergine\nTime: 45 minutes\n\nIngredients for 2 persons\n200 g of linguine\nTime: 15 minutes",
		});
		assert.equal(facts.servings, "2 persons");
		assert.equal(facts.prepTime, "45 minutes");
		assert.deepEqual(facts.foodLines, [
			"1 aubergine",
			"Ingredients for 2 persons",
			"200 g of linguine",
		]);
	});
});

describe("readRecipeFacts tool lines", () => {
	it("separates equipment from food, keeping the order of each", () => {
		const facts = readRecipeFacts("en", {
			ingredients:
				"250 g flour\na 24 cm baking tray\nsalt\nrolling pin\nteglia da forno",
		});
		assert.deepEqual(facts.foodLines, ["250 g flour", "Salt"]);
		assert.deepEqual(facts.toolLines, [
			"A 24 cm baking tray",
			"Rolling pin",
			"Teglia da forno",
		]);
	});

	it("recognizes a tool by its size", () => {
		const facts = readRecipeFacts("en", { ingredients: "26 cm round pan" });
		assert.deepEqual(facts.toolLines, ["26 cm round pan"]);
	});

	it("keeps a measured amount as food even when it names a tool", () => {
		const facts = readRecipeFacts("en", {
			ingredients: "1 baking dish of cooked rice",
		});
		assert.deepEqual(facts.foodLines, ["1 baking dish of cooked rice"]);
		assert.deepEqual(facts.toolLines, []);
	});
});
