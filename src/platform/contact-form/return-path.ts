import { safeConsentReturnPath } from "../consent-gate/index.ts";
import type { Locale } from "../i18n/ui.ts";
import { defaultLocale } from "../i18n/ui.ts";
import { contactPath } from "../public-routes.ts";

/** Form section id — the redirect lands here so the result is on screen. */
export const CONTACT_FORM_ANCHOR = "contact-form";
/** Where the Turnstile consent POST returns, so the loaded check is on screen. */
export const CONTACT_SPAM_CHECK_ANCHOR = "contact-spam-check";

const SUBMIT_STATUSES = ["sent", "error", "invalid", "unverified"] as const;
export type ContactSubmitStatus = (typeof SUBMIT_STATUSES)[number];

export function parseContactSubmitStatus(
	raw: string | null,
): ContactSubmitStatus | null {
	return SUBMIT_STATUSES.find((status) => status === raw) ?? null;
}

/** Default Modulo contatti path before `localePath` (EN unprefixed). */
export function contactPagePathSegment(locale: Locale): string {
	return locale === defaultLocale ? contactPath() : `it/${contactPath()}`;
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
 * Same-origin return path for contact POST (`return` field), then `?status=…#contact-form`.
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
	url.hash = CONTACT_FORM_ANCHOR;
	return `${url.pathname}${url.search}${url.hash}`;
}