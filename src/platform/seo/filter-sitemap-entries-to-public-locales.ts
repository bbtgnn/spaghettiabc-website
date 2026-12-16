import { isPublicLocale } from "../public-locales.ts";

/**
 * Drop sitemap rows (and hreflang siblings) for locales that are not on the
 * public allowlist — ADR 0013 keeps CMS/Astro bilingual while SEO stays EN-only.
 */
export function filterSitemapEntriesToPublicLocales<T extends { locale: string }>(
	entries: readonly T[],
): T[] {
	return entries.filter((entry) => isPublicLocale(entry.locale));
}
