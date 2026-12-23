import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { splitRecipeIngredientGroups } from "../recipe-facts.ts";
import { formatRecipeSetTitle, splitRecipeSets } from "./scheda-ricetta.ts";

function pt(text: string) {
	return {
		_type: "block",
		style: "normal",
		children: [{ _type: "span", text }],
	};
}

describe("splitRecipeIngredientGroups", () => {
	it("keeps a single recipe as one group", () => {
		assert.deepEqual(
			splitRecipeIngredientGroups("Ingredients for 2\nsalt\nTime: 10 minutes"),
			["Ingredients for 2\nsalt\nTime: 10 minutes"],
		);
	});

	it("splits blank-line recipe runs", () => {
		assert.equal(
			splitRecipeIngredientGroups(
				"Ingredients for 2 persons\n1 aubergine\nTime: 45 minutes\n\nIngredients for 2 persons\n200 g of linguine\nTime: 15 minutes",
			).length,
			2,
		);
	});
});

describe("splitRecipeSets", () => {
	it("returns null for a single recipe", () => {
		assert.equal(
			splitRecipeSets({
				locale: "en",
				ingredients: "Ingredients for 2\nsalt\nTime: 10 minutes",
				method: [pt("Intro."), pt("Let's cook!"), pt("Mix.")],
				featuredImage: { id: "cover" },
			}),
			null,
		);
	});

	it("splits three inner recipes, peels each yield, and assigns gallery photos", () => {
		const cover = { id: "cover" };
		const photo2 = { id: "two" };
		const photo3 = { id: "three" };
		const split = splitRecipeSets({
			locale: "en",
			ingredients: [
				"Ingredients for 1 person\n100 g lentils\nTime: 10 minutes",
				"Ingredients for 2 persons\n6 fava bean pods\nTime: 15 minutes",
				"Ingredients for 2 persons\n10 asparagus\nTime: 20 minutes",
			].join("\n\n"),
			method: [
				pt("Summer pulses."),
				pt("RED LENTILS, SPINACH AND TOMATO SALAD"),
				pt("(main picture)"),
				pt("Let's cook!"),
				pt("Slice the tomatoes."),
				pt("SAUTÉED FAVA BEANS"),
				pt("Let's cook!"),
				pt("Shell the beans."),
				pt("ROASTED ASPARAGUS"),
				pt("Let's cook!"),
				pt("Steam the rhubarb."),
				pt("Enjoy :)"),
			],
			featuredImage: cover,
			gallery: [{ image: photo2 }, { image: photo3 }],
		});

		assert.ok(split);
		assert.deepEqual(
			split.intro.map((block) =>
				(block as { children: { text: string }[] }).children[0].text,
			),
			["Summer pulses."],
		);
		assert.equal(split.sets.length, 3);
		assert.equal(split.sets[0].title, "Red lentils, spinach and tomato salad");
		assert.equal(split.sets[0].servings, "1 person");
		assert.equal(split.sets[0].prepTime, "10 minutes");
		assert.deepEqual(
			split.sets[0].foodLines.map((line) => line.text),
			["100 g lentils"],
		);
		assert.equal(split.sets[0].image, cover);
		assert.equal(split.sets[1].title, "Sautéed fava beans");
		assert.equal(split.sets[1].prepTime, "15 minutes");
		assert.equal(split.sets[1].image, photo2);
		assert.equal(split.sets[2].image, photo3);
		assert.deepEqual(
			split.sets[2].steps.map(
				(block) =>
					(block as { children: { text: string }[] }).children[0].text,
			),
			["Let's cook!", "Steam the rhubarb.", "Enjoy :)"],
		);
	});
});

describe("formatRecipeSetTitle", () => {
	it("turns an all-caps inner title into sentence case", () => {
		assert.equal(
			formatRecipeSetTitle("HOT LINGUINE WITH GARLIC, ANCHOVIES AND PANGRATTATO"),
			"Hot linguine with garlic, anchovies and pangrattato",
		);
	});

	it("leaves a mixed-case title unchanged", () => {
		assert.equal(
			formatRecipeSetTitle("Aubergine polpette with mint"),
			"Aubergine polpette with mint",
		);
	});
});
