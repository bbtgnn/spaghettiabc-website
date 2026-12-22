/**
 * Modello Catalogo Blog: published Articoli as titled links, plus intro / empty
 * copy and numbered pagination. The route loads entries; CatalogoBlog renders.
 * The listing image is the first `editorial_hero` that carries a media id —
 * Blog has no separate cover field. Publication date is EmDash `data.publishedAt`
 * (from `published_at`), not a Blog field.
 *
 * Collection queries return `hasMore` rather than a total, so numbered `?page=`
 * links slice the locale’s published set here instead of walking offset pages.
 * Invalid or out-of-range pages clamp in place: generated `/it/blog` re-exports
 * this route as a child component, and `Astro.redirect` from that child crashes.
 */
import { uiTerm, type Locale } from "../../platform/i18n/ui.ts";
import { blogCatalogPath, blogEntryPath } from "../../platform/public-routes.ts";
import { EDITORIAL_HERO_TYPE } from "../editorial/editorial-kit-membership.ts";

export const CATALOGO_BLOG_PAGE_SIZE = 10;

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

export type CatalogoBlogPagerLink = {
	href: string;
	label: string;
	current?: boolean;
};

export type CatalogoBlogPager = {
	ariaLabel: string;
	prev?: CatalogoBlogPagerLink;
	next?: CatalogoBlogPagerLink;
	pages: CatalogoBlogPagerLink[];
};

export type CatalogoBlogModel = {
	intro: CatalogoBlogIntro;
	items: CatalogoBlogItem[];
	empty: CatalogoBlogEmpty;
	page: number;
	pageCount: number;
	pager: CatalogoBlogPager | null;
};

export type CatalogoBlogPagerInput = {
	page?: number;
	catalogHref: string;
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

export function parseCatalogoBlogPage(raw: string | null | undefined): number {
	if (!raw) return 1;
	if (!/^[1-9]\d*$/.test(raw.trim())) return 1;
	return Number.parseInt(raw, 10);
}

export function catalogoBlogPageHref(catalogHref: string, page: number): string {
	if (page <= 1) return catalogHref;
	const join = catalogHref.includes("?") ? "&" : "?";
	return `${catalogHref}${join}page=${page}`;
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

function buildPager(
	locale: Locale,
	page: number,
	pageCount: number,
	catalogHref: string,
): CatalogoBlogPager | null {
	if (pageCount <= 1) return null;
	return {
		ariaLabel: uiTerm(locale, "blogPagination"),
		prev:
			page > 1
				? {
						href: catalogoBlogPageHref(catalogHref, page - 1),
						label: uiTerm(locale, "blogPrevPage"),
					}
				: undefined,
		next:
			page < pageCount
				? {
						href: catalogoBlogPageHref(catalogHref, page + 1),
						label: uiTerm(locale, "blogNextPage"),
					}
				: undefined,
		pages: Array.from({ length: pageCount }, (_, index) => {
			const n = index + 1;
			return {
				href: catalogoBlogPageHref(catalogHref, n),
				label: String(n),
				current: n === page,
			};
		}),
	};
}

export function buildCatalogoBlog(
	entries: readonly CatalogoBlogEntry[],
	locale: Locale,
	toHref: (path: string) => string,
	pagerInput?: CatalogoBlogPagerInput,
	cmsIntro?: CatalogoBlogCmsIntro | null,
): CatalogoBlogModel {
	const allItems = mapItems(entries, locale, toHref);
	const pageCount = Math.max(1, Math.ceil(allItems.length / CATALOGO_BLOG_PAGE_SIZE));
	const requested = pagerInput?.page ?? 1;
	const page = Math.min(Math.max(requested, 1), pageCount);
	const start = (page - 1) * CATALOGO_BLOG_PAGE_SIZE;
	const items = allItems.slice(start, start + CATALOGO_BLOG_PAGE_SIZE);
	const catalogHref = pagerInput?.catalogHref ?? toHref(blogCatalogPath());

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
		page,
		pageCount,
		pager: buildPager(locale, page, pageCount, catalogHref),
	};
}
