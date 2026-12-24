/**
 * Numbered catalog pages: one page of items plus its pager. Collection queries
 * return `hasMore` rather than a total, so numbered `?page=` links need the
 * whole list and slice it here instead of walking offset pages.
 *
 * Invalid or out-of-range pages clamp in place: generated prefixed locale
 * re-exports render the route as a child component, and `Astro.redirect`
 * from that child crashes.
 */
import { uiTerm, type Locale } from "../i18n/ui.ts";
import type { CatalogPager } from "./catalog-pager.ts";

export type CatalogPageRequest = {
	/** Raw `?page=` value; anything but a plain positive integer means page 1. */
	requestedPage?: string | null;
	pageSize: number;
	/** Catalog path without a query; also the link to page 1. */
	catalogHref: string;
};

export type PaginatedCatalog<T> = {
	items: T[];
	/** Null when everything fits on one page. */
	pager: CatalogPager | null;
};

function parsePage(raw: string | null | undefined): number {
	const value = raw?.trim() ?? "";
	return /^[1-9]\d*$/.test(value) ? Number(value) : 1;
}

export function paginateCatalog<T>(
	locale: Locale,
	items: readonly T[],
	{ requestedPage, pageSize, catalogHref }: CatalogPageRequest,
): PaginatedCatalog<T> {
	const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
	const page = Math.min(parsePage(requestedPage), pageCount);
	const pageItems = items.slice((page - 1) * pageSize, page * pageSize);
	if (pageCount === 1) return { items: pageItems, pager: null };

	const href = (n: number) => (n === 1 ? catalogHref : `${catalogHref}?page=${n}`);

	return {
		items: pageItems,
		pager: {
			ariaLabel: uiTerm(locale, "pagination"),
			start:
				page > 1
					? { href: href(page - 1), label: uiTerm(locale, "paginationPrevious") }
					: undefined,
			next:
				page < pageCount
					? { href: href(page + 1), label: uiTerm(locale, "paginationNext") }
					: undefined,
			pages: Array.from({ length: pageCount }, (_, index) => {
				const n = index + 1;
				return { href: href(n), label: String(n), current: n === page };
			}),
		},
	};
}
