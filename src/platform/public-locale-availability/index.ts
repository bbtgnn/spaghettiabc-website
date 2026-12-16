/**
 * Public locale availability (ADR 0013 / GLOSSARY): which locales the public
 * site exposes — routes, language switcher, SEO. Distinct from CMS/Astro
 * bilingual membership; flip `PUBLIC_LOCALES` to re-enable without deleting.
 */

export {
	PUBLIC_LOCALES,
	type PublicLocale,
	isPublicLocale,
	type LocaleSwitcherPolicy,
	localeSwitcherPolicy,
} from "./allowlist.ts";

export {
	type ResolveEntryId,
	type RedirectTargetDeps,
	redirectTarget,
} from "./redirect.ts";

export {
	projectSitemapEntries,
	projectHreflangAlternates,
} from "./seo.ts";
