/** Modello Scheda Ricetta: everything the page shows for one `recipes` entry. */
import type { BackLink } from "../../../platform/back-link/back-link.ts";
import { uiTerm, type Locale } from "../../../platform/i18n/ui.ts";

type SchedaRicettaEdit = {
	title?: object;
	featured_image?: object;
	prep_time?: object;
	rest_time?: object;
	servings?: object;
	ingredients?: object;
	tools?: object;
};

/** The part of a `recipes` entry a Scheda reads; any loaded entry fits as is. */
export type SchedaRicettaEntry = {
	data: {
		title?: string | null;
		featured_image?: unknown;
		prep_time?: string | null;
		rest_time?: string | null;
		servings?: string | null;
		ingredients?:
			| readonly { heading?: string | null; items?: string | null }[]
			| null;
		tools?: string | null;
		curiosity?: unknown;
		method?: unknown;
		terms?: { recipe_category?: readonly { label: string }[] };
	};
	edit: SchedaRicettaEdit;
};

export type SchedaRicettaModel = {
	back: BackLink;
	title: string;
	image: unknown;
	categories: string[];
	prepTime: string;
	restTime: string;
	servings: string;
	ingredients: { heading: string; items: string[] }[];
	/** One per line, as stored: the page shows this text and edits it in place. */
	tools: string;
	/**
	 * Portable Text, always the array EmDash loaded: it hangs the live-edit hook
	 * on that array, so a copy or a slice could not be edited on the page.
	 */
	curiosity: readonly unknown[];
	steps: readonly unknown[];
	edit: SchedaRicettaEdit;
	labels: {
		prep: string;
		rest: string;
		downloadPdf: string;
		ingredients: string;
		servingsFor: string;
		curiosity: string;
		method: string;
		cook: string;
		imageFallback: string;
		related: string;
	};
};

function readLines(text: string | null | undefined): string[] {
	return (text ?? "")
		.split("\n")
		.map((line) => line.trim())
		.filter(Boolean);
}

function readBlocks(value: unknown): readonly unknown[] {
	return Array.isArray(value) ? value : [];
}

export function buildSchedaRicetta(
	locale: Locale,
	{ data, edit }: SchedaRicettaEntry,
	catalogHref: string,
): SchedaRicettaModel {
	return {
		back: {
			href: catalogHref,
			label: uiTerm(locale, "recipesBackCatalog"),
			ariaLabel: uiTerm(locale, "recipesBreadcrumb"),
		},
		title: data.title ?? "",
		image: data.featured_image,
		categories: (data.terms?.recipe_category ?? []).map(({ label }) => label),
		prepTime: (data.prep_time ?? "").trim(),
		restTime: (data.rest_time ?? "").trim(),
		servings: (data.servings ?? "").trim(),
		ingredients: (data.ingredients ?? [])
			.map(({ heading, items }) => ({
				heading: (heading ?? "").trim(),
				items: readLines(items),
			}))
			.filter(({ items }) => items.length > 0),
		tools: (data.tools ?? "").trim(),
		curiosity: readBlocks(data.curiosity),
		steps: readBlocks(data.method),
		edit,
		labels: {
			prep: uiTerm(locale, "recipesPrepLabel"),
			rest: uiTerm(locale, "recipesRestLabel"),
			downloadPdf: uiTerm(locale, "recipesDownloadPdf"),
			ingredients: uiTerm(locale, "recipesIngredientsHeading"),
			servingsFor: uiTerm(locale, "recipesServingsFor"),
			curiosity: uiTerm(locale, "recipesCuriosityHeading"),
			method: uiTerm(locale, "recipesMethodHeading"),
			cook: uiTerm(locale, "recipesCookLead"),
			imageFallback: uiTerm(locale, "recipesImageFallback"),
			related: uiTerm(locale, "recipesRelatedHeading"),
		},
	};
}
