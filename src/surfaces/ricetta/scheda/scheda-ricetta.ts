/**
 * Modello Scheda Ricetta: back-link, categories, meta, and section headings.
 * Ingredient / time peeling lives in recipe-facts so Catalogo cards stay aligned.
 */
import { uiTerm, type Locale } from "../../../platform/i18n/ui.ts";
import {
	displayRecipeIngredients,
	splitRecipeIngredientGroups,
	type RecipeIngredientLine,
} from "../recipe-facts.ts";

export type SchedaRicettaCategory = {
	label: string;
};

export type SchedaRicettaBack = {
	href: string;
	label: string;
	ariaLabel: string;
};

export type SchedaRicettaSection = {
	heading: string;
};

export type SchedaRicettaModel = {
	back: SchedaRicettaBack;
	categories: SchedaRicettaCategory[];
	ingredients: SchedaRicettaSection;
	note: SchedaRicettaSection;
	method: SchedaRicettaSection;
	related: SchedaRicettaSection;
	downloadPdfLabel: string;
	servingsForPrefix: string;
	prepLabel: string;
	restLabel: string;
	imageFallbackLabel: string;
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

export type RecipeGalleryRow = {
	image?: unknown;
};

export type SchedaRecipeSet = {
	title: string;
	image: unknown;
	prepTime: string;
	restTime: string;
	servings: string;
	foodLines: RecipeIngredientLine[];
	toolLines: RecipeIngredientLine[];
	steps: unknown[];
};

export type SchedaRecipeSets = {
	intro: unknown[];
	sets: SchedaRecipeSet[];
};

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
export function formatRecipeSetTitle(title: string): string {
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
 * Two or more blank-line ingredient groups plus matching Let’s cook markers
 * are inner recipes on the same Scheda. Anything else stays one recipe.
 */
export function splitRecipeSets(input: {
	locale: Locale;
	ingredients: string | null | undefined;
	method: unknown;
	featuredImage: unknown;
	gallery?: readonly RecipeGalleryRow[] | null;
}): SchedaRecipeSets | null {
	const groups = splitRecipeIngredientGroups(input.ingredients);
	const blocks = Array.isArray(input.method) ? input.method : [];
	const cookIndexes = blocks
		.map((block, index) => (isCookMarker(block) ? index : -1))
		.filter((index) => index >= 0);

	if (groups.length < 2 || cookIndexes.length !== groups.length) {
		return null;
	}

	const galleryImages = (input.gallery ?? [])
		.map((row) => row?.image)
		.filter(Boolean);
	const titles = cookIndexes.map((cookIndex, setIndex) =>
		recipeTitleBefore(
			blocks,
			cookIndex,
			setIndex === 0 ? 0 : cookIndexes[setIndex - 1] + 1,
		),
	);
	const introEnd = titles[0]?.titleIndex ?? cookIndexes[0];
	const intro = blocks
		.slice(0, introEnd)
		.filter((block) => !isMainPicture(block));

	const sets = groups.map((group, setIndex) => {
		const facts = displayRecipeIngredients(
			input.locale,
			group,
			null,
			null,
			null,
		);
		const cookIndex = cookIndexes[setIndex];
		const nextTitleIndex =
			setIndex + 1 < titles.length
				? titles[setIndex + 1].titleIndex
				: blocks.length;
		const steps = blocks
			.slice(cookIndex, nextTitleIndex)
			.filter((block) => !isMainPicture(block));
		return {
			title: formatRecipeSetTitle(titles[setIndex].title),
			image:
				setIndex === 0
					? input.featuredImage
					: (galleryImages[setIndex - 1] ?? null),
			prepTime: facts.prepTime,
			restTime: facts.restTime,
			servings: facts.servings,
			foodLines: facts.lines.filter((line) => line.kind !== "tool"),
			toolLines: facts.lines.filter((line) => line.kind === "tool"),
			steps,
		};
	});

	return { intro, sets };
}

/**
 * Blocks before “Let’s cook!” / “Cuciniamo insieme!” are dish intro;
 * the marker and everything after stay in the method column.
 * No marker → all blocks stay in method.
 */
export function splitRecipeMethod(blocks: unknown): {
	intro: unknown[];
	steps: unknown[];
} {
	if (!Array.isArray(blocks) || blocks.length === 0) {
		return { intro: [], steps: [] };
	}

	const cookIndex = blocks.findIndex(
		(block) =>
			block &&
			typeof block === "object" &&
			COOK_MARKER.test(portableTextPlain(block as PortableTextBlock)),
	);

	if (cookIndex < 0) {
		return { intro: [], steps: blocks };
	}

	return {
		intro: blocks.slice(0, cookIndex),
		steps: blocks.slice(cookIndex),
	};
}

export function buildSchedaRicetta(
	locale: Locale,
	catalogHref: string,
	categories: readonly SchedaRicettaCategory[],
): SchedaRicettaModel {
	return {
		back: {
			href: catalogHref,
			label: uiTerm(locale, "recipesBackCatalog"),
			ariaLabel: uiTerm(locale, "recipesBreadcrumb"),
		},
		categories: [...categories],
		ingredients: {
			heading: uiTerm(locale, "recipesIngredientsHeading"),
		},
		note: {
			heading: uiTerm(locale, "recipesNoteHeading"),
		},
		method: {
			heading: uiTerm(locale, "recipesMethodHeading"),
		},
		related: {
			heading: uiTerm(locale, "recipesRelatedHeading"),
		},
		downloadPdfLabel: uiTerm(locale, "recipesDownloadPdf"),
		servingsForPrefix: uiTerm(locale, "recipesServingsFor"),
		prepLabel: uiTerm(locale, "recipesPrepLabel"),
		restLabel: uiTerm(locale, "recipesRestLabel"),
		imageFallbackLabel: uiTerm(locale, "recipesImageFallback"),
	};
}
