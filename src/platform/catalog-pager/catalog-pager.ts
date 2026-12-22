/**
 * Shared catalog pager shape. Catalogo Tour fills `start`/`next` from cursor
 * links; Catalogo Blog also fills numbered `pages`. `start`/`next` labels stay
 * on the model for accessible arrow names. Presentation lives in
 * `catalog-pager.astro`.
 */
export type CatalogPagerLink = {
	href: string;
	label: string;
	current?: boolean;
};

export type CatalogPager = {
	ariaLabel: string;
	start?: CatalogPagerLink;
	next?: CatalogPagerLink;
	pages?: readonly CatalogPagerLink[];
};
