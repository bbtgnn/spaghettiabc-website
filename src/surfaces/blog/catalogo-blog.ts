/**
 * Modello Catalogo Blog: published Articoli as titled links, plus intro / empty
 * copy. The route loads entries; CatalogoBlog renders.
 */
import { uiTerm, type Locale } from "../../platform/i18n/ui.ts";
import { blogEntryPath } from "../../platform/public-routes.ts";

export type CatalogoBlogEntry = {
	id: string;
	data: {
		slug?: string | null;
		title?: string | null;
	};
};

export type CatalogoBlogItem = {
	id: string;
	title: string;
	href: string;
};

export type CatalogoBlogIntro = {
	title: string;
	lede: string;
};

export type CatalogoBlogEmpty = {
	message: string;
};

export type CatalogoBlogModel = {
	intro: CatalogoBlogIntro;
	items: CatalogoBlogItem[];
	empty: CatalogoBlogEmpty;
};

export function buildCatalogoBlog(
	entries: readonly CatalogoBlogEntry[],
	locale: Locale,
	toHref: (path: string) => string,
): CatalogoBlogModel {
	const items = entries.flatMap((entry) => {
		const slug = entry.data.slug?.trim() || entry.id;
		const title = entry.data.title?.trim();
		if (!slug || !title) return [];
		return [
			{
				id: entry.id,
				title,
				href: toHref(blogEntryPath(slug)),
			},
		];
	});

	return {
		intro: {
			title: uiTerm(locale, "blogCatalogTitle"),
			lede: uiTerm(locale, "blogCatalogLede"),
		},
		items,
		empty: {
			message: uiTerm(locale, "blogCatalogEmpty"),
		},
	};
}
