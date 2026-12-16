/**
 * Non-public locale gate (ADR 0013).
 * Astro forbids Astro.redirect() from layouts under HTML streaming
 * (ResponseSentError) — this middleware is the sole Astro 302 adapter;
 * redirect decision lives in Public locale availability.
 */
import { defineMiddleware } from "astro:middleware";
import { getTranslations } from "emdash";
import { localePath } from "./platform/i18n/utils";
import { redirectTarget } from "./platform/public-locale-availability";
import { emdashResolveEntryId } from "./platform/site-chrome/emdash-resolve-entry-id";

export const onRequest = defineMiddleware(async (context, next) => {
	const target = await redirectTarget(context.url.pathname, {
		resolveEntryId: emdashResolveEntryId,
		lookupTranslations: getTranslations,
		toLocaleHref: localePath,
	});
	if (target === null) return next();
	return context.redirect(target, 302);
});
