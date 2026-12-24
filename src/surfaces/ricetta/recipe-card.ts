/**
 * Shared Ricetta card model: prep time, rest time, and diet marks for Catalogo
 * and related Schede, so a card cannot show different facts on the two surfaces.
 */
import type { Locale } from "../../platform/i18n/ui.ts";
import { readRecipeFacts, type RecipeFactsEntry } from "./recipe-facts.ts";

type RecipeCardEdit = { title?: object; featured_image?: object };

/** The part of a `recipes` entry a card reads; any loaded entry fits as is. */
export type RecipeCardEntry = {
	id: string;
	data: RecipeFactsEntry & {
		title?: string | null;
		featured_image?: unknown;
		plant_based?: boolean | null;
		gluten_free?: boolean | null;
	};
	edit: RecipeCardEdit;
};

export type RecipeCard = {
	hrefSlug: string;
	title: string;
	featuredImage: unknown;
	edit: RecipeCardEdit;
	/** Prep duration. Empty when unknown. */
	prepTime: string;
	/** Rest / wait duration. Empty when unknown or prep-only. */
	restTime: string;
	plantBased: boolean;
	glutenFree: boolean;
};

export function buildRecipeCard(
	locale: Locale,
	entry: RecipeCardEntry,
): RecipeCard {
	const { data } = entry;
	const { prepTime, restTime } = readRecipeFacts(locale, data);

	return {
		hrefSlug: entry.id,
		title: (data.title ?? "").trim(),
		featuredImage: data.featured_image,
		edit: entry.edit,
		prepTime,
		restTime,
		plantBased: Boolean(data.plant_based),
		glutenFree: Boolean(data.gluten_free),
	};
}
