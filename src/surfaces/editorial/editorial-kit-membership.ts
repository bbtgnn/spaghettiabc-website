import type {
	BlogContentBlock,
	LibriComposedBodyBlock,
	PageContentBlock,
} from "../../../emdash-env";

/**
 * Site-side editorial kit membership (ADR-0010).
 *
 * EmDash still owns seed `blockTypes` and field `allowedTypes`; this module is the
 * single place the render maps follow for shared vs pages-only membership. Keep
 * seed aligned by hand:
 * - `libri.composed_body` → EDITORIAL_KIT_TYPES
 * - `pages.content` and `blog.content` → EDITORIAL_PAGE_TYPES (pages-only + kit)
 *
 * Hero bleed/split adapters are layout of `editorial_hero`, not kit members.
 *
 * `EditorialMembershipSeedSync` fails `typecheck` if membership drifts from
 * emdash-env (generated from seed allowlists).
 */

export const EDITORIAL_HERO_TYPE = "editorial_hero" as const;

/** Shared kit — used by `pages.content` and `libri.composed_body`. */
export const EDITORIAL_KIT_TYPES = [
	"editorial_prose",
	"editorial_split",
	"editorial_image",
	"editorial_gallery",
	"editorial_quote",
	"editorial_duo",
] as const;

/** Pages and Blog — not on `libri.composed_body`. */
export const EDITORIAL_PAGES_ONLY_TYPES = [EDITORIAL_HERO_TYPE] as const;

export const EDITORIAL_PAGE_TYPES = [
	...EDITORIAL_PAGES_ONLY_TYPES,
	...EDITORIAL_KIT_TYPES,
] as const;

export type EditorialKitType = (typeof EDITORIAL_KIT_TYPES)[number];
export type EditorialPagesOnlyType = (typeof EDITORIAL_PAGES_ONLY_TYPES)[number];
export type EditorialPageType = (typeof EDITORIAL_PAGE_TYPES)[number];

type Eq<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Assert<T extends true> = T;

/** Compile-time: membership ↔ emdash-env (seed allowlists). Do not import. */
export type EditorialMembershipSeedSync = [
	Assert<Eq<EditorialKitType, LibriComposedBodyBlock["_type"]>>,
	Assert<Eq<EditorialPageType, PageContentBlock["_type"]>>,
	Assert<Eq<EditorialPageType, BlogContentBlock["_type"]>>,
];
