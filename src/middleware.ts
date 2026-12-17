/**
 * Non-public locale gate (ADR 0013).
 * Astro forbids Astro.redirect() from layouts under HTML streaming
 * (ResponseSentError) — this middleware is the sole Astro 302 adapter;
 * redirect decision lives in Public locale availability.
 *
 * After the gate, sitemap XML from EmDash is projected to PUBLIC_LOCALES
 * (stock inject stays; we only rewrite the response body).
 */
import { defineMiddleware } from "astro:middleware";
import { getTranslations } from "emdash";
import { localePath } from "./platform/i18n/utils";
import {
	projectSitemapXml,
	redirectTarget,
} from "./platform/public-locale-availability";
import { emdashResolveEntryId } from "./platform/site-chrome/emdash-resolve-entry-id";

const SITEMAP_PATH_RE = /^\/sitemap(?:-[^/]+)?\.xml$/;

export const onRequest = defineMiddleware(async (context, next) => {
	const target = await redirectTarget(context.url.pathname, {
		resolveEntryId: emdashResolveEntryId,
		lookupTranslations: getTranslations,
		toLocaleHref: localePath,
	});
	if (target !== null) return context.redirect(target, 302);

	if (!SITEMAP_PATH_RE.test(context.url.pathname)) return next();

	const res = await next();
	const contentType = res.headers.get("content-type") ?? "";
	if (!res.ok || !contentType.includes("xml")) return res;

	const projected = projectSitemapXml(await res.text());
	const headers = new Headers(res.headers);
	headers.delete("content-length");
	return new Response(projected, {
		status: res.status,
		statusText: res.statusText,
		headers,
	});
});
