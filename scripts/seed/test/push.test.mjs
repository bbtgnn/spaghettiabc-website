import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { decideHomepageField, isOwnUnfinishedEntry, isUnfinishedMenu, matchesSeed, unfinishedMenuLabel } from "../lib/decide.mjs";
import { mediaResolver } from "../lib/media.mjs";
import { createPusher } from "../lib/push-unit.mjs";
import { buildUnits, parentsFirst } from "../lib/units.mjs";

const EMPTY = { menus: [], redirects: [], terms: {}, entries: {}, homepage: {} };
const image = (ref) => ({ $media: { file: "logo.webp", alt: "Logo", ...ref } });

function seedDir(t) {
	const dir = mkdtempSync(path.join(os.tmpdir(), "seed-push-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	writeFileSync(path.join(dir, "logo.webp"), "logo");
	return dir;
}

test("units come in dependency order, named as --replace expects them", (t) => {
	const units = buildUnits({
		seedDir: seedDir(t),
		taxonomies: [{ name: "recipe_category" }],
		content: {
			menus: [{ name: "primary", items: [] }, { name: "primary", locale: "it", items: [] }],
			redirects: [{ source: "/tours" }],
			terms: { recipe_category: [{ slug: "pasta" }] },
			entries: { pages: [{ slug: "privacy-policy", data: {} }] },
			homepage: { partner_logos: [{ logo: image() }] },
		},
	});
	assert.deepEqual(units.map((u) => u.name), [
		"taxonomy:recipe_category", "term:recipe_category/pasta", "pages/privacy-policy", "homepage.partner_logos", "menu:primary", "menu:primary@it", "redirect:/tours",
	]);
	assert.deepEqual(units.flatMap((u) => u.problems), []);
});

test("content the push would store wrong is reported on its own unit", (t) => {
	const dir = seedDir(t);
	const problems = (data, extra) => buildUnits({ seedDir: dir, content: { ...EMPTY, entries: { pages: [{ slug: "a", data, ...extra }] } } })[0].problems.join();
	assert.equal(problems({ gallery: [{ image: image() }] }), "");
	assert.match(problems({ gallery: [{ image: image({ file: "none.webp" }) }] }), /missing file none\.webp/);
	assert.match(problems({ image: image({ file: "../outside.webp" }) }), /inside seed/);
	assert.match(problems({ image: image({ url: "https://x.test/a.png" }) }), /exactly one/);
	assert.match(problems({ body: [{ _type: "image", asset: image() }] }), /rich text image/);
	assert.match(problems({ tour: "$ref:tour-bari" }), /\$ref:tour-bari/);
	assert.match(problems({}, { translationOf: "b" }), /translationOf/);
	const [menu] = buildUnits({ seedDir: dir, content: { ...EMPTY, menus: [{ name: "m", items: [{ type: "custom", children: [{ type: "page", label: "P" }] }] }] } });
	assert.match(menu.problems.join(), /"P" of type "page"/);
});

test("parent terms come before their children", () => {
	assert.deepEqual(parentsFirst([{ slug: "a", parent: "b" }, { slug: "b", parent: "c" }, { slug: "c" }]).map((t) => t.slug), ["c", "b", "a"]);
});

test("$media is resolved at any depth, uploaded once, and keeps its own alt text", async (t) => {
	const uploads = [];
	const upload = async (bytes, filename, options) => {
		uploads.push([String(bytes), filename, options.alt]);
		return { id: "m1", alt: "Library", caption: null, width: 1, height: 2, mimeType: "image/webp", filename, storageKey: "k.webp" };
	};
	const resolve = mediaResolver({ seedDir: seedDir(t), upload });
	const data = await resolve({ title: "T", none: null, list: [{ logo: image() }, { logo: image({ alt: undefined }) }] });
	assert.deepEqual(uploads, [["logo", "logo.webp", "Logo"]]);
	assert.deepEqual(data.list[0].logo, {
		provider: "local", id: "m1", alt: "Logo", caption: undefined, width: 1, height: 2, mimeType: "image/webp", filename: "logo.webp", meta: { storageKey: "k.webp" },
	});
	assert.equal(data.list[1].logo.alt, "Library");
	assert.equal(data.none, null);
	await assert.rejects(resolve({ logo: image({ file: "none.webp" }) }), /ENOENT/);
});

test("stored content matches the seed despite new keys, database booleans and added properties", () => {
	const block = (k, href = "/a") => ({ _type: "block", _key: k, markDefs: [{ _key: `${k}m`, href }], children: [{ _key: `${k}s`, text: "x", marks: ["strong", `${k}m`] }] });
	assert.ok(matchesSeed({ body: [block("a")], vegan: true, logo: image() }, { body: [block("b")], vegan: 1, logo: { provider: "local", id: "1", alt: "Logo" }, extra: "x" }));
	assert.ok(!matchesSeed(block("a"), block("a", "/b")));
	assert.ok(!matchesSeed({ logo: image() }, { logo: { provider: "local", alt: "Other" } }));
	assert.ok(!matchesSeed({ list: [1] }, { list: [1, 2] }));
	assert.ok(!matchesSeed({ vegan: true }, { vegan: 0 }));
});

test("only an untouched draft with the seed's data counts as an interrupted run", () => {
	const seed = { data: { title: "T" } };
	const item = { status: "draft", version: 1, data: { title: "T" } };
	assert.ok(isOwnUnfinishedEntry(item, seed));
	assert.ok(!isOwnUnfinishedEntry({ ...item, version: 2 }, seed));
	assert.ok(!isOwnUnfinishedEntry({ ...item, data: { title: "Flavia's" } }, seed));
	assert.ok(!isOwnUnfinishedEntry({ ...item, draftRevisionId: "r" }, seed));
	assert.ok(!isOwnUnfinishedEntry(item, { ...seed, status: "draft" }));
});

test("a homepage field is filled only when empty, and an editor's draft is never published", () => {
	const decide = (o) => decideHomepageField({ published: true, live: {}, draft: null, field: "logos", seed: ["a"], ...o });
	const outcome = ({ skip, write, publish }) => (skip ? "skip" : `${write ? "write" : ""}${publish ? "+publish" : ""}`);
	assert.equal(outcome(decide({})), "write+publish");
	assert.equal(outcome(decide({ live: { logos: [] } })), "write+publish");
	assert.equal(outcome(decide({ live: { logos: ["b"] } })), "skip");
	assert.equal(outcome(decide({ live: { logos: ["b"] }, replace: true })), "write+publish");
	assert.equal(outcome(decide({ published: false })), "write");
	assert.equal(outcome(decide({ live: { t: 1 }, draft: { t: 2 } })), "write");
	assert.equal(outcome(decide({ live: { t: 1 }, draft: { t: 2 }, replace: true })), "write");
	assert.equal(outcome(decide({ live: { t: 1 }, draft: { t: 2, logos: ["a"] } })), "skip");
	assert.equal(outcome(decide({ live: { t: 1 }, draft: { t: 1, logos: ["a"] } })), "+publish");
	assert.equal(outcome(decide({ live: { t: 1 }, draft: { t: 1, logos: ["editor"] } })), "skip");
});

test("a menu without items, or labelled unfinished, is filled again", () => {
	assert.ok(isUnfinishedMenu({ label: "Footer", items: [] }));
	assert.ok(isUnfinishedMenu({ label: unfinishedMenuLabel("Footer"), items: [{}] }));
	assert.ok(!isUnfinishedMenu({ label: "Footer", items: [{}] }));
});

/** `routes`: { "GET /path": data | () => data }; anything else is a 404. */
function fakeServer(routes) {
	const writes = [];
	const request = async (method, url, body) => {
		if (method !== "GET") writes.push([`${method} ${url}`, body]);
		const route = routes[`${method} ${url.split("?")[0]}`];
		if (route === undefined) throw Object.assign(new Error("not found"), { status: 404, code: "NOT_FOUND" });
		return typeof route === "function" ? route() : route;
	};
	return { writes, server: { request, client: { mediaUpload: () => assert.fail("uploaded") } } };
}
const page = { kind: "entry", name: "pages/a", collection: "pages", locale: "en", problems: [], seed: { slug: "a", data: { title: "A" } } };

test("an entry is created as a draft and then published at the revision it was created with", async () => {
	const { server, writes } = fakeServer({ "GET /content/pages": { items: [] }, "GET /content/pages/trash": { items: [] }, "POST /content/pages": { item: { id: "1" }, _rev: "r1" }, "POST /content/pages/1/publish": {} });
	assert.equal((await createPusher(server, {})(page)).status, "created");
	assert.deepEqual(writes.map(([call]) => call), ["POST /content/pages", "POST /content/pages/1/publish"]);
	assert.deepEqual(writes[1][1], { _rev: "r1" });
});

test("a dry run and an entry in the trash write nothing", async () => {
	const routes = { "GET /content/pages": { items: [] }, "GET /content/pages/trash": { items: [] } };
	const dry = fakeServer(routes);
	assert.equal((await createPusher(dry.server, { dryRun: true })(page)).status, "created");
	assert.deepEqual(dry.writes, []);
	const trashed = fakeServer({ ...routes, "GET /content/pages/trash": { items: [{ slug: "a", locale: "en" }] } });
	const push = createPusher(trashed.server, {});
	assert.match((await push(page)).note, /trash/);
	assert.equal((await push(page, { replace: true })).status, "failed");
	assert.deepEqual(trashed.writes, []);
});

test("a missing collection asks for a schema deploy", async () => {
	const result = await createPusher(fakeServer({}).server, {})(page);
	assert.equal(result.status, "failed");
	assert.match(result.note, /deploy the schema/);
});

test("a conflict reads the site again and retries", async () => {
	let taken = false;
	const { server } = fakeServer({
		"GET /redirects": () => ({ items: taken ? [{ id: "1", source: "/a" }] : [] }),
		"POST /redirects": () => {
			taken = true;
			throw Object.assign(new Error("exists"), { status: 409, code: "CONFLICT" });
		},
	});
	const redirect = { kind: "redirect", name: "redirect:/a", locale: "en", problems: [], seed: { source: "/a", destination: "/b" } };
	assert.equal((await createPusher(server, {})(redirect)).status, "skipped");
});
