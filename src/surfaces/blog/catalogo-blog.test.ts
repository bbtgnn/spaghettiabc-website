import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCatalogoBlog } from "./catalogo-blog.ts";

function article(id: string, title: string, slug = id) {
	return { id, data: { slug, title } };
}

describe("buildCatalogoBlog", () => {
	it("maps titled entries to locale-ready article hrefs", () => {
		const model = buildCatalogoBlog(
			[article("olive-oil-morning", "A morning with olive oil")],
			"en",
			(path) => `/${path}`,
		);
		assert.deepEqual(model.items, [
			{
				id: "olive-oil-morning",
				title: "A morning with olive oil",
				href: "/blog/olive-oil-morning",
			},
		]);
		assert.equal(model.intro.title, "Blog");
	});

	it("drops entries without a title or slug", () => {
		const model = buildCatalogoBlog(
			[
				article("keep", "Kept"),
				{ id: "", data: { slug: "", title: "Missing slug" } },
				article("blank", "   "),
			],
			"it",
			(path) => `/it/${path}`,
		);
		assert.deepEqual(
			model.items.map((item) => item.href),
			["/it/blog/keep"],
		);
		assert.equal(model.empty.message, "Nessun articolo ancora.");
	});
});
