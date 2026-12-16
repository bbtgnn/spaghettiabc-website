import { isPublicLocale } from "../public-locales.ts";

/**
 * Drop head `<link rel="alternate" hreflang>` siblings for locales that are
 * not on the public allowlist — ADR 0013 keeps CMS/Astro bilingual while SEO
 * stays EN-only. Keeps `x-default` only when it points at a surviving public href.
 */
export function filterHreflangAlternatesToPublicLocales<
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
