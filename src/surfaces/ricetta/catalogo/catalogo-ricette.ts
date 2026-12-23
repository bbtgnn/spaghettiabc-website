/**
 * Modello Catalogo Ricette: intro / empty / pager copy for presentation.
 * The route loads entries and SEO; CatalogoRicette renders.
 */
import type { CatalogPager } from "../../../platform/catalog-pager/catalog-pager.ts";
import { catalogPageHref } from "../../../platform/catalog-pagination.ts";
import { uiTerm, type Locale } from "../../../platform/i18n/ui.ts";
import {
	buildRecipeCard,
	type RecipeCard,
	type RecipeCardCategory,
	type RecipeCardSource,
} from "../recipe-card.ts";

export type CatalogoRicettePagerInput = {
	page: number;
	totalPages: number;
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
	empty: CatalogoRicetteEmpty;
	pager: CatalogPager | null;
	imageFallbackLabel: string;
	timeLabel: string;
	plantBasedLabel: string;
	glutenFreeLabel: string;
};

export type CatalogoRicettaCategory = RecipeCardCategory;
export type CatalogoRicettaSource = RecipeCardSource;
export type CatalogoRicettaCard = RecipeCard;

export { recipeDietMarks } from "../recipe-card.ts";

const CREATE_RECIPE_HREF = "/_emdash/admin/content/recipes/new";

function buildPager(
	locale: Locale,
	pager: CatalogoRicettePagerInput | undefined,
): CatalogPager | null {
	if (!pager) return null;
	const { page, totalPages, catalogHref } = pager;
	if (totalPages <= 1) return null;

	return {
		ariaLabel: uiTerm(locale, "pagination"),
		start:
			page > 1
				? {
						href: catalogPageHref(catalogHref, page - 1),
						label: uiTerm(locale, "recipesPrevPage"),
					}
				: undefined,
		next:
			page < totalPages
				? {
						href: catalogPageHref(catalogHref, page + 1),
						label: uiTerm(locale, "recipesNextPage"),
					}
				: undefined,
		pages: Array.from({ length: totalPages }, (_, index) => {
			const n = index + 1;
			return {
				href: catalogPageHref(catalogHref, n),
				label: String(n),
				current: n === page,
			};
		}),
	};
}

export function buildCatalogoRicetteCard(
	locale: Locale,
	recipe: CatalogoRicettaSource,
): CatalogoRicettaCard {
	return buildRecipeCard(locale, recipe);
}

export function buildCatalogoRicette(
	locale: Locale,
	pager?: CatalogoRicettePagerInput,
): CatalogoRicetteModel {
	return {
		intro: {
			title: uiTerm(locale, "recipesCatalogTitle"),
			lede: uiTerm(locale, "recipesCatalogLede"),
		},
		empty: {
			message: uiTerm(locale, "recipesCatalogEmpty"),
			createLabel: uiTerm(locale, "recipesCatalogCreate"),
			createHref: CREATE_RECIPE_HREF,
		},
		pager: buildPager(locale, pager),
		imageFallbackLabel: uiTerm(locale, "recipesImageFallback"),
		timeLabel: uiTerm(locale, "recipesTimeLabel"),
		plantBasedLabel: uiTerm(locale, "recipesPlantBased"),
		glutenFreeLabel: uiTerm(locale, "recipesGlutenFree"),
	};
}
