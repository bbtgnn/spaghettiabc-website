import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCatalogoRicette } from "./catalogo-ricette.ts";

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
			pages: [
				{
					href: "/recipes",
					label: "1",
					ariaLabel: "Page 1",
					current: false,
				},
				{
					href: "/recipes?page=2",
					label: "2",
					ariaLabel: "Page 2",
					current: true,
				},
				{
					href: "/recipes?page=3",
					label: "3",
					ariaLabel: "Page 3",
					current: false,
				},
				{
					href: "/recipes?page=4",
					label: "4",
					ariaLabel: "Page 4",
					current: false,
				},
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
		assert.equal(model.pager?.pages[0]?.ariaLabel, "Pagina 1");
		assert.equal(model.pager?.pages[1]?.href, "/it/recipes?page=2");
	});
});
