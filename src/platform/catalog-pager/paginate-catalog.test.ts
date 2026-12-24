import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { paginateCatalog } from "./paginate-catalog.ts";

const seven = [1, 2, 3, 4, 5, 6, 7];

function paginate(requestedPage?: string | null, items = seven) {
	return paginateCatalog("en", items, {
		requestedPage,
		pageSize: 3,
		catalogHref: "/recipes",
	});
}

describe("paginateCatalog", () => {
	it("slices the requested page and links the others", () => {
		assert.deepEqual(paginate("2"), {
			items: [4, 5, 6],
			pager: {
				ariaLabel: "Pagination",
				start: { href: "/recipes", label: "Previous page" },
				next: { href: "/recipes?page=3", label: "Next page" },
				pages: [
					{ href: "/recipes", label: "1", current: false },
					{ href: "/recipes?page=2", label: "2", current: true },
					{ href: "/recipes?page=3", label: "3", current: false },
				],
			},
		});
	});

	it("drops the previous link on the first page and the next link on the last", () => {
		const first = paginate();
		assert.deepEqual(first.items, [1, 2, 3]);
		assert.equal(first.pager?.start, undefined);
		assert.equal(first.pager?.next?.href, "/recipes?page=2");

		const last = paginate("3");
		assert.deepEqual(last.items, [7]);
		assert.equal(last.pager?.start?.href, "/recipes?page=2");
		assert.equal(last.pager?.next, undefined);
	});

	it("has no pager when everything fits on one page", () => {
		assert.deepEqual(paginate("2", [1, 2, 3]), { items: [1, 2, 3], pager: null });
		assert.deepEqual(paginate(null, []), { items: [], pager: null });
	});

	it("treats anything but a plain positive integer as page 1", () => {
		for (const raw of [null, "", "nope", "0", "-2", "02", "2.5", "2e0"]) {
			assert.deepEqual(paginate(raw), paginate("1"), `?page=${raw}`);
		}
		assert.deepEqual(paginate(" 2 "), paginate("2"));
	});

	it("clamps pages past the end to the last page", () => {
		assert.deepEqual(paginate("99"), paginate("3"));
		assert.deepEqual(paginate("9".repeat(400)), paginate("3"));
	});

	it("localizes the labels", () => {
		const { pager } = paginateCatalog("it", seven, {
			requestedPage: "2",
			pageSize: 3,
			catalogHref: "/it/recipes",
		});
		assert.equal(pager?.ariaLabel, "Paginazione");
		assert.equal(pager?.start?.label, "Pagina precedente");
		assert.equal(pager?.next?.label, "Pagina successiva");
		assert.equal(pager?.next?.href, "/it/recipes?page=3");
	});
});
