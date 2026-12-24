/**
 * Reads the seed folders. No server and no writes.
 *
 *   seed/seed.json  schema only
 *   seed/content/   real content: `content:push` sends it to a site
 *   seed/demo/      test data for local dev; never leaves this machine
 *
 * Every `$media.file` is relative to `seed/`, the folder `emdash seed` resolves it from.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { markdownToPortableText } from "emdash/client";

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const readJsonIfExists = (file, fallback) => (existsSync(file) ? readJson(file) : fallback);
const filesIn = (dir, ext) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(ext)).sort() : []);

/** `# Title` + body -> a published `pages` entry with one text block. The file name is the slug. */
export function pageFromMarkdown(slug, markdown, locale) {
	const match = markdown.match(/^#\s+(.+)\n/);
	if (!match) throw new Error(`content/pages/${slug}.md must start with "# Title"`);
	return {
		id: slug,
		slug,
		locale,
		status: "published",
		data: {
			title: match[1].trim(),
			content: [
				{
					_type: "editorial_prose",
					_version: 1,
					_key: `${slug}-prose`,
					body: markdownToPortableText(markdown.slice(match[0].length)),
				},
			],
		},
	};
}

/**
 * Real content, in EmDash seed shapes.
 * -> {
 *   menus, redirects,                 seed `menus` / `redirects`
 *   terms: { [taxonomy]: SeedTerm[] } from content/terms/<taxonomy>.json (the definition is in seed.json)
 *   entries: { [collection]: SeedEntry[] } from content/entries/<collection>.json and content/pages/*.md
 *   homepage: { [field]: value }      fields to fill on the homepage entry, which is otherwise Flavia's
 * }
 */
export function loadContent(seedDir, locale = "en") {
	const dir = path.join(seedDir, "content");
	const byName = (folder) =>
		Object.fromEntries(filesIn(path.join(dir, folder), ".json").map((f) => [path.basename(f, ".json"), readJson(path.join(dir, folder, f))]));

	const entries = byName("entries");
	const pages = filesIn(path.join(dir, "pages"), ".md").map((f) =>
		pageFromMarkdown(path.basename(f, ".md"), readFileSync(path.join(dir, "pages", f), "utf8"), locale),
	);
	if (pages.length) entries.pages = [...(entries.pages ?? []), ...pages];

	return {
		menus: readJsonIfExists(path.join(dir, "menus.json"), []),
		redirects: readJsonIfExists(path.join(dir, "redirects.json"), []),
		terms: byName("terms"),
		entries,
		homepage: readJsonIfExists(path.join(dir, "homepage.json"), {}),
	};
}

/**
 * Schema + real content + demo data as one EmDash seed, for a local database. A folder whose `seed.json` still holds
 * everything composes to itself, which is what lets `schema:rehearse` seed from a base older than the split.
 */
export function composeSeed(seedDir) {
	const schema = readJson(path.join(seedDir, "seed.json"));
	const real = loadContent(seedDir, schema.defaultLocale);
	const demo = readJsonIfExists(path.join(seedDir, "demo", "demo.json"), {});

	const seed = { ...schema, ...demo };
	if (real.menus.length) seed.menus = real.menus;
	if (real.redirects.length) seed.redirects = real.redirects;

	const terms = new Map(Object.entries(real.terms));
	seed.taxonomies = (schema.taxonomies ?? []).map((t) => (terms.has(t.name) ? { ...t, terms: terms.get(t.name) } : t));
	for (const name of terms.keys())
		if (!seed.taxonomies.some((t) => t.name === name)) throw new Error(`content/terms/${name}.json has no taxonomy "${name}" in seed.json`);

	// Demo collections come first: their order is what lets `$ref`s resolve.
	const content = { ...(seed.content ?? {}) };
	for (const [collection, list] of Object.entries(real.entries)) content[collection] = [...(content[collection] ?? []), ...list];
	for (const [collection, list] of Object.entries(content)) {
		const seen = new Set();
		for (const { slug, locale } of list) {
			const key = `${slug} (${locale ?? schema.defaultLocale})`;
			if (seen.has(key)) throw new Error(`${collection}/${key} is seeded twice: keep it in content/ or in demo/, not both`);
			seen.add(key);
		}
	}
	if (Object.keys(real.homepage).length) {
		if (!content.homepage?.length) throw new Error("content/homepage.json needs a homepage entry in demo/demo.json");
		content.homepage = content.homepage.map((e) => ({ ...e, data: { ...e.data, ...real.homepage } }));
	}
	seed.content = content;
	return seed;
}
