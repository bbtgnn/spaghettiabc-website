/**
 * Modello Catalogo Tour: featured-rank order then rest, plus intro / empty / pager
 * copy for presentation. The route loads entries and SEO; CatalogoTour renders.
 */
import { uiTerm, type Locale } from "../../../platform/i18n/ui.ts";

/** Tour shape the ordering rule reads; richer entries pass through unchanged. */
export type CatalogoTourEntry = {
	id: string;
	data: {
		title?: string | null;
	};
};

export type CatalogoTourPagerInput = {
	cursor?: string;
	nextCursor?: string | null;
	catalogHref: string;
};

export type CatalogoTourIntro = {
	title: string;
	lede: string;
};

/** CMS title/subtitle from Impostazioni sito; empty values fall back to ui.ts. */
export type CatalogoTourCmsIntro = {
	title?: string | null;
	subtitle?: string | null;
};

export type CatalogoTourEmpty = {
	message: string;
	createLabel: string;
	createHref: string;
};

export type CatalogoTourPagerLink = {
	href: string;
	label: string;
};

export type CatalogoTourPager = {
	ariaLabel: string;
	first?: CatalogoTourPagerLink;
	next?: CatalogoTourPagerLink;
};

export type CatalogoTourModel<T extends CatalogoTourEntry = CatalogoTourEntry> =
	{
		tours: T[];
		intro: CatalogoTourIntro;
		empty: CatalogoTourEmpty;
		pager: CatalogoTourPager | null;
	};

const CREATE_TOUR_HREF = "/_emdash/admin/content/tours/new";

/**
 * Featured ids first (homepage Sezione Tour order), then remaining by title.
 * Sort applies to the loaded page only — same as the prior route behaviour.
 */
function orderCatalogoTours<T extends CatalogoTourEntry>(
	tours: readonly T[],
	featuredIds: readonly string[],
	locale: Locale,
): T[] {
	const featuredOrder = new Map(
		featuredIds.map((id, index) => [id, index] as const),
	);
	const collatorLocale = locale === "it" ? "it" : "en";
	return [...tours].sort((a, b) => {
		const rankA = featuredOrder.get(a.id) ?? Number.POSITIVE_INFINITY;
		const rankB = featuredOrder.get(b.id) ?? Number.POSITIVE_INFINITY;
		if (rankA !== rankB) return rankA - rankB;
		return (a.data.title ?? "").localeCompare(
			b.data.title ?? "",
			collatorLocale,
		);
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
	pager: CatalogoTourPagerInput | undefined,
): CatalogoTourPager | null {
	if (!pager) return null;
	const { cursor, nextCursor, catalogHref } = pager;
	if (!cursor && !nextCursor) return null;

	return {
		ariaLabel: uiTerm(locale, "tourPagination"),
		first: cursor
			? { href: catalogHref, label: uiTerm(locale, "tourFirstPage") }
			: undefined,
		next: nextCursor
			? {
					href: `${catalogHref}?cursor=${encodeURIComponent(nextCursor)}`,
					label: uiTerm(locale, "tourNextPage"),
				}
			: undefined,
	};
}

/**
 * Build the Modello Catalogo Tour from a loaded page of tours + featured order.
 * Side-effect-free: callers fetch entries and render the returned model.
 */
export function buildCatalogoTour<T extends CatalogoTourEntry>(
	tours: readonly T[],
	featuredIds: readonly string[],
	locale: Locale,
	pager?: CatalogoTourPagerInput,
	cmsIntro?: CatalogoTourCmsIntro | null,
): CatalogoTourModel<T> {
	return {
		tours: orderCatalogoTours(tours, featuredIds, locale),
		intro: {
			title: resolveIntroCopy(
				cmsIntro?.title,
				uiTerm(locale, "tourCatalogTitle"),
			),
			lede: resolveIntroCopy(
				cmsIntro?.subtitle,
				uiTerm(locale, "tourCatalogLede"),
			),
		},
		empty: {
			message: uiTerm(locale, "tourCatalogEmpty"),
			createLabel: uiTerm(locale, "tourCatalogCreate"),
			createHref: CREATE_TOUR_HREF,
		},
		pager: buildPager(locale, pager),
	};
}
