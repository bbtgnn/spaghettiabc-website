/**
 * Non-public locale gate (ADR 0013).
 * Astro forbids Astro.redirect() from layouts under HTML streaming
 * (ResponseSentError) — this middleware is the sole public redirect seam:
 * locale root and deeper `/it/...` → paired EN (else `/`).
 */
import { defineMiddleware } from "astro:middleware";
import { locales, type Locale } from "./platform/i18n/ui";
import { localePath, parseLocalePathPrefix } from "./platform/i18n/utils";
import { isPublicLocale } from "./platform/public-locales";
import { emdashLookupTranslations } from "./platform/site-chrome/emdash-lookup-translations";
import { emdashResolveEntryId } from "./platform/site-chrome/emdash-resolve-entry-id";
import { hiddenLocaleRedirectTarget } from "./platform/site-chrome/hidden-locale-redirect-target";

const KNOWN_LOCALES = new Set<string>(locales);

export const onRequest = defineMiddleware(async (context, next) => {
	// anyTwoLetter: unknown roots like `/fr` still 302 → `/` (pre-DRY behaviour).
	const parsed = parseLocalePathPrefix(context.url.pathname, {
		anyTwoLetter: true,
	});
	if (!parsed) return next();

	if (isPublicLocale(parsed.code)) return next();

	// Unknown two-letter roots have no pairing — EN home only.
	if (!KNOWN_LOCALES.has(parsed.code)) {
		return context.redirect("/", 302);
	}

	const restPath =
		parsed.rest === "" || parsed.rest === "/" ? "/" : parsed.rest;
	const target = await hiddenLocaleRedirectTarget({
		pathname: context.url.pathname,
		restPath,
		currentLocale: parsed.code as Locale,
		targetLocale: "en",
		resolveEntryId: emdashResolveEntryId,
		lookupTranslations: emdashLookupTranslations,
		toLocaleHref: localePath,
	});
	return context.redirect(target, 302);
});
