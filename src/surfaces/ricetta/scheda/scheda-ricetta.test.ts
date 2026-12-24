import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildSchedaRicetta, type SchedaRicettaEntry } from "./scheda-ricetta.ts";

function pt(text: string) {
	return {
		_type: "block",
		style: "normal",
		children: [{ _type: "span", text }],
	};
}

function texts(blocks: unknown[] | undefined): string[] {
	return (blocks as ReturnType<typeof pt>[] | undefined ?? []).map(
		(block) => block.children[0].text,
	);
}

function build(
	data: SchedaRicettaEntry["data"],
	edit: SchedaRicettaEntry["edit"] = {},
) {
	return buildSchedaRicetta("en", { data, edit }, "/recipes");
}

/** Ingredients and method of a post with one inner recipe per title. */
function innerRecipes(...titles: string[]) {
	return {
		ingredients: titles
			.map((_, index) => `Ingredients for 2\n${index + 1} eggs`)
			.join("\n\n"),
		method: titles.flatMap((title) => [
			pt(title),
			pt("Let's cook!"),
			pt("Mix."),
		]),
	};
}

describe("buildSchedaRicetta", () => {
	it("puts the post's title, photo and categories in the hero", () => {
		const image = { id: "cover" };
		const edit = { title: {}, featured_image: {} };
		const { back, hero } = build(
			{
				title: "Agnolotti",
				featured_image: image,
				terms: { recipe_category: [{ label: "Pasta" }, { label: "Winter" }] },
			},
			edit,
		);
		assert.equal(back.href, "/recipes");
		assert.deepEqual(hero, {
			title: "Agnolotti",
			image,
			categories: ["Pasta", "Winter"],
			edit,
		});
	});

	describe("one recipe", () => {
		it("reads its facts, and CMS fields win over the ingredients text", () => {
			const image = { id: "cover" };
			const edit = { prep_time: {}, ingredients: {}, method: {} };
			const { recipes } = build(
				{
					title: "Farinata",
					featured_image: image,
					prep_time: "30 minutes",
					ingredients:
						"Ingredients for 4\nchickpea flour\nA baking tray\nTime: 10 minutes + 3 hours resting",
				},
				edit,
			);
			assert.deepEqual(recipes, [
				{
					id: "recipe",
					title: "Farinata",
					image,
					prepTime: "30 minutes",
					restTime: "3 hours",
					servings: "4 persons",
					foodLines: ["Chickpea flour"],
					toolLines: ["A baking tray"],
					steps: [],
					edit,
				},
			]);
			assert.equal(recipes[0].edit, edit);
		});

		it("splits the note from the method at the cook marker", () => {
			for (const marker of ["Let's cook!", "Let\u2019s cook!", "Cuciniamo insieme!"]) {
				const { note, recipes } = build({
					ingredients: "salt",
					method: [pt("A summer dish."), pt(marker), pt("Mix.")],
				});
				assert.deepEqual(texts(note?.blocks), ["A summer dish."]);
				assert.equal(recipes.length, 1);
				assert.deepEqual(texts(recipes[0].steps), [marker, "Mix."]);
			}
		});

		it("has no note when the method opens with the cook marker", () => {
			const { note, recipes } = build({
				method: [pt("Let's cook!"), pt("Mix.")],
			});
			assert.equal(note, null);
			assert.deepEqual(texts(recipes[0].steps), ["Let's cook!", "Mix."]);
		});

		it("keeps the loaded method array when there is no cook marker", () => {
			const method = [pt("Toast the bread."), pt("Rub the garlic.")];
			const { note, recipes } = build({ method });
			assert.equal(note, null);
			// Same array, not a copy: EmDash finds the live-edit field through it.
			assert.equal(recipes[0].steps, method);
		});

		it("comes back empty when the entry has no method, photo or ingredients", () => {
			const { hero, note, recipes } = build({
				title: "Bruschetta",
				featured_image: null,
				ingredients: null,
				method: null,
			});
			assert.equal(hero.image, null);
			assert.deepEqual(hero.categories, []);
			assert.equal(note, null);
			assert.equal(recipes.length, 1);
			assert.equal(recipes[0].image, null);
			assert.deepEqual(recipes[0].foodLines, []);
			assert.deepEqual(recipes[0].steps, []);
		});

		it("stays one when ingredient groups and cook markers do not match", () => {
			const { note, recipes } = build({
				ingredients: "flour\n\nsugar",
				method: [pt("Intro."), pt("Let's cook!"), pt("Mix.")],
			});
			assert.equal(recipes.length, 1);
			assert.deepEqual(recipes[0].foodLines, ["Flour", "Sugar"]);
			assert.deepEqual(texts(note?.blocks), ["Intro."]);
		});
	});

	describe("several inner recipes", () => {
		it("splits them, peels each yield, and assigns gallery photos", () => {
			const cover = { id: "cover" };
			const photo2 = { id: "two" };
			const photo3 = { id: "three" };
			const { hero, note, recipes } = build(
				{
					title: "Pulses",
					featured_image: cover,
					gallery: [{ image: photo2 }, { image: photo3 }],
					ingredients: [
						"Ingredients for 1 person\n100 g lentils\nTime: 10 minutes",
						"Ingredients for 2 persons\n6 fava bean pods\nTime: 15 minutes",
						"Ingredients for 2 persons\n10 asparagus\nTime: 20 minutes",
					].join("\r\n\r\n"),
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
				},
				{ ingredients: {}, method: {} },
			);

			assert.equal(hero.title, "Pulses");
			assert.equal(hero.image, cover);
			assert.deepEqual(texts(note?.blocks), ["Summer pulses."]);
			assert.equal(recipes.length, 3);
			assert.deepEqual(recipes[0], {
				id: "recipe-set-1",
				title: "Red lentils, spinach and tomato salad",
				image: cover,
				prepTime: "10 minutes",
				restTime: "",
				servings: "1 person",
				foodLines: ["100 g lentils"],
				toolLines: [],
				steps: [pt("Let's cook!"), pt("Slice the tomatoes.")],
				edit: {},
			});
			assert.equal(recipes[1].id, "recipe-set-2");
			assert.equal(recipes[1].title, "Sautéed fava beans");
			assert.equal(recipes[1].prepTime, "15 minutes");
			assert.equal(recipes[1].image, photo2);
			assert.equal(recipes[2].image, photo3);
			assert.deepEqual(texts(recipes[2].steps), [
				"Let's cook!",
				"Steam the rhubarb.",
				"Enjoy :)",
			]);
		});

		it("has no note or photo when the post brings none", () => {
			const { note, recipes } = build(innerRecipes("Polpette", "Linguine"));
			assert.equal(note, null);
			assert.equal(recipes.length, 2);
			assert.ok(recipes.every(({ image }) => !image));
		});

		it("turns an all-caps title into sentence case and leaves others", () => {
			const { recipes } = build(
				innerRecipes("HOT LINGUINE WITH GARLIC", "Aubergine polpette with Mint"),
			);
			assert.deepEqual(
				recipes.map(({ title }) => title),
				["Hot linguine with garlic", "Aubergine polpette with Mint"],
			);
		});
	});
});
