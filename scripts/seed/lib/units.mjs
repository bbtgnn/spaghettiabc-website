/**
 * The seed content as an ordered list of units, the smallest things `content:push` creates, skips or replaces.
 * Pure: no server.
 *
 * Unit { kind, name, locale, seed, problems, ...keys }; `name` is what is printed and what `--replace` accepts.
 * `problems` are things the seed format allows and the push does not: the unit fails instead of being stored wrong.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { isMediaRef, mediaProblem } from "./media.mjs";

const NOT_PUSHABLE = "is not supported by content:push";

function* walk(value) {
	yield value;
	if (isMediaRef(value)) yield* walk(value.darkVariant);
	else if (value && typeof value === "object") for (const v of Object.values(value)) yield* walk(v);
}

function dataProblems(data, seedDir) {
	const problems = new Set();
	for (const v of walk(data)) {
		if (typeof v === "string" && v.startsWith("$ref:")) problems.add(`${v} ${NOT_PUSHABLE}`);
		// The seeder rewrites these blocks with an EmDash function that is not public.
		if (["image", "gallery"].includes(v?._type) && [...walk(v)].some(isMediaRef)) problems.add(`$media in a rich text ${v._type} block ${NOT_PUSHABLE}`);
		if (isMediaRef(v)) {
			const problem = mediaProblem(v.$media, seedDir) ?? (v.$media.file && !existsSync(path.join(seedDir, v.$media.file)) ? `missing file ${v.$media.file}` : null);
			if (problem) problems.add(problem);
		}
	}
	return [...problems];
}

const unsupportedKeys = (seed, keys) => keys.filter((k) => seed[k] !== undefined).map((k) => `"${k}" ${NOT_PUSHABLE}`);

function menuProblems(items = []) {
	return items.flatMap((item) => [
		...(item.type === "custom" ? [] : [`menu item "${item.label}" of type "${item.type}" ${NOT_PUSHABLE}`]),
		...unsupportedKeys(item, ["translationOf"]),
		...menuProblems(item.children),
	]);
}

/** Parents before children: a child term is created with its parent's id. */
export function parentsFirst(terms) {
	const bySlug = new Map(terms.map((t) => [t.slug, t]));
	const done = new Set();
	const out = [];
	const visit = (term) => {
		if (done.has(term)) return;
		done.add(term);
		if (bySlug.has(term.parent)) visit(bySlug.get(term.parent));
		out.push(term);
	};
	terms.forEach(visit);
	return out;
}

/** `content` is what `loadContent` returns, `taxonomies` the definitions in seed.json. */
export function buildUnits({ content, taxonomies = [], defaultLocale = "en", seedDir }) {
	const units = [];
	const add = (kind, name, seed, keys, problems) => {
		const locale = seed.locale ?? defaultLocale;
		units.push({ kind, name: locale === defaultLocale ? name : `${name}@${locale}`, locale, seed, problems, ...keys });
	};

	for (const def of taxonomies) add("taxonomy", `taxonomy:${def.name}`, def, {}, unsupportedKeys(def, ["translationOf"]));
	for (const [taxonomy, terms] of Object.entries(content.terms))
		for (const term of parentsFirst(terms)) add("term", `term:${taxonomy}/${term.slug}`, term, { taxonomy }, unsupportedKeys(term, ["translationOf"]));
	for (const [collection, entries] of Object.entries(content.entries))
		for (const entry of entries)
			add("entry", `${collection}/${entry.slug ?? entry.id}`, entry, { collection }, [
				...(entry.slug ? [] : ["an entry needs a slug: it is how a second run finds it"]),
				...unsupportedKeys(entry, ["translationOf", "bylines"]),
				...dataProblems(entry.data, seedDir),
			]);
	for (const { collection, slug, field, value } of content.fields)
		add("field", `${collection}.${field}`, { value }, { collection, slug, field }, dataProblems(value, seedDir));
	for (const menu of content.menus) add("menu", `menu:${menu.name}`, menu, {}, [...unsupportedKeys(menu, ["translationOf"]), ...menuProblems(menu.items)]);
	for (const redirect of content.redirects) add("redirect", `redirect:${redirect.source}`, redirect, {}, []);

	return units;
}
