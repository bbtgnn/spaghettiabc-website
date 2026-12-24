/** Loads the related Schede Ricetta; `rank-related.ts` decides which ones. */
import {
	getEmDashCollection,
	type CacheHint,
	type CollectionFilter,
} from "emdash";
import type { Locale } from "../../../platform/i18n/ui.ts";
import { buildRecipeCard, type RecipeCard } from "../recipe-card.ts";
import { RELATED_RICETTE_COUNT, rankRelatedRicette } from "./rank-related.ts";

type CurrentRicetta = {
	data: {
		id: string;
		terms?: Record<string, readonly { slug: string }[]>;
	};
};

export type RelatedRicette = {
	cards: RecipeCard[];
	/** The page lists these recipes, so its cache entry must carry their tags. */
	cacheHints: CacheHint[];
};

/** English recipes stand in when the locale has none that match. */
async function loadRecipes(locale: Locale, filter: CollectionFilter) {
	const result = await getEmDashCollection("recipes", { ...filter, locale });
	if (result.entries.length > 0 || locale === "en") return result;
	return getEmDashCollection("recipes", { ...filter, locale: "en" });
}

export async function loadRelatedRicette(
	locale: Locale,
	{ data: { id, terms } }: CurrentRicetta,
): Promise<RelatedRicette> {
	// Not getEntriesByTerm: it runs this same query but drops the cache hint.
	const results = await Promise.all(
		(terms?.recipe_category ?? []).map(({ slug }) =>
			loadRecipes(locale, { where: { recipe_category: slug } }),
		),
	);
	const byTerm = results.map(({ entries }) => entries);
	let related = rankRelatedRicette(id, byTerm);

	// Conditional, not parallel: a recipe with categories almost always has enough
	// matches, and one without has no query above to wait for.
	if (related.length < RELATED_RICETTE_COUNT) {
		const recent = await loadRecipes(locale, {
			orderBy: { published_at: "desc" },
			// One more than needed: the current recipe may be among them.
			limit: RELATED_RICETTE_COUNT + 1,
		});
		results.push(recent);
		related = rankRelatedRicette(id, byTerm, recent.entries);
	}

	return {
		cards: related.map((entry) => buildRecipeCard(locale, entry)),
		cacheHints: results.map(({ cacheHint }) => cacheHint),
	};
}
