/**
 * Modello Catalogo Ricette: one page of Ricetta cards plus intro / empty / pager.
 * The route loads entries and SEO; CatalogoRicette renders.
 */
import type { CatalogPager } from "../../../platform/catalog-pager/catalog-pager.ts";
import { paginateCatalog } from "../../../platform/catalog-pager/paginate-catalog.ts";
import { uiTerm, type Locale } from "../../../platform/i18n/ui.ts";
import {
	buildRecipeCard,
	type RecipeCard,
	type RecipeCardEntry,
} from "../recipe-card.ts";

export type CatalogoRicettePagerInput = {
	/** Raw `?page=` value. */
	requestedPage?: string | null;
	catalogHref: string;
};

export type CatalogoRicetteIntro = {
	title: string;
	lede: string;
};

export type CatalogoRicetteEmpty = {
	message: string;
	createLabel: string;
	createHref: string;
};

export type CatalogoRicetteModel = {
	intro: CatalogoRicetteIntro;
	recipes: RecipeCard[];
	empty: CatalogoRicetteEmpty;
	pager: CatalogPager | null;
};

const PAGE_SIZE = 20;
const CREATE_RECIPE_HREF = "/_emdash/admin/content/recipes/new";

export function buildCatalogoRicette(
	locale: Locale,
	entries: readonly RecipeCardEntry[],
	{ requestedPage, catalogHref }: CatalogoRicettePagerInput,
): CatalogoRicetteModel {
	const { items, pager } = paginateCatalog(locale, entries, {
		requestedPage,
		pageSize: PAGE_SIZE,
		catalogHref,
	});

	return {
		intro: {
			title: uiTerm(locale, "recipesCatalogTitle"),
			lede: uiTerm(locale, "recipesCatalogLede"),
		},
		recipes: items.map((entry) => buildRecipeCard(locale, entry)),
		empty: {
			message: uiTerm(locale, "recipesCatalogEmpty"),
			createLabel: uiTerm(locale, "recipesCatalogCreate"),
			createHref: CREATE_RECIPE_HREF,
		},
		pager,
	};
}
