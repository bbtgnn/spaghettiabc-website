/**
 * Site-owned per-collection sitemap (overrides EmDash inject).
 * Vendored from emdash `sitemap-[collection].xml.ts`: wrapping the internal GET
 * only returns a Response, so public-locale filtering must happen at emit.
 */

import type { APIRoute } from "astro";
import { getI18nConfig, isI18nEnabled } from "emdash";
// @ts-expect-error — virtual module provided by the EmDash Astro integration
import virtualConfig from "virtual:emdash/config";

import { filterSitemapEntriesToPublicLocales } from "../platform/seo/filter-sitemap-entries-to-public-locales.ts";
import {
	buildSeoImageUrl,
	getPublicSiteUrl,
	getSiteSettingsWithDb,
	handleSitemapData,
	parseCollectionSitemapName,
	resolveLocalizedContentRoutePath,
} from "../platform/seo/emdash-sitemap-internals.ts";

export const prerender = false;

const TRAILING_SLASH_RE = /\/$/;
const AMP_RE = /&/g;
const LT_RE = /</g;
const GT_RE = />/g;
const QUOT_RE = /"/g;
const APOS_RE = /'/g;

export const GET: APIRoute = async ({ params, locals, url }) => {
	const { emdash } = locals;

	const parsed = params.collection ? parseCollectionSitemapName(params.collection) : null;
	if (!parsed) {
		return new Response("<!-- Sitemap not found -->", {
			status: 404,
			headers: { "Content-Type": "application/xml" },
		});
	}
	const { collection: collectionSlug, page } = parsed;

	if (!emdash?.db) {
		return new Response("<!-- EmDash not configured -->", {
			status: 500,
			headers: { "Content-Type": "application/xml" },
		});
	}

	try {
		const settings = await getSiteSettingsWithDb(emdash.db);
		const siteUrl = getPublicSiteUrl(url, emdash.config, settings.url, import.meta.env.BASE_URL);
		const basePath = import.meta.env.BASE_URL.replace(TRAILING_SLASH_RE, "");
		const mediaRoot = basePath ? siteUrl.slice(0, -basePath.length) : siteUrl;

		const result = await handleSitemapData(emdash.db, collectionSlug, { page });

		if (!result.success || !result.data) {
			return new Response("<!-- Failed to generate sitemap -->", {
				status: 500,
				headers: { "Content-Type": "application/xml" },
			});
		}

		const col = result.data.collections[0];
		if (!col) {
			return new Response("<!-- Collection not found or empty -->", {
				status: 404,
				headers: { "Content-Type": "application/xml" },
			});
		}

		const i18nEnabled = isI18nEnabled();
		const i18nConfig = getI18nConfig();

		type Entry = (typeof col.entries)[number];
		const pageEntries = filterSitemapEntriesToPublicLocales(col.entries);
		const groups = new Map<string, Entry[]>();
		const ungrouped: Entry[] = [];
		for (const entry of pageEntries) {
			if (i18nEnabled && entry.translationGroup) {
				const list = groups.get(entry.translationGroup);
				if (list) list.push(entry);
				else groups.set(entry.translationGroup, [entry]);
			} else {
				ungrouped.push(entry);
			}
		}

		const alternatesByGroup = new Map<string, Entry[]>();
		const all = filterSitemapEntriesToPublicLocales([
			...col.entries,
			...col.translations,
		]).toSorted((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
		for (const entry of all) {
			if (!i18nEnabled || !entry.translationGroup) continue;
			const list = alternatesByGroup.get(entry.translationGroup);
			if (list) list.push(entry);
			else alternatesByGroup.set(entry.translationGroup, [entry]);
		}

		const urlByEntry = new Map<string, string | null>();
		const resolveEntryUrl = async (entry: Entry): Promise<string | null> => {
			if (urlByEntry.has(entry.id)) return urlByEntry.get(entry.id) ?? null;
			const absolutePath = await resolveLocalizedContentRoutePath({
				pattern: col.urlPattern,
				collection: col.collection,
				slug: entry.slug || entry.id,
				id: entry.id,
				date: entry.publishedAt,
				locale: entry.locale,
				trailingSlash: virtualConfig?.trailingSlash,
			});
			const absolute = absolutePath === null ? null : `${siteUrl}${absolutePath}`;
			urlByEntry.set(entry.id, absolute);
			return absolute;
		};

		const useXhtml = i18nEnabled;
		const lines: string[] = ['<?xml version="1.0" encoding="UTF-8"?>'];
		lines.push(
			useXhtml
				? '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">'
				: '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
		);

		const writeUrl = async (entry: Entry, siblings: Entry[] | null) => {
			const loc = await resolveEntryUrl(entry);
			if (loc === null) return;

			lines.push("  <url>");
			lines.push(`    <loc>${escapeXml(loc)}</loc>`);
			lines.push(`    <lastmod>${escapeXml(entry.updatedAt)}</lastmod>`);

			if (entry.image) {
				const imageLoc = buildSeoImageUrl(entry.image, mediaRoot);
				lines.push("    <image:image>");
				lines.push(`      <image:loc>${escapeXml(imageLoc)}</image:loc>`);
				lines.push("    </image:image>");
			}

			const alternateEntries = siblings ?? (useXhtml ? [entry] : null);
			if (useXhtml && alternateEntries) {
				for (const sib of alternateEntries) {
					const sibLoc = await resolveEntryUrl(sib);
					if (sibLoc === null) continue;
					lines.push(
						`    <xhtml:link rel="alternate" hreflang="${escapeXml(sib.locale)}" href="${escapeXml(sibLoc)}" />`,
					);
				}

				const defaultSibling =
					i18nConfig && alternateEntries.find((s) => s.locale === i18nConfig.defaultLocale);
				let xDefaultLoc: string | null = null;
				if (defaultSibling) {
					xDefaultLoc = await resolveEntryUrl(defaultSibling);
				}
				if (xDefaultLoc === null) {
					for (const sib of alternateEntries) {
						const sibLoc = await resolveEntryUrl(sib);
						if (sibLoc !== null) {
							xDefaultLoc = sibLoc;
							break;
						}
					}
				}
				if (xDefaultLoc !== null) {
					lines.push(
						`    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(xDefaultLoc)}" />`,
					);
				}
			}

			lines.push("  </url>");
		};

		for (const [group, siblings] of groups) {
			const alternates = alternatesByGroup.get(group) ?? siblings;
			for (const entry of siblings) {
				await writeUrl(entry, alternates);
			}
		}
		for (const entry of ungrouped) {
			await writeUrl(entry, null);
		}

		lines.push("</urlset>");

		return new Response(lines.join("\n"), {
			status: 200,
			headers: {
				"Content-Type": "application/xml; charset=utf-8",
				"Cache-Control": "public, max-age=3600",
			},
		});
	} catch {
		return new Response("<!-- Internal error generating sitemap -->", {
			status: 500,
			headers: { "Content-Type": "application/xml" },
		});
	}
};

function escapeXml(str: string): string {
	return str
		.replace(AMP_RE, "&amp;")
		.replace(LT_RE, "&lt;")
		.replace(GT_RE, "&gt;")
		.replace(QUOT_RE, "&quot;")
		.replace(APOS_RE, "&apos;");
}
