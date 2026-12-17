import { parseLocalePathPrefix } from "../i18n/path-prefix.ts";
import { isPublicLocale } from "./allowlist.ts";

/**
 * EmDash sitemap XML → public locales only (ADR 0013).
 * Drops `<url>` rows whose `<loc>` is under a non-public prefix, and strips
 * non-public xhtml alternates (including `hreflang="it"`). Keeps `en` and
 * `x-default` when the href is still a public URL.
 */
export function projectSitemapXml(xml: string): string {
	const projected = xml.replace(/<url\b[^>]*>[\s\S]*?<\/url>/gi, (block) => {
		const locMatch = block.match(/<loc>([^<]*)<\/loc>/i);
		if (!locMatch) return block;
		if (urlHasNonPublicLocale(decodeXmlText(locMatch[1]))) return "";

		const survivingLocaleHrefs = new Set<string>();
		let next = block.replace(/<xhtml:link\b[^>]*\/?>/gi, (tag) => {
			const hreflang = readAttr(tag, "hreflang");
			const href = readAttr(tag, "href");
			if (!hreflang || href === null) return tag;
			if (hreflang === "x-default") return tag;
			const decodedHref = decodeXmlText(href);
			if (!isPublicLocale(hreflang) || urlHasNonPublicLocale(decodedHref)) {
				return "";
			}
			survivingLocaleHrefs.add(decodedHref);
			return tag;
		});

		next = next.replace(/<xhtml:link\b[^>]*\/?>/gi, (tag) => {
			const hreflang = readAttr(tag, "hreflang");
			if (hreflang !== "x-default") return tag;
			const href = readAttr(tag, "href");
			if (href === null) return "";
			const decodedHref = decodeXmlText(href);
			if (urlHasNonPublicLocale(decodedHref)) return "";
			if (!survivingLocaleHrefs.has(decodedHref)) return "";
			return tag;
		});

		return next;
	});

	// Drop blank lines left by removed tags without eating the next line's indent.
	return projected.replace(/\n[ \t]*(?=\n)/g, "");
}

function urlHasNonPublicLocale(rawUrl: string): boolean {
	const pathname = pathnameOf(rawUrl);
	const parsed = parseLocalePathPrefix(pathname);
	if (!parsed) return false;
	return !isPublicLocale(parsed.code);
}

function pathnameOf(rawUrl: string): string {
	try {
		return new URL(rawUrl).pathname;
	} catch {
		const path = rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`;
		return path.split(/[?#]/, 1)[0] ?? path;
	}
}

function readAttr(tag: string, name: string): string | null {
	const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i"));
	return match ? match[1] : null;
}

function decodeXmlText(value: string): string {
	return value
		.replace(/&amp;/g, "&")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'");
}
