/**
 * Modello Scheda Ricetta: back-link, categories, meta, and section headings.
 * Until Flavia fills prep_time/rest_time/servings, peel Time / “Ingredients for N”
 * lines out of the ingredients blob for the hero meta row.
 */
import { uiTerm, type Locale } from "../../../platform/i18n/ui.ts";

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

export type RecipeIngredientLine = {
	text: string;
	/** Tools stay in the list but are not checklist items. */
	kind: "ingredient" | "tool";
};

/** Presentation fields derived from CMS strings + leftover WXR lines. */
export type SchedaRicettaIngredientsDisplay = {
	body: string;
	/** Non-empty lines for the ingredients block (tools included, unmarked). */
	lines: RecipeIngredientLine[];
	prepTime: string;
	restTime: string;
	servings: string;
};

const TIME_LINE = /^(?:time|tempo)\s*:\s*(.+)$/i;
const SERVINGS_LINE =
	/^(?:ingredients\s+for|ingredienti\s+per|serves?|servizio\s+per)\s+(.+?)\s*:?\s*$/i;
/** Bare headcount or range, with or without an EN/IT person word from the WXR blob. */
const HEADCOUNT_SERVINGS =
	/^(\d+(?:\s*-\s*\d+)?)\s*(?:persons?|persona|persone)?\s*$/i;
/** Second “+ …” clause that is waiting time, not more active prep. */
const WAIT_HINT =
	/\b(rest|resting|riposo|rise|rising|leaven|leavening|lievit)/i;
/**
 * Strip trailing wait wording so the rest fact shows a clean duration.
 * Leave the original string if stripping would empty it (“time to rest”).
 */
const WAIT_TRAILING =
	/\s*(?:resting(?:\s+time)?|of\s+rest|to\s+rest|rest|di\s+riposo|for the dough to rise|of leavening|leavening|lievitazione)\s*$/i;

export type SplitRecipeTimes = {
	prep: string;
	rest: string;
};

type PortableTextChild = { text?: string };
type PortableTextBlock = {
	_type?: string;
	children?: PortableTextChild[];
};

/** Lead-in markers that start the real method after optional dish intro copy. */
const COOK_MARKER =
	/^(?:let['\u2019]s\s+cook!|cuciniamo\s+insieme!)\s*$/i;

function portableTextPlain(block: PortableTextBlock): string {
	return (block.children ?? [])
		.map((child) => child.text ?? "")
		.join("")
		.replace(/\u00a0/g, " ")
		.trim();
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

/** Split “45 minutes + 60 minutes resting” into prep vs rest; leave prep-only as-is. */
export function splitRecipeTimes(raw: string): SplitRecipeTimes {
	const trimmed = raw.replace(/\u00a0/g, " ").trim();
	if (!trimmed) return { prep: "", rest: "" };

	const plus = trimmed.match(/^(.+?)\s*\+\s*(.+)$/);
	if (plus && WAIT_HINT.test(plus[2])) {
		const restRaw = plus[2].replace(/\s+/g, " ").trim();
		const restClean = /^time\s+to\s+rest$/i.test(restRaw)
			? restRaw
			: restRaw.replace(WAIT_TRAILING, "").trim() || restRaw;
		return {
			prep: plus[1].replace(/\s+/g, " ").trim(),
			rest: restClean,
		};
	}

	return { prep: trimmed, rest: "" };
}

/**
 * Equipment listed in the ingredients blob (tray, dish, teglia…), not edible items.
 * Skip measuring phrases like “1 dish of flour”.
 */
export function isRecipeToolLine(line: string): boolean {
	const trimmed = line.trim();
	if (!trimmed) return false;
	if (/^\d/.test(trimmed) && /\bof\b/i.test(trimmed)) return false;

	return (
		/\b(?:baking\s+(?:tray|dish|pan|tin)|anti-?stick\s+baking\s+tray|nonstick\s+baking\s+dish|teglia(?:\s+da\s+forno)?|stampo|pasta\s+machine|rolling\s+pin|mattarello)\b/i.test(
			trimmed,
		) ||
		/^\d+\s*cm\b.+\b(?:tray|pan|dish|teglia)\b/i.test(trimmed) ||
		/^A\s+.+\b(?:baking\s+(?:dish|tray|pan)|teglia|stampo)\b/i.test(trimmed)
	);
}

/**
 * Keep non-headcount yields as-is (“12 cannoli”); force person/persone on counts.
 */
export function formatRecipeServings(
	locale: Locale,
	servings: string,
): string {
	const trimmed = servings.trim();
	if (!trimmed) return "";

	const headcount = trimmed.match(HEADCOUNT_SERVINGS);
	if (!headcount) return trimmed;

	const amount = headcount[1].replace(/\s+/g, "");
	const singular = amount === "1";
	const unit = singular
		? uiTerm(locale, "recipesServingsPerson")
		: uiTerm(locale, "recipesServingsPersons");
	return `${amount} ${unit}`;
}

export function displayRecipeIngredients(
	locale: Locale,
	ingredients: string | null | undefined,
	prepTimeField: string | null | undefined,
	restTimeField: string | null | undefined,
	servingsField: string | null | undefined,
): SchedaRicettaIngredientsDisplay {
	const lines = (ingredients ?? "")
		.replace(/\r\n/g, "\n")
		.split("\n")
		.map((line) => line.trimEnd());

	let prepTime = (prepTimeField ?? "").trim();
	let restTime = (restTimeField ?? "").trim();
	let servings = (servingsField ?? "").trim();
	const kept: string[] = [];

	for (const line of lines) {
		const trimmed = line.trim();
		if (!trimmed) {
			kept.push(line);
			continue;
		}

		const timeMatch = trimmed.match(TIME_LINE);
		if (timeMatch) {
			const split = splitRecipeTimes(timeMatch[1]);
			if (!prepTime && split.prep) prepTime = split.prep;
			if (!restTime && split.rest) restTime = split.rest;
			continue;
		}

		const servingsMatch = trimmed.match(SERVINGS_LINE);
		if (servingsMatch) {
			if (!servings) {
				servings = servingsMatch[1].replace(/\s*:$/, "").trim();
			}
			continue;
		}

		kept.push(line);
	}

	const body = kept
		.join("\n")
		.replace(/^\n+|\n+$/g, "")
		.replace(/\n{3,}/g, "\n\n");

	return {
		body,
		lines: body
			.split("\n")
			.map((line) => line.trim())
			.filter(Boolean)
			.map((text) => ({
				text,
				kind: isRecipeToolLine(text) ? ("tool" as const) : ("ingredient" as const),
			})),
		prepTime,
		restTime,
		servings: formatRecipeServings(locale, servings),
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
