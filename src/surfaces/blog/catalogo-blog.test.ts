import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCatalogoBlog } from "./catalogo-blog.ts";

function article(
	id: string,
	title: string,
	slug = id,
	content?: {
		_type?: string;
		image?: { id: string; src?: string; alt?: string } | null;
	}[],
	publishedAt?: Date | string | null,
) {
	return { id, data: { slug, title, content, publishedAt } };
}

const heroImage = {
	id: "media-oil",
	src: "/media/oil.jpg",
	alt: "Olive oil poured into a small bowl",
};

const publishedAt = new Date("2026-12-22T10:34:46.942Z");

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

	it("uses Impostazioni sito catalog copy when present", () => {
		const model = buildCatalogoBlog([], "en", (path) => `/${path}`, undefined, {
			title: "Kitchen notes",
			subtitle: "Custom blog lede.",
		});
		assert.equal(model.intro.title, "Kitchen notes");
		assert.equal(model.intro.lede, "Custom blog lede.");
	});

	it("falls back to ui.ts when catalog title or subtitle is empty", () => {
		const en = buildCatalogoBlog([], "en", (path) => `/${path}`, undefined, {
			title: "",
			subtitle: "   ",
		});
		assert.equal(en.intro.title, "Blog");
		assert.equal(
			en.intro.lede,
			"Notes from the mill, the market, and the table.",
		);

		const it = buildCatalogoBlog([], "it", (path) => `/it/${path}`, undefined, {
			title: "Diario",
			subtitle: null,
		});
		assert.equal(it.intro.title, "Diario");
		assert.equal(it.intro.lede, "Note dal frantoio, dal mercato e dalla tavola.");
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

	it("uses the editorial_hero image when the article has one", () => {
		const model = buildCatalogoBlog(
			[
				article("olive-oil-morning", "A morning with olive oil", "olive-oil-morning", [
					{ _type: "editorial_hero", image: heroImage },
					{
						_type: "editorial_image",
						image: { id: "later", alt: "Should not win" },
					},
				]),
			],
			"en",
			(path) => `/${path}`,
		);
		assert.deepEqual(model.items[0]?.image, heroImage);
		assert.equal(model.items[0]?.href, "/blog/olive-oil-morning");
	});

	it("lists articles that have no usable hero image", () => {
		const model = buildCatalogoBlog(
			[
				article("no-hero", "No hero", "no-hero", [
					{ _type: "editorial_prose" },
				]),
				article("empty-hero", "Empty hero", "empty-hero", [
					{ _type: "editorial_hero", image: { id: "   " } },
				]),
				article("missing-content", "Missing content"),
			],
			"it",
			(path) => `/it/${path}`,
		);
		assert.deepEqual(
			model.items.map((item) => ({
				href: item.href,
				image: item.image,
			})),
			[
				{ href: "/it/blog/no-hero", image: undefined },
				{ href: "/it/blog/empty-hero", image: undefined },
				{ href: "/it/blog/missing-content", image: undefined },
			],
		);
	});

	it("skips a hero without an image and takes a later hero that has one", () => {
		const model = buildCatalogoBlog(
			[
				article("later-hero", "Later hero", "later-hero", [
					{ _type: "editorial_hero" },
					{ _type: "editorial_hero", image: heroImage },
				]),
			],
			"en",
			(path) => `/${path}`,
		);
		assert.deepEqual(model.items[0]?.image, heroImage);
	});

	it("maps publishedAt to a locale-readable date", () => {
		const en = buildCatalogoBlog(
			[
				article(
					"olive-oil-morning",
					"A morning with olive oil",
					"olive-oil-morning",
					[{ _type: "editorial_hero", image: heroImage }],
					publishedAt,
				),
			],
			"en",
			(path) => `/${path}`,
		);
		assert.deepEqual(en.items[0]?.published, {
			datetime: "2026-12-22T10:34:46.942Z",
			label: "December 22, 2026",
		});

		const it = buildCatalogoBlog(
			[
				article(
					"olive-oil-morning",
					"Una mattina con l’olio",
					"olive-oil-morning",
					undefined,
					publishedAt,
				),
			],
			"it",
			(path) => `/it/${path}`,
		);
		assert.equal(it.items[0]?.image, undefined);
		assert.deepEqual(it.items[0]?.published, {
			datetime: "2026-12-22T10:34:46.942Z",
			label: "22 dicembre 2026",
		});
	});

	it("lists articles when publishedAt is missing or invalid", () => {
		const model = buildCatalogoBlog(
			[
				article("no-date", "No date"),
				article("bad-date", "Bad date", "bad-date", undefined, "not-a-date"),
			],
			"en",
			(path) => `/${path}`,
		);
		assert.deepEqual(
			model.items.map((item) => item.published),
			[undefined, undefined],
		);
	});

	it("shows ten articles per page with a pager", () => {
		const entries = Array.from({ length: 21 }, (_, index) =>
			article(`article-${index + 1}`, `Article ${index + 1}`),
		);
		const model = buildCatalogoBlog(entries, "it", (path) => `/it/${path}`, "2");
		assert.equal(model.items.length, 10);
		assert.equal(model.items[0]?.id, "article-11");
		assert.equal(model.pager?.start?.href, "/it/blog");
		assert.equal(model.pager?.next?.href, "/it/blog?page=3");
	});

	it("pages over listed articles, not over entries it drops", () => {
		const model = buildCatalogoBlog(
			Array.from({ length: 20 }, (_, index) =>
				article(`article-${index + 1}`, index % 2 ? "" : `Article ${index + 1}`),
			),
			"en",
			(path) => `/${path}`,
		);
		assert.equal(model.items.length, 10);
		assert.equal(model.pager, null);
	});
});
