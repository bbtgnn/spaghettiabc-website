/**
 * Modello Scheda Ricetta: everything the page shows for one `recipes` entry.
 * A post holds one recipe or several inner ones; both come back as `recipes`,
 * so the template never asks how the CMS fields were split.
 * Ingredient / time peeling lives in recipe-facts so Catalogo cards stay aligned.
 */
import type { BackLink } from "../../../platform/back-link/back-link.ts";
import { uiTerm, type Locale } from "../../../platform/i18n/ui.ts";
import {
	readRecipeFacts,
	type RecipeFacts,
	type RecipeFactsEntry,
} from "../recipe-facts.ts";

type SchedaRicettaEdit = {
	title?: object;
	featured_image?: object;
	prep_time?: object;
	rest_time?: object;
	servings?: object;
	ingredients?: object;
	method?: object;
};

/** The part of a `recipes` entry a Scheda reads; any loaded entry fits as is. */
export type SchedaRicettaEntry = {
	data: RecipeFactsEntry & {
		title?: string | null;
		featured_image?: unknown;
		method?: unknown;
		gallery?: readonly { image?: unknown }[] | null;
		terms?: { recipe_category?: readonly { label: string }[] };
	};
	edit: SchedaRicettaEdit;
};

export type SchedaRecipe = RecipeFacts & {
	/** Prefix for the ids of this recipe's elements, unique on the page. */
	id: string;
	title: string;
	image: unknown;
	/** Portable Text, starting at the cook marker when there is one. */
	steps: unknown[];
	/** Empty for an inner recipe: it shows slices of fields shared by the post. */
	edit: SchedaRicettaEdit;
};

export type SchedaRecipeLabels = {
	prep: string;
	rest: string;
	downloadPdf: string;
	ingredients: string;
	servingsFor: string;
	method: string;
	imageFallback: string;
};

export type SchedaRicettaModel = {
	back: BackLink;
	hero: {
		title: string;
		image: unknown;
		categories: string[];
		edit: SchedaRicettaEdit;
	};
	/** Curiosity about the dish, written before the first cook marker. */
	note: { heading: string; blocks: unknown[] } | null;
	/** Never empty. More than one means inner recipes on the same post. */
	recipes: SchedaRecipe[];
	labels: SchedaRecipeLabels;
	related: { heading: string };
};

type PortableTextChild = { text?: string };
type PortableTextBlock = {
	_type?: string;
	children?: PortableTextChild[];
};

/** Lead-in markers that start the real method after optional dish intro copy. */
const COOK_MARKER =
	/^(?:let['\u2019]s\s+cook!|cuciniamo\s+insieme!)\s*$/i;
const MAIN_PICTURE = /^\(?\s*main picture\s*\)?$/i;

function portableTextPlain(block: PortableTextBlock): string {
	return (block.children ?? [])
		.map((child) => child.text ?? "")
		.join("")
		.replace(/\u00a0/g, " ")
		.trim();
}

function asPortableTextBlock(block: unknown): PortableTextBlock | null {
	if (!block || typeof block !== "object") return null;
	return block as PortableTextBlock;
}

function isCookMarker(block: unknown): boolean {
	const pt = asPortableTextBlock(block);
	return Boolean(pt && COOK_MARKER.test(portableTextPlain(pt)));
}

function isMainPicture(block: unknown): boolean {
	const pt = asPortableTextBlock(block);
	return Boolean(pt && MAIN_PICTURE.test(portableTextPlain(pt)));
}

function recipeTitleBefore(
	blocks: unknown[],
	cookIndex: number,
	floor: number,
): { title: string; titleIndex: number } {
	for (let i = cookIndex - 1; i >= floor; i -= 1) {
		if (isMainPicture(blocks[i]) || isCookMarker(blocks[i])) continue;
		const pt = asPortableTextBlock(blocks[i]);
		const title = pt ? portableTextPlain(pt) : "";
		if (title) return { title, titleIndex: i };
	}
	return { title: "", titleIndex: cookIndex };
}

/** WXR inner titles arrive in all caps; show them like the post title. */
function formatInnerTitle(title: string): string {
	const trimmed = title.trim();
	if (!trimmed) return trimmed;
	const letters = [...trimmed].filter(
		(char) => char.toLocaleLowerCase("en") !== char.toLocaleUpperCase("en"),
	);
	if (
		letters.length === 0 ||
		letters.some((char) => char !== char.toLocaleUpperCase("en"))
	) {
		return trimmed;
	}
	const lower = trimmed.toLocaleLowerCase("en");
	return lower[0].toLocaleUpperCase("en") + lower.slice(1);
}

/**
 * Multi-recipe posts store each grocery run as a blank-line-separated group
 * inside the one ingredients string. A single recipe stays one group.
 */
function splitIngredientGroups(
	ingredients: string | null | undefined,
): string[] {
	return (ingredients ?? "")
		.replace(/\r\n/g, "\n")
		.split(/\n\s*\n/)
		.map((group) => group.trim())
		.filter(Boolean);
}

type SplitRecipes = { note: unknown[]; recipes: SchedaRecipe[] };

function readOneRecipe(
	locale: Locale,
	{ data, edit }: SchedaRicettaEntry,
	blocks: unknown[],
	cookIndex: number | undefined,
): SplitRecipes {
	return {
		note: blocks.slice(0, cookIndex ?? 0),
		recipes: [
			{
				id: "recipe",
				title: data.title ?? "",
				image: data.featured_image,
				...readRecipeFacts(locale, data),
				// EmDash hangs the live-edit hook on the array it loaded; a copy loses it.
				steps: cookIndex === undefined ? blocks : blocks.slice(cookIndex),
				edit,
			},
		],
	};
}

function readInnerRecipes(
	locale: Locale,
	{ data }: SchedaRicettaEntry,
	blocks: unknown[],
	cookIndexes: number[],
	groups: string[],
): SplitRecipes {
	// The post photo belongs to the first recipe; the gallery has the others.
	const images = [
		data.featured_image,
		...(data.gallery ?? []).map((row) => row?.image).filter(Boolean),
	];
	const titles = cookIndexes.map((cookIndex, index) =>
		recipeTitleBefore(
			blocks,
			cookIndex,
			index === 0 ? 0 : cookIndexes[index - 1] + 1,
		),
	);
	const blocksBetween = (start: number, end?: number) =>
		blocks.slice(start, end).filter((block) => !isMainPicture(block));

	return {
		note: blocksBetween(0, titles[0].titleIndex),
		recipes: groups.map((ingredients, index) => ({
			id: `recipe-set-${index + 1}`,
			title: formatInnerTitle(titles[index].title),
			image: images[index],
			...readRecipeFacts(locale, { ingredients }),
			steps: blocksBetween(cookIndexes[index], titles[index + 1]?.titleIndex),
			edit: {},
		})),
	};
}

/**
 * Two or more ingredient groups with as many cook markers are inner recipes on
 * the same Scheda. Anything else stays one recipe.
 */
function splitRecipes(
	locale: Locale,
	recipe: SchedaRicettaEntry,
): SplitRecipes {
	const { ingredients, method } = recipe.data;
	const blocks: unknown[] = Array.isArray(method) ? method : [];
	const cookIndexes = blocks.flatMap((block, index) =>
		isCookMarker(block) ? [index] : [],
	);
	const groups = splitIngredientGroups(ingredients);

	return groups.length > 1 && groups.length === cookIndexes.length
		? readInnerRecipes(locale, recipe, blocks, cookIndexes, groups)
		: readOneRecipe(locale, recipe, blocks, cookIndexes[0]);
}

export function buildSchedaRicetta(
	locale: Locale,
	recipe: SchedaRicettaEntry,
	catalogHref: string,
): SchedaRicettaModel {
	const { data, edit } = recipe;
	const { note, recipes } = splitRecipes(locale, recipe);

	return {
		back: {
			href: catalogHref,
			label: uiTerm(locale, "recipesBackCatalog"),
			ariaLabel: uiTerm(locale, "recipesBreadcrumb"),
		},
		hero: {
			title: data.title ?? "",
			image: data.featured_image,
			categories: (data.terms?.recipe_category ?? []).map(({ label }) => label),
			edit,
		},
		note:
			note.length > 0
				? { heading: uiTerm(locale, "recipesNoteHeading"), blocks: note }
				: null,
		recipes,
		labels: {
			prep: uiTerm(locale, "recipesPrepLabel"),
			rest: uiTerm(locale, "recipesRestLabel"),
			downloadPdf: uiTerm(locale, "recipesDownloadPdf"),
			ingredients: uiTerm(locale, "recipesIngredientsHeading"),
			servingsFor: uiTerm(locale, "recipesServingsFor"),
			method: uiTerm(locale, "recipesMethodHeading"),
			imageFallback: uiTerm(locale, "recipesImageFallback"),
		},
		related: { heading: uiTerm(locale, "recipesRelatedHeading") },
	};
}
