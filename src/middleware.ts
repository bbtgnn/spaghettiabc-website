/**
 * Safety net for non-public locale prefixes (ADR 0013).
 * Locale root (`/it`, `/it/`) → EN home. Deeper `/it/...` paths pass through
 * so Base can 302 to the paired EN entry when content context exists.
 */
import { defineMiddleware } from "astro:middleware";
import { parseLocalePathPrefix } from "./platform/i18n/utils";
import { isPublicLocale } from "./platform/public-locales";

export const onRequest = defineMiddleware((context, next) => {
	// anyTwoLetter: unknown roots like `/fr` still 302 → `/` (pre-DRY behaviour).
	const parsed = parseLocalePathPrefix(context.url.pathname, {
		anyTwoLetter: true,
	});
	if (!parsed) return next();

	if (isPublicLocale(parsed.code)) return next();

	const isLocaleRoot = parsed.rest === "" || parsed.rest === "/";
	if (isLocaleRoot) {
		return context.redirect("/", 302);
	}

	return next();
});
