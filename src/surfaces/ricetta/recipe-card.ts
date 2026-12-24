/**
 * Shared Ricetta card model: prep time, rest time, and diet marks for Catalogo
 * and related Schede, so a card cannot show different facts on the two surfaces.
 */
import type { Locale } from "../../platform/i18n/ui.ts";
import { readRecipeFacts } from "./recipe-facts.ts";

export type RecipeCardCategory = {
	slug?: string | null;
	label?: string | null;
};

export type RecipeCardSource = {
	id: string;
	hrefSlug: string;
	title: string;
	featuredImage: unknown;
	edit: { title?: object; featured_image?: object };
	categories: RecipeCardCategory[];
	plantBased?: boolean | null;
	glutenFree?: boolean | null;
	ingredients?: string | null;
	prepTime?: string | null;
	restTime?: string | null;
};

export type RecipeCard = {
	id: string;
	hrefSlug: string;
	title: string;
	featuredImage: unknown;
	edit: { title?: object; featured_image?: object };
	/** Prep duration. Empty when unknown. */
	prepTime: string;
	/** Rest / wait duration. Empty when unknown or prep-only. */
	restTime: string;
	plantBased: boolean;
	glutenFree: boolean;
};

export function recipeDietMarks(flags: {
	plantBased?: boolean | null;
	glutenFree?: boolean | null;
}): { plantBased: boolean; glutenFree: boolean } {
	return {
		plantBased: Boolean(flags.plantBased),
		glutenFree: Boolean(flags.glutenFree),
	};
}

export function buildRecipeCard(
	locale: Locale,
	recipe: RecipeCardSource,
): RecipeCard {
	const facts = readRecipeFacts(locale, {
		ingredients: recipe.ingredients,
		prep_time: recipe.prepTime,
		rest_time: recipe.restTime,
	});

	const diet = recipeDietMarks(recipe);

	return {
		id: recipe.id,
		hrefSlug: recipe.hrefSlug,
		title: recipe.title,
		featuredImage: recipe.featuredImage,
		edit: recipe.edit,
		prepTime: facts.prepTime,
		restTime: facts.restTime,
		plantBased: diet.plantBased,
		glutenFree: diet.glutenFree,
	};
}
