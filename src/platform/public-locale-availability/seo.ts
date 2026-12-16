import { isPublicLocale } from "./allowlist.ts";

/**
 * Sitemap rows → public locales only (ADR 0013). Sibling hreflang lists use
 * the same projector so hidden locales never appear as alternates.
 */
export function projectSitemapEntries<T extends { locale: string }>(
	entries: readonly T[],
): T[] {
	return entries.filter((entry) => isPublicLocale(entry.locale));
}

/**
 * Head hreflang alternates → public locales only. Keeps `x-default` only when
 * it points at a surviving public href.
 */
export function projectHreflangAlternates<
	T extends { hreflang: string; href: string },
>(alternates: readonly T[]): T[] {
	const localeAlternates = alternates.filter(
		(a) => a.hreflang !== "x-default" && isPublicLocale(a.hreflang),
	);
	const publicHrefs = new Set(localeAlternates.map((a) => a.href));
	const xDefault = alternates.find((a) => a.hreflang === "x-default");
	const result = [...localeAlternates];
	if (xDefault && publicHrefs.has(xDefault.href)) {
		result.push(xDefault);
	}
	return result;
}
