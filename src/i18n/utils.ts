/**
 * Locale helpers for #41. Prefer astro:i18n over EmDash internal localizePath.
 * Content entry fallback lives in `./content-entry` (astro-free); re-exported here.
 */
import { getRelativeLocaleUrl } from "astro:i18n";
import {
	CONTENT_FALLBACK_LOCALES,
	contentLocaleChain,
	getEmDashEntryWithFallback,
	resolveLocale,
} from "./content-entry.ts";
import {
	defaultLocale,
	locales,
	type UiKey,
	ui,
} from "./ui.ts";

export {
	CONTENT_FALLBACK_LOCALES,
	contentLocaleChain,
	getEmDashEntryWithFallback,
	resolveLocale,
};

const LOCALE_PREFIX = new RegExp(`^/(${locales.join("|")})(?=/|$)`, "i");

export function t(
	locale: string | undefined | null,
	key: UiKey,
	vars?: Record<string, string | number>,
): string {
	const resolved = resolveLocale(locale);
	let text: string = ui[resolved][key] ?? ui[defaultLocale][key];
	if (vars) {
		for (const [name, value] of Object.entries(vars)) {
			text = text.replaceAll(`{${name}}`, String(value));
		}
	}
	return text;
}

/**
 * Locale-aware site-relative hrefs (EN unprefixed; IT under `/it/...`).
 * External URLs and bare hash/query are left alone; `/path#hash` keeps the hash.
 */
export function localePath(
	locale: string | undefined | null,
	path = "/",
): string {
	const resolved = resolveLocale(locale);

	if (path === "#") return path;
	if (/^(https?:|mailto:|tel:)/i.test(path)) return path;
	if (path.startsWith("#") || path.startsWith("?")) return path;

	const normalized =
		!path || path === "/"
			? "/"
			: path.startsWith("/")
				? path
				: `/${path}`;

	// Admin / EmDash internals stay unprefixed
	if (normalized.startsWith("/_emdash") || normalized.startsWith("/_astro")) {
		return normalized;
	}

	const hashIndex = normalized.indexOf("#");
	const queryIndex = normalized.indexOf("?");
	let cut = -1;
	if (hashIndex >= 0) cut = hashIndex;
	if (queryIndex >= 0 && (cut < 0 || queryIndex < cut)) cut = queryIndex;
	const suffix = cut >= 0 ? normalized.slice(cut) : "";
	const pathOnly = cut >= 0 ? normalized.slice(0, cut) || "/" : normalized;

	const withoutLocale = pathOnly.replace(LOCALE_PREFIX, "") || "/";
	const strip = withoutLocale === "/" ? "/" : withoutLocale.replace(/^\//, "");
	const base = getRelativeLocaleUrl(
		resolved,
		strip === "/" ? undefined : strip,
	);
	return `${base}${suffix}`;
}

export function swapLocalePrefix(
	pathname: string,
	targetLocale: string | undefined | null,
): string {
	const resolved = resolveLocale(targetLocale);
	const match = pathname.match(LOCALE_PREFIX);
	const rest = match ? pathname.slice(match[0].length) || "/" : pathname;
	const strip = rest === "/" ? undefined : rest.replace(/^\//, "");
	return getRelativeLocaleUrl(resolved, strip);
}

export function pathWithoutLocale(pathname: string): string {
	const stripped = pathname.replace(LOCALE_PREFIX, "") || "/";
	return stripped.replace(/^\//, "") || "";
}
