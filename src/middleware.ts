/**
 * Safety net for non-public locale prefixes (ADR 0013).
 * Locale root (`/it`, `/it/`) → EN home. Deeper `/it/...` paths pass through
 * so Base can 302 to the paired EN entry when content context exists.
 */
import { defineMiddleware } from "astro:middleware";
import { isPublicLocale } from "./platform/public-locales";

export const onRequest = defineMiddleware((context, next) => {
	const { pathname } = context.url;
	const match = pathname.match(/^\/([a-z]{2})(\/|$)/i);
	if (!match) return next();

	const code = match[1].toLowerCase();
	if (isPublicLocale(code)) return next();

	const rest = pathname.slice(match[0].length);
	const isLocaleRoot = rest === "" || rest === "/";
	if (isLocaleRoot) {
		return context.redirect("/", 302);
	}

	return next();
});
