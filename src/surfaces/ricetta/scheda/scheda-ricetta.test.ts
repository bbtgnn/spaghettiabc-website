import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildSchedaRicetta, type SchedaRicettaEntry } from "./scheda-ricetta.ts";

function build(
	data: SchedaRicettaEntry["data"],
	edit: SchedaRicettaEntry["edit"] = {},
) {
	return buildSchedaRicetta("en", { data, edit }, "/recipes");
}

describe("buildSchedaRicetta", () => {
	it("maps the entry's CMS fields onto the page", () => {
		const image = { id: "cover" };
		const edit = { title: {}, prep_time: {} };
		const model = build(
			{
				title: "Farinata",
				featured_image: image,
				prep_time: "30 minutes",
				rest_time: "3 hours",
				servings: "4 persons",
				tools: "Baking tray\nWhisk",
				terms: { recipe_category: [{ label: "Baking" }, { label: "Winter" }] },
			},
			edit,
		);
		assert.equal(model.back.href, "/recipes");
		assert.equal(model.title, "Farinata");
		assert.equal(model.image, image);
		assert.equal(model.prepTime, "30 minutes");
		assert.equal(model.restTime, "3 hours");
		assert.equal(model.servings, "4 persons");
		assert.equal(model.tools, "Baking tray\nWhisk");
		assert.deepEqual(model.categories, ["Baking", "Winter"]);
		assert.equal(model.edit, edit);
	});

	it("reads one ingredient per line, in groups with an optional heading", () => {
		const { ingredients } = build({
			ingredients: [
				{ items: "100 g peppakakor\r\n\n 50 g sugar \n" },
				{ heading: " For the custard ", items: "250 g milk" },
			],
		});
		assert.deepEqual(ingredients, [
			{ heading: "", items: ["100 g peppakakor", "50 g sugar"] },
			{ heading: "For the custard", items: ["250 g milk"] },
		]);
	});

	it("drops an ingredient group without items", () => {
		const { ingredients } = build({
			ingredients: [{ heading: "For the filling", items: " \n" }, { items: null }],
		});
		assert.deepEqual(ingredients, []);
	});

	it("passes on the loaded Portable Text arrays, which carry the live-edit hook", () => {
		const curiosity = [{ _type: "block" }];
		const method = [{ _type: "block" }, { _type: "block" }];
		const model = build({ curiosity, method });
		assert.equal(model.curiosity, curiosity);
		assert.equal(model.steps, method);
	});

	it("comes back empty when the entry has only a title", () => {
		const model = build({
			title: "Bruschetta",
			featured_image: null,
			prep_time: null,
			servings: null,
			ingredients: null,
			tools: null,
			curiosity: null,
			method: null,
		});
		assert.equal(model.image, null);
		assert.equal(model.prepTime, "");
		assert.equal(model.servings, "");
		assert.equal(model.tools, "");
		assert.deepEqual(model.categories, []);
		assert.deepEqual(model.ingredients, []);
		assert.deepEqual(model.curiosity, []);
		assert.deepEqual(model.steps, []);
	});
});
