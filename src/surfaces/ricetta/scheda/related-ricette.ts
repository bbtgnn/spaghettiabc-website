/**
 * Related Schede Ricetta: prefer shared recipe_category tags, then fill
 * to exactly RELATED_RICETTE_COUNT from recent recipes.
 */
import { getEmDashCollection, getEntriesByTerm } from "emdash";
import type { Locale } from "../../../platform/i18n/ui.ts";
import { buildRecipeCard, type RecipeCard } from "../recipe-card.ts";

export const RELATED_RICETTE_COUNT = 3;

export type RelatedRicettaTerm = {
	slug?: string | null;
	label?: string | null;
};

export type RelatedRicettaCard = RecipeCard;

type RelatedEntry = {
	id: string;
	data: {
		id?: string;
		title?: string | null;
		featured_image?: unknown;
		ingredients?: string | null;
		prep_time?: string | null;
		rest_time?: string | null;
		plant_based?: boolean | null;
		gluten_free?: boolean | null;
		terms?: { recipe_category?: RelatedRicettaTerm[] };
	};
	edit?: { title?: object; featured_image?: object };
};

function entryDbId(entry: RelatedEntry): string {
	return String(entry.data.id ?? entry.id);
}

function toCard(locale: Locale, entry: RelatedEntry): RelatedRicettaCard {
	return buildRecipeCard(locale, {
		id: entryDbId(entry),
		hrefSlug: entry.id,
		title: (entry.data.title ?? "").trim(),
		featuredImage: entry.data.featured_image ?? null,
		edit: {
			title: entry.edit?.title,
			featured_image: entry.edit?.featured_image,
		},
		categories: entry.data.terms?.recipe_category ?? [],
		plantBased: entry.data.plant_based,
		glutenFree: entry.data.gluten_free,
		ingredients: entry.data.ingredients,
		prepTime: entry.data.prep_time,
		restTime: entry.data.rest_time,
	});
}

async function entriesForTerm(
	termSlug: string,
	locale: Locale,
): Promise<RelatedEntry[]> {
	let entries = (await getEntriesByTerm(
		"recipes",
		"recipe_category",
		termSlug,
		{ locale },
	)) as RelatedEntry[];

	if (entries.length === 0 && locale !== "en") {
		entries = (await getEntriesByTerm(
			"recipes",
			"recipe_category",
			termSlug,
			{ locale: "en" },
		)) as RelatedEntry[];
	}

	return entries;
}

async function recentRecipes(locale: Locale): Promise<RelatedEntry[]> {
	let { entries } = await getEmDashCollection("recipes", {
		orderBy: { published_at: "desc" },
		limit: RELATED_RICETTE_COUNT + 8,
		locale,
	});

	if (entries.length === 0 && locale !== "en") {
		({ entries } = await getEmDashCollection("recipes", {
			orderBy: { published_at: "desc" },
			limit: RELATED_RICETTE_COUNT + 8,
			locale: "en",
		}));
	}

	return entries as RelatedEntry[];
}

/**
 * Exactly {@link RELATED_RICETTE_COUNT} cards when the catalog has enough
 * other recipes; fewer only if the collection is too small.
 */
export async function loadRelatedRicette(
	currentEntryId: string,
	terms: readonly RelatedRicettaTerm[],
	locale: Locale,
): Promise<RelatedRicettaCard[]> {
	const scores = new Map<string, { entry: RelatedEntry; score: number }>();

	for (const term of terms) {
		const termSlug = (term.slug ?? "").trim();
		if (!termSlug) continue;

		const entries = await entriesForTerm(termSlug, locale);
		for (const entry of entries) {
			const id = entryDbId(entry);
			if (!id || id === currentEntryId) continue;
			const prev = scores.get(id);
			scores.set(id, { entry, score: (prev?.score ?? 0) + 1 });
		}
	}

	const ranked = [...scores.values()]
		.sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id))
		.map((row) => row.entry);

	const picked = new Map<string, RelatedEntry>();
	for (const entry of ranked) {
		if (picked.size >= RELATED_RICETTE_COUNT) break;
		picked.set(entryDbId(entry), entry);
	}

	if (picked.size < RELATED_RICETTE_COUNT) {
		for (const entry of await recentRecipes(locale)) {
			const id = entryDbId(entry);
			if (!id || id === currentEntryId || picked.has(id)) continue;
			picked.set(id, entry);
			if (picked.size >= RELATED_RICETTE_COUNT) break;
		}
	}

	return [...picked.values()]
		.slice(0, RELATED_RICETTE_COUNT)
		.map((entry) => toCard(locale, entry));
}
