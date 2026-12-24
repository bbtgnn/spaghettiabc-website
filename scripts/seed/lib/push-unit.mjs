/**
 * Creates, skips or replaces one unit on a site, over the EmDash REST API.
 * Every handler reads first and is safe to run again, which is how conflicts and interrupted runs are handled.
 */
import { setTimeout as sleep } from "node:timers/promises";
import { decideHomepageField, isOwnUnfinishedEntry, isOwnUnpublishedDraft, isUnfinishedMenu, unfinishedMenuLabel, wantsPublished } from "./decide.mjs";
import { mediaResolver } from "./media.mjs";

const enc = encodeURIComponent;
const HOMEPAGE_SLUG = "home";
const MAX_ATTEMPTS = 4;
const RETRYABLE = new Set(["CONFLICT", "REDIRECT_BUSY"]);

/** The scopes the routes used here ask for in EmDash's SCOPE_RULES. `content:write` also covers menus and taxonomies. */
export const TOKEN_HELP =
	"EMDASH_TOKEN must belong to an Admin and have the scopes content:read content:write media:write settings:manage (redirects need the last one and the Admin role)";

const created = (note) => ({ status: "created", note });
const replaced = (note) => ({ status: "replaced", note });
const skipped = (note) => ({ status: "skipped", note });
const failed = (note) => ({ status: "failed", note });

/** -> push(unit, { replace }) => { status, note }. In a dry run nothing is written and the status is what would happen. */
export function createPusher(server, { seedDir, dryRun = false }) {
	const get = (path) => server.request("GET", path);
	const write = (method, path, body) => {
		if (dryRun) throw new Error(`a dry run tried to ${method} ${path}`);
		return server.request(method, path, body);
	};
	const resolveMedia = mediaResolver({
		seedDir,
		upload: (bytes, filename, options) => {
			if (dryRun) throw new Error(`a dry run tried to upload ${filename}`);
			return server.client.mediaUpload(bytes, filename, options);
		},
	});

	// Lists are read once per run; a conflict means one is stale, so a retry reads them again.
	const lists = new Map();
	const cached = (key, load) => {
		if (!lists.has(key)) lists.set(key, load());
		return lists.get(key);
	};
	async function allPages(path) {
		const items = [];
		let cursor;
		do {
			const page = await get(`${path}?${new URLSearchParams({ limit: "100", ...(cursor && { cursor }) })}`);
			items.push(...page.items);
			cursor = page.nextCursor;
		} while (cursor);
		return items;
	}
	const redirects = () => cached("redirects", () => allPages("/redirects"));
	const trash = (collection) => cached(`trash ${collection}`, () => allPages(`/content/${enc(collection)}/trash`));
	const taxonomies = (locale) =>
		cached(`taxonomies ${locale}`, async () => new Map((await get(`/taxonomies?locale=${enc(locale)}`)).taxonomies.map((t) => [t.name, t])));
	const terms = (taxonomy, locale) =>
		cached(`terms ${taxonomy} ${locale}`, async () => {
			const bySlug = new Map();
			const collect = (list) => list.forEach((t) => (bySlug.set(t.slug, t), collect(t.children ?? [])));
			// A taxonomy a dry run would create has no terms to read yet.
			if (!(await taxonomies(locale)).get(taxonomy)?.planned)
				collect((await get(`/taxonomies/${enc(taxonomy)}/terms?includeCounts=false&locale=${enc(locale)}`)).terms);
			return bySlug;
		});

	async function requireCollections(slugs) {
		const missing = [];
		for (const slug of slugs) {
			const exists = await cached(`collection ${slug}`, () =>
				get(`/content/${enc(slug)}?limit=1`).then(
					() => true,
					(e) => {
						if (e.code === "COLLECTION_NOT_FOUND" || e.status === 404) return false;
						throw e;
					},
				),
			);
			if (!exists) missing.push(slug);
		}
		if (missing.length) throw new Error(`the site has no "${missing.join('", "')}" collection: deploy the schema first`);
	}

	async function getEntry(collection, slug, locale) {
		try {
			return await get(`/content/${enc(collection)}/${enc(slug)}?locale=${enc(locale)}`);
		} catch (e) {
			if (e.status === 404) return null;
			throw e;
		}
	}
	const inTrash = async (collection, slug, locale) => (await trash(collection)).some((e) => e.slug === slug && e.locale === locale);
	/** The published and the waiting version. The entry itself does not show edited reference fields; `compare` does. */
	async function versions(collection, item) {
		if (!item.draftRevisionId || item.draftRevisionId === item.liveRevisionId) return { live: item.data, draft: null };
		const { live, draft } = await get(`/content/${enc(collection)}/${enc(item.id)}/compare`);
		return { live: live ?? item.liveData ?? {}, draft };
	}
	const publish = (collection, id, _rev) => write("POST", `/content/${enc(collection)}/${enc(id)}/publish`, { _rev });

	const handlers = {
		async taxonomy({ seed, locale }, { replace }) {
			const known = await taxonomies(locale);
			const exists = known.has(seed.name);
			if (exists && !replace) return skipped("already there");
			await requireCollections(seed.collections ?? []);
			const { label, labelSingular, hierarchical, collections } = seed;
			if (dryRun) known.set(seed.name, { planned: !exists });
			else if (exists) await write("PUT", `/taxonomies/${enc(seed.name)}?locale=${enc(locale)}`, { label, labelSingular, hierarchical, collections });
			else known.set(seed.name, (await write("POST", "/taxonomies", { name: seed.name, label, labelSingular, hierarchical, collections, locale })).taxonomy);
			return exists ? replaced() : created();
		},

		async term({ seed, taxonomy, locale }, { replace }) {
			if (!(await taxonomies(locale)).has(taxonomy)) return failed(`the site has no "${taxonomy}" taxonomy`);
			const known = await terms(taxonomy, locale);
			const exists = known.has(seed.slug);
			if (exists && !replace) return skipped("already there");
			if (seed.parent && !known.has(seed.parent)) return failed(`its parent term "${seed.parent}" is not on the site`);
			const { label, description } = seed;
			const parentId = seed.parent ? known.get(seed.parent).id : null;
			const base = `/taxonomies/${enc(taxonomy)}/terms`;
			if (dryRun) known.set(seed.slug, { planned: !exists });
			else if (exists) await write("PUT", `${base}/${enc(seed.slug)}?locale=${enc(locale)}`, { label, description, parentId });
			else known.set(seed.slug, (await write("POST", base, { slug: seed.slug, label, description, parentId, locale })).term);
			return exists ? replaced() : created();
		},

		async entry({ seed, collection, locale }, { replace }) {
			await requireCollections([collection]);
			for (const [taxonomy, slugs] of Object.entries(seed.taxonomies ?? {})) {
				const known = (await taxonomies(locale)).has(taxonomy) ? await terms(taxonomy, locale) : new Map();
				const missing = slugs.filter((s) => !known.has(s));
				if (missing.length) return failed(`missing terms on the site: ${missing.map((s) => `${taxonomy}/${s}`).join(", ")}`);
			}

			const existing = await getEntry(collection, seed.slug, locale);
			if (!existing) {
				if (await inTrash(collection, seed.slug, locale))
					return replace ? failed("it is in the trash: restore it in the admin, then run again") : skipped("it is in the trash");
				if (dryRun) return created();
				const data = await resolveMedia(seed.data);
				const { item, _rev } = await write("POST", `/content/${enc(collection)}`, { slug: seed.slug, locale, data, taxonomies: seed.taxonomies });
				if (wantsPublished(seed)) await publish(collection, item.id, _rev);
				return created();
			}

			const { item, _rev } = existing;
			if (isOwnUnfinishedEntry(item, seed)) {
				if (!dryRun) {
					// D1 has no transactions, so the entry can be there without its terms. This route does not bump the version.
					for (const [taxonomy, slugs] of Object.entries(seed.taxonomies ?? {})) {
						const known = await terms(taxonomy, locale);
						await write("POST", `/content/${enc(collection)}/${enc(item.id)}/terms/${enc(taxonomy)}`, { termIds: slugs.map((s) => known.get(s).id) });
					}
					await publish(collection, item.id, _rev);
				}
				return created("finished an interrupted run");
			}
			if (!replace) return skipped(item.status === "published" ? "already there" : `already there, not published (${item.status})`);

			const { live, draft } = await versions(collection, item);
			const foreignDraft = item.status === "published" && draft && !isOwnUnpublishedDraft({ live, draft, data: seed.data });
			if (foreignDraft || item.scheduledAt) return failed("it has unpublished or scheduled edits: publish or discard them in the admin, then run again");
			if (!dryRun) {
				const data = await resolveMedia(seed.data);
				const base = `/content/${enc(collection)}/${enc(item.id)}`;
				const saved = await write("PUT", base, { data, taxonomies: seed.taxonomies, _rev });
				if (wantsPublished(seed)) await publish(collection, item.id, saved._rev);
			}
			return replaced();
		},

		async homepage({ seed, field, locale }, { replace }) {
			await requireCollections(["homepage"]);
			const existing = await getEntry("homepage", HOMEPAGE_SLUG, locale);
			if (!existing) {
				const why = (await inTrash("homepage", HOMEPAGE_SLUG, locale))
					? "the homepage is in the trash"
					: `there is no homepage entry with slug "${HOMEPAGE_SLUG}": create it in the admin, then run again`;
				return replace ? failed(why) : skipped(why);
			}
			const { item, _rev } = existing;
			const base = `/content/homepage/${enc(item.id)}`;
			const action = decideHomepageField({ published: item.status === "published", ...(await versions("homepage", item)), field, seed: seed.value, replace });
			if (action.skip) return skipped(action.skip);
			if (!dryRun) {
				const saved = action.write ? await write("PUT", base, { data: { [field]: await resolveMedia(seed.value) }, _rev }) : existing;
				if (action.publish) await publish("homepage", item.id, saved._rev);
			}
			return (replace ? replaced : created)(action.note);
		},

		async menu({ seed, locale }, { replace }) {
			const base = `/menus/${enc(seed.name)}`;
			const query = `?locale=${enc(locale)}`;
			const found = (await get(`/menus${query}`)).some((m) => m.name === seed.name);
			const menu = found ? await get(`${base}${query}`) : null;
			const unfinished = menu !== null && isUnfinishedMenu(menu);
			if (menu && !unfinished && !replace) return skipped("already there");
			const outcome = menu && !unfinished ? replaced() : created(menu ? "it was empty or left unfinished" : undefined);
			if (dryRun) return outcome;

			const label = unfinishedMenuLabel(seed.label);
			if (menu) await write("PUT", `${base}${query}`, { label });
			else await write("POST", "/menus", { name: seed.name, label, locale });
			for (const item of menu?.items ?? []) if (!item.parentId) await write("DELETE", `${base}/items/${enc(item.id)}${query}`);
			const addItems = async (items, parentId) => {
				for (const [sortOrder, { type, label, url, target, titleAttr, cssClasses, children = [] }] of items.entries()) {
					const item = await write("POST", `${base}/items${query}`, { type, label, customUrl: url, target, titleAttr, cssClasses, parentId, sortOrder });
					await addItems(children, item.id);
				}
			};
			await addItems(seed.items);
			await write("PUT", `${base}${query}`, { label: seed.label });
			return outcome;
		},

		async redirect({ seed }, { replace }) {
			const existing = (await redirects()).find((r) => r.source === seed.source);
			if (existing && !replace) return skipped("already there");
			const { source, destination, type, enabled, groupName } = seed;
			if (!dryRun) {
				if (existing) await write("PUT", `/redirects/${enc(existing.id)}`, { destination, type, enabled, groupName });
				else await write("POST", "/redirects", { source, destination, type, enabled, groupName });
			}
			return existing ? replaced() : created();
		},
	};

	return async function push(unit, { replace = false } = {}) {
		if (unit.problems.length) return failed(unit.problems.join("; "));
		for (let attempt = 1; ; attempt++) {
			try {
				return await handlers[unit.kind](unit, { replace });
			} catch (e) {
				if (RETRYABLE.has(e.code) && attempt < MAX_ATTEMPTS) {
					lists.clear();
					await sleep(200 * attempt);
					continue;
				}
				const auth = e.status === 401 || e.status === 403;
				return { ...failed(`${e.code ? `${e.code}: ` : ""}${e.message}${auth ? `. ${TOKEN_HELP}` : ""}`), unauthenticated: e.status === 401 };
			}
		}
	};
}
