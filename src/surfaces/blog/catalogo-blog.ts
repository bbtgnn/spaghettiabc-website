/**
 * Modello Catalogo Blog: published Articoli as titled links, plus intro / empty
 * copy and numbered pagination. The route loads entries; CatalogoBlog renders.
 * The listing image is the first `editorial_hero` that carries a media id —
 * Blog has no separate cover field. Publication date is EmDash `data.publishedAt`
 * (from `published_at`), not a Blog field.
 */
import type { CatalogPager } from "../../platform/catalog-pager/catalog-pager.ts";
import { paginateCatalog } from "../../platform/catalog-pager/paginate-catalog.ts";
import { uiTerm, type Locale } from "../../platform/i18n/ui.ts";
import { blogCatalogPath, blogEntryPath } from "../../platform/public-routes.ts";
import { EDITORIAL_HERO_TYPE } from "../editorial/editorial-kit-membership.ts";

const PAGE_SIZE = 10;

export type CatalogoBlogImage = {
	id: string;
	src?: string;
	alt?: string;
	width?: number;
	height?: number;
};

type CatalogoBlogBlock = {
	_type?: string;
	image?: CatalogoBlogImage | null;
};

export type CatalogoBlogEntry = {
	id: string;
	data: {
		slug?: string | null;
		title?: string | null;
		content?: readonly CatalogoBlogBlock[] | null;
		publishedAt?: Date | string | null;
	};
};

export type CatalogoBlogPublished = {
	datetime: string;
	label: string;
};

export type CatalogoBlogItem = {
	id: string;
	title: string;
	href: string;
	image?: CatalogoBlogImage;
	published?: CatalogoBlogPublished;
};

export type CatalogoBlogIntro = {
	title: string;
	lede: string;
};

/** CMS title/subtitle from Impostazioni sito; empty values fall back to ui.ts. */
export type CatalogoBlogCmsIntro = {
	title?: string | null;
	subtitle?: string | null;
};

export type CatalogoBlogEmpty = {
	message: string;
};

export type CatalogoBlogModel = {
	intro: CatalogoBlogIntro;
	items: CatalogoBlogItem[];
	empty: CatalogoBlogEmpty;
	pager: CatalogPager | null;
};

function heroImage(
	content: CatalogoBlogEntry["data"]["content"],
): CatalogoBlogImage | undefined {
	if (!Array.isArray(content)) return undefined;
	for (const block of content) {
		if (block?._type !== EDITORIAL_HERO_TYPE) continue;
		const image = block.image;
		const id = image?.id?.trim();
		if (!image || !id) continue;
		return image;
	}
	return undefined;
}

function publishedDate(
	value: CatalogoBlogEntry["data"]["publishedAt"],
): Date | undefined {
	if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
	if (typeof value === "string" && value.trim()) {
		const date = new Date(value);
		if (!Number.isNaN(date.getTime())) return date;
	}
	return undefined;
}

function formatPublished(date: Date, locale: Locale): CatalogoBlogPublished {
	return {
		datetime: date.toISOString(),
		label: new Intl.DateTimeFormat(locale, {
			day: "numeric",
			month: "long",
			year: "numeric",
			timeZone: "UTC",
		}).format(date),
	};
}

function mapItems(
	entries: readonly CatalogoBlogEntry[],
	locale: Locale,
	toHref: (path: string) => string,
): CatalogoBlogItem[] {
	return entries.flatMap((entry) => {
		const slug = entry.data.slug?.trim() || entry.id;
		const title = entry.data.title?.trim();
		if (!slug || !title) return [];
		const image = heroImage(entry.data.content);
		const published = publishedDate(entry.data.publishedAt);
		return [
			{
				id: entry.id,
				title,
				href: toHref(blogEntryPath(slug)),
				...(image ? { image } : {}),
				...(published ? { published: formatPublished(published, locale) } : {}),
			},
		];
	});
}

function resolveIntroCopy(
	value: string | null | undefined,
	fallback: string,
): string {
	const trimmed = value?.trim();
	return trimmed ? trimmed : fallback;
}

export function buildCatalogoBlog(
	entries: readonly CatalogoBlogEntry[],
	locale: Locale,
	toHref: (path: string) => string,
	requestedPage?: string | null,
	cmsIntro?: CatalogoBlogCmsIntro | null,
): CatalogoBlogModel {
	const { items, pager } = paginateCatalog(
		locale,
		mapItems(entries, locale, toHref),
		{
			requestedPage,
			pageSize: PAGE_SIZE,
			catalogHref: toHref(blogCatalogPath()),
		},
	);

	return {
		intro: {
			title: resolveIntroCopy(
				cmsIntro?.title,
				uiTerm(locale, "blogCatalogTitle"),
			),
			lede: resolveIntroCopy(
				cmsIntro?.subtitle,
				uiTerm(locale, "blogCatalogLede"),
			),
		},
		items,
		empty: {
			message: uiTerm(locale, "blogCatalogEmpty"),
		},
		pager,
	};
}
