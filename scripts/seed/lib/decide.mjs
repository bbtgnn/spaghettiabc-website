/** What to do with something that may already be on the site. Pure: the reads and writes are in push-unit.mjs. */
import { isMediaRef } from "./media.mjs";

export const isEmpty = (v) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

/** `_key`s are new on every read of a Markdown page, so a link is known by its position in `markDefs` instead. */
function withoutKeys(value) {
	if (Array.isArray(value)) return value.map(withoutKeys);
	if (typeof value !== "object" || value === null) return value;
	const { _key, ...rest } = value;
	if (Array.isArray(rest.markDefs) && Array.isArray(rest.children)) {
		const position = new Map(rest.markDefs.map((def, i) => [def._key, `markDef ${i}`]));
		rest.children = rest.children.map((span) => (span.marks ? { ...span, marks: span.marks.map((m) => position.get(m) ?? m) } : span));
	}
	return Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, withoutKeys(v)]));
}

function matches(seed, stored) {
	if (isMediaRef(seed)) return stored?.provider === "local" && (seed.$media.alt === undefined || seed.$media.alt === stored.alt);
	if (seed === null || seed === undefined) return stored === null || stored === undefined;
	if (Array.isArray(seed)) return Array.isArray(stored) && stored.length === seed.length && seed.every((v, i) => matches(v, stored[i]));
	if (typeof seed === "object") return typeof stored === "object" && stored !== null && Object.entries(seed).every(([k, v]) => matches(v, stored[k]));
	// Booleans come back from the database as 0 and 1.
	if (typeof seed === "boolean") return seed === stored || Number(seed) === stored;
	return seed === stored || (typeof stored === "boolean" && seed === Number(stored));
}

/**
 * Does the stored value hold what the seed says? Stored objects may have more keys, because EmDash adds some.
 * `$media` compares by alt text: the stored id is only known after an upload.
 */
export const matchesSeed = (seed, stored) => matches(withoutKeys(seed), withoutKeys(stored));

export const wantsPublished = (seed) => (seed.status ?? "published") === "published";

/**
 * The API creates only drafts, so publishing is a second call and a run can die between the two. Such an entry was
 * never saved again (version 1, no revisions) and holds the seed's data; any edit in the admin bumps the version.
 */
export function isOwnUnfinishedEntry(item, seed) {
	return wantsPublished(seed) && item.status === "draft" && item.version === 1 && !item.liveRevisionId && !item.draftRevisionId && matchesSeed(seed.data, item.data);
}

const sameData = (a, b) => matchesSeed(a, b) && matchesSeed(b, a);

/** Is the waiting draft only this script's own write of `data`, left unpublished by a run that died? */
export function isOwnUnpublishedDraft({ live, draft, data }) {
	const rest = (version) => Object.fromEntries(Object.entries(version).filter(([k]) => !(k in data)));
	return matchesSeed(data, draft) && !matchesSeed(data, live) && sameData(rest(live), rest(draft));
}

/**
 * -> { write, publish, note } or { skip }
 * `live` / `draft` are the entry's data; `draft` is null when nothing is waiting to be published.
 */
export function decideHomepageField({ published, live, draft, field, seed, replace }) {
	if (published && draft && isOwnUnpublishedDraft({ live, draft, data: { [field]: seed } })) return { write: false, publish: true, note: "finished an interrupted run" };

	if (!replace) {
		if (!isEmpty(live[field])) return { skip: "already filled" };
		if (draft && !isEmpty(draft[field])) return { skip: "already filled in the homepage's unpublished draft: publish it in the admin" };
	}
	if (!published) return { write: true, publish: false, note: "the homepage is not published: written, not published" };
	if (draft) return { write: true, publish: false, note: "the homepage has unpublished edits: written into that draft, publish it in the admin" };
	return { write: true, publish: true };
}

const UNFINISHED = " [content:push unfinished]";
/** Menu items are created one by one. The label says so until the last one is in, so a later run can tell. */
export const unfinishedMenuLabel = (label) => label + UNFINISHED;
export const isUnfinishedMenu = (menu) => menu.label.endsWith(UNFINISHED) || menu.items.length === 0;
