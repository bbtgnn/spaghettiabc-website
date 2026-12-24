import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCatalogoRicette } from "./catalogo-ricette.ts";

const entries = Array.from({ length: 41 }, (_, index) => ({
	id: `recipe-${index + 1}`,
	data: { title: `Recipe ${index + 1}` },
	edit: {},
}));

describe("buildCatalogoRicette", () => {
	it("shows twenty cards per page with a pager", () => {
		const model = buildCatalogoRicette("en", entries, {
			requestedPage: "2",
			catalogHref: "/recipes",
		});
		assert.equal(model.recipes.length, 20);
		assert.equal(model.recipes[0]?.hrefSlug, "recipe-21");
		assert.equal(model.recipes[0]?.title, "Recipe 21");
		assert.equal(model.pager?.pages?.length, 3);
		assert.equal(model.pager?.next?.href, "/recipes?page=3");
	});

	it("has no cards and no pager when the collection is empty", () => {
		const model = buildCatalogoRicette("it", [], { catalogHref: "/it/recipes" });
		assert.deepEqual(model.recipes, []);
		assert.equal(model.pager, null);
	});
});
