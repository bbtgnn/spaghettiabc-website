import { safeConsentReturnPath } from "../consent-gate/index.ts";
import type { Locale } from "../i18n/ui.ts";
import { defaultLocale } from "../i18n/ui.ts";
import { CONTACT_PAGE_SLUG } from "../public-routes.ts";

export { CONTACT_PAGE_SLUG };

export type ContactSubmitStatus = "sent" | "error" | "invalid";

export function parseContactSubmitStatus(
	raw: string | null,
): ContactSubmitStatus | null {
	if (raw === "sent" || raw === "error" || raw === "invalid") return raw;
	return null;
}

/** Default Modulo contatti path before `localePath` (EN unprefixed). */
export function contactPagePathSegment(locale: Locale): string {
	return locale === defaultLocale ? CONTACT_PAGE_SLUG : `it/${CONTACT_PAGE_SLUG}`;
}

/** Site-relative path to the contact page for redirects when `return` is absent. */
export function defaultContactReturnPath(locale: Locale): string {
	return `/${contactPagePathSegment(locale)}`;
}

/** Infer locale from a safe same-origin return path (`/it/contact`, …). */
export function localeFromReturnPath(path: string): Locale {
	if (path === "/it" || path.startsWith("/it/")) return "it";
	return "en";
}

/**
 * Same-origin return path for contact POST (`return` field), then `?status=`.
 * Reuses consent open-redirect guards.
 */
export function contactRedirectUrl(
	returnRaw: string | null | undefined,
	locale: Locale,
	status: ContactSubmitStatus,
): string {
	const fallback = defaultContactReturnPath(locale);
	const safe = safeConsentReturnPath(returnRaw, fallback);
	const resolvedLocale = localeFromReturnPath(safe);
	const withLocale =
		safe === "/" ? defaultContactReturnPath(resolvedLocale) : safe;

	const url = new URL(withLocale, "https://redirect.invalid");
	url.searchParams.set("status", status);
	return `${url.pathname}${url.search}${url.hash}`;
}