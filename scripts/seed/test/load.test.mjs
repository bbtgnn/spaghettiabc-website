import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { composeSeed, pageFromMarkdown } from "../load.mjs";

const SCHEMA = { version: "1", defaultLocale: "en", collections: [], taxonomies: [{ name: "recipe_category", label: "Categorie" }] };

function seedDir(t, files) {
	const dir = mkdtempSync(path.join(os.tmpdir(), "seed-load-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	for (const [file, value] of Object.entries(files)) {
		mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
		writeFileSync(path.join(dir, file), typeof value === "string" ? value : JSON.stringify(value));
	}
	return dir;
}

test("real content is merged over the demo data", (t) => {
	const seed = composeSeed(
		seedDir(t, {
			"seed.json": SCHEMA,
			"demo/demo.json": { settings: { title: "T" }, content: { homepage: [{ slug: "home", data: { hero_title: "Hi" } }], site_globals: [{ slug: "site", data: { faq: [] } }], pages: [{ slug: "about" }] } },
			"content/homepage.json": { partner_logos: ["logo"] },
			"content/site_globals.json": { reviews_profile_url: "https://x.test" },
			"content/menus.json": [{ name: "primary" }],
			"content/pages/privacy-policy.md": "# Privacy policy\n\nText.\n",
			"content/entries/recipes.json": [{ slug: "orecchiette" }],
			"content/terms/recipe_category.json": [{ slug: "pasta", label: "Pasta" }],
		}),
	);
	assert.equal(seed.settings.title, "T");
	assert.deepEqual(seed.content.homepage[0].data, { hero_title: "Hi", partner_logos: ["logo"] });
	assert.deepEqual(seed.content.site_globals[0].data, { faq: [], reviews_profile_url: "https://x.test" });
	assert.deepEqual(seed.menus, [{ name: "primary" }]);
	assert.deepEqual(seed.content.pages.map((p) => p.slug), ["about", "privacy-policy"]);
	assert.deepEqual(seed.content.recipes, [{ slug: "orecchiette" }]);
	assert.deepEqual(seed.taxonomies[0].terms, [{ slug: "pasta", label: "Pasta" }]);
});

test("a seed.json from before the split composes to itself", (t) => {
	const whole = { ...SCHEMA, menus: [{ name: "primary" }], content: { pages: [{ slug: "about" }] } };
	assert.deepEqual(composeSeed(seedDir(t, { "seed.json": whole })), whole);
});

test("an entry in both content/ and demo/ is refused", (t) => {
	const dir = seedDir(t, {
		"seed.json": SCHEMA,
		"demo/demo.json": { content: { pages: [{ slug: "privacy-policy", locale: "en" }] } },
		"content/pages/privacy-policy.md": "# Privacy policy\n\nText.\n",
	});
	assert.throws(() => composeSeed(dir), /seeded twice/);
});

test("fields for a single entry need that entry in the demo data", (t) => {
	const dir = seedDir(t, { "seed.json": SCHEMA, "content/site_globals.json": { reviews_profile_url: "https://x.test" } });
	assert.throws(() => composeSeed(dir), /needs a site_globals entry/);
});

test("terms need a taxonomy definition in seed.json", (t) => {
	const dir = seedDir(t, { "seed.json": SCHEMA, "content/terms/nope.json": [] });
	assert.throws(() => composeSeed(dir), /no taxonomy "nope"/);
});

test("the page title comes from the first line and is not repeated in the body", () => {
	const page = pageFromMarkdown("privacy-policy", "# Privacy policy\n\nHello **you**.\n", "en");
	assert.equal(page.data.title, "Privacy policy");
	const { body } = page.data.content[0];
	assert.equal(body.length, 1);
	assert.equal(body[0].children.map((c) => c.text).join(""), "Hello you.");
	assert.throws(() => pageFromMarkdown("x", "No title\n", "en"), /must start with/);
});
