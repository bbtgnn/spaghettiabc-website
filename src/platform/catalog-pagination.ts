/** Numbered catalog pages: bare href for page 1, `?page=N` afterwards. */
export function catalogPageHref(catalogHref: string, page: number): string {
	return page <= 1 ? catalogHref : `${catalogHref}?page=${page}`;
}

/** Parse `?page=` from a URL search param; invalid values become 1. */
export function parseCatalogPage(raw: string | null): number {
	const n = Number(raw ?? "1");
	return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

/** Page count for a numbered catalog. Empty catalogs still count as one page. */
export function catalogTotalPages(totalItems: number, perPage: number): number {
	if (perPage < 1) return 1;
	return Math.max(1, Math.ceil(Math.max(0, totalItems) / perPage));
}

/** Keep `?page=` inside the catalog; out-of-range values land on the last page. */
export function clampCatalogPage(page: number, totalPages: number): number {
	const last = Math.max(1, totalPages);
	return Math.min(Math.max(1, page), last);
}
