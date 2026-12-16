/**
 * Public route map — single source for collection→path, reserved root
 * segments, locale page allowlist, and the urlPatterns seed must match.
 * Call-site helpers (catalog, entry, training, legal) build the same paths;
 * keep free of other src imports so Node scripts (sync-locale-pages,
 * schema:check) can load this file under type-stripping without extension
 * resolution games.
 */

type PublicCollectionRoute = {
	urlPattern: string;
	/** Root segment that must not be served as a `pages` catch-all slug. */
	reservedSegment?: string;
	/** Root `src/pages/` files to mirror under `it/`. */
	localePages?: readonly string[];
	path: (slug: string) => string;
};

const FIXED_LOCALE_PAGES = ["index.astro", "404.astro"] as const;
const FIXED_RESERVED_SEGMENTS = [
	"it",
	"_emdash",
	"_astro",
	"_server-islands",
	"api",
] as const;

/** Formazione landing lives as a `pages` entry at this slug (ADR-0003 / 0010). */
export const TRAINING_PAGE_SLUG = "training";

/**
 * Legal policy pages live as `pages` entries at these slugs (ADR-0012 / D4–D5).
 * Ordered for future footer nav; not in RESERVED_ROOT_SEGMENTS — `[slug].astro` serves them.
 */
export const LEGAL_PAGE_SLUGS = [
	"privacy-policy",
	"cookies-policy",
	"terms-of-service",
] as const;
export type LegalPageSlug = (typeof LEGAL_PAGE_SLUGS)[number];

const PUBLIC_COLLECTIONS: Record<string, PublicCollectionRoute> = {
	homepage: {
		urlPattern: "/",
		path: () => "",
	},
	tours: {
		urlPattern: "/tours/{slug}",
		reservedSegment: "tours",
		localePages: ["tours/index.astro", "tours/[slug].astro"],
		path: (slug) => (slug ? `tours/${slug}` : "tours"),
	},
	libri: {
		urlPattern: "/books/{slug}",
		reservedSegment: "books",
		localePages: ["books/[slug].astro"],
		// No books hub: empty slug yields "" (language switcher falls through).
		path: (slug) => (slug ? `books/${slug}` : ""),
	},
	pages: {
		urlPattern: "/{slug}",
		localePages: ["[slug].astro"],
		path: (slug) => slug,
	},
};

// Mirror of i18n/ui `locales` for defensive slug stripping only — do not import
// ui here (Node ESM cannot resolve extensionless .ts from this graph).
const LOCALE_CODES = ["en", "it"] as const;

/**
 * Strip leading slashes and accidental locale prefixes from an entry id/slug
 * before joining a public path. Owned here so call sites and contentPublicPath
 * share one normalizer (formerly duplicated as i18n `entrySlug`).
 */
export function entrySlug(raw: string | null | undefined): string {
	let s = (raw ?? "").replace(/^\/+/, "");
	const lead = new RegExp(`^(${LOCALE_CODES.join("|")})/`, "i");
	while (lead.test(s)) {
		s = s.replace(lead, "");
	}
	return s;
}

/** Map EmDash collection → public path under a locale for the language switcher. */
export function contentPublicPath(
	collection: string,
	slug: string | null | undefined,
): string {
	const s = entrySlug(slug);
	const route = PUBLIC_COLLECTIONS[collection];
	if (!route) return s;
	return route.path(s);
}

export type PublicContentRef = {
	collection: string;
	slug: string;
};

/** Normalize to a leading slash, no trailing slash (except `/`). */
function normalizePublicPathname(pathname: string): string {
	const withLead = pathname.startsWith("/") ? pathname : `/${pathname}`;
	if (withLead.length > 1 && withLead.endsWith("/")) {
		return withLead.slice(0, -1);
	}
	return withLead || "/";
}

/**
 * Inverse of entry {@link contentPublicPath}: locale-stripped pathname →
 * collection + slug when the path is an entry URL (not home/catalog/hub).
 */
export function matchPublicContentPath(
	pathname: string,
): PublicContentRef | null {
	const path = normalizePublicPathname(pathname);

	const tour = /^\/tours\/([^/]+)$/.exec(path);
	if (tour?.[1]) return { collection: "tours", slug: tour[1] };

	const book = /^\/books\/([^/]+)$/.exec(path);
	if (book?.[1]) return { collection: "libri", slug: book[1] };

	const page = /^\/([^/]+)$/.exec(path);
	if (page?.[1] && !RESERVED_ROOT_SEGMENTS.has(page[1])) {
		return { collection: "pages", slug: page[1] };
	}

	return null;
}

/** Catalogo Tour index path (no leading slash; pass through `localePath`). */
export function toursCatalogPath(): string {
	return contentPublicPath("tours", "");
}

/** Scheda Tour path for an entry id or slug. */
export function tourEntryPath(slug: string | null | undefined): string {
	return contentPublicPath("tours", slug);
}

/** Scheda Edizione path for an entry id or slug. */
export function bookEntryPath(slug: string | null | undefined): string {
	return contentPublicPath("libri", slug);
}

/** Formazione landing path (`pages` entry at {@link TRAINING_PAGE_SLUG}). */
export function trainingPath(): string {
	return contentPublicPath("pages", TRAINING_PAGE_SLUG);
}

/** Legal policy path (`pages` entry at a {@link LEGAL_PAGE_SLUGS} slug). */
export function legalPagePath(slug: LegalPageSlug): string {
	return contentPublicPath("pages", slug);
}

/** Root segments served by dedicated Astro routes or platform prefixes. */
export const RESERVED_ROOT_SEGMENTS: ReadonlySet<string> = new Set([
	...FIXED_RESERVED_SEGMENTS,
	...Object.values(PUBLIC_COLLECTIONS).flatMap((route) =>
		route.reservedSegment ? [route.reservedSegment] : [],
	),
]);

/** Relative to `src/pages/` — default-locale pages mirrored under `it/`. */
export const LOCALE_PAGE_ALLOWLIST: readonly string[] = [
	...FIXED_LOCALE_PAGES,
	...Object.values(PUBLIC_COLLECTIONS).flatMap((route) =>
		route.localePages ? [...route.localePages] : [],
	),
];

/**
 * Seed collections with a public urlPattern must match this map (and every
 * mapped collection must appear in seed). Used by schema:check / generate.
 */
export function lintSeedPublicRoutes(
	collections: readonly { slug?: string; urlPattern?: string | null }[],
): { code: string; message: string }[] {
	const errors: { code: string; message: string }[] = [];
	const bySlug = new Map<string, { urlPattern?: string | null }>();
	for (const c of collections) {
		if (typeof c.slug === "string") bySlug.set(c.slug, c);
	}

	for (const [slug, route] of Object.entries(PUBLIC_COLLECTIONS)) {
		const seedCol = bySlug.get(slug);
		if (!seedCol) {
			errors.push({
				code: "PUBLIC_ROUTES_SEED",
				message: `seed missing collection "${slug}" required by public routes (urlPattern ${route.urlPattern})`,
			});
			continue;
		}
		const actual = seedCol.urlPattern ?? null;
		if (actual !== route.urlPattern) {
			errors.push({
				code: "PUBLIC_ROUTES_SEED",
				message: `collection "${slug}" urlPattern ${JSON.stringify(actual)} does not match public routes ${JSON.stringify(route.urlPattern)}`,
			});
		}
	}

	for (const c of collections) {
		if (!c.slug || c.urlPattern == null || c.urlPattern === "") continue;
		if (!(c.slug in PUBLIC_COLLECTIONS)) {
			errors.push({
				code: "PUBLIC_ROUTES_SEED",
				message: `collection "${c.slug}" has urlPattern ${JSON.stringify(c.urlPattern)} but is not in the public routes map`,
			});
		}
	}

	return errors;
}
