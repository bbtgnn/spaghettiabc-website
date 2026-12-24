/**
 * Shared Ricetta facts: peel Time / servings out of the WXR ingredients blob
 * until Flavia fills prep_time / rest_time / servings on the entry.
 * Catalogo and Scheda both read from here so a card and a scheda cannot drift.
 */
import { uiTerm, type Locale } from "../../platform/i18n/ui.ts";

/** Named after the CMS fields, so a `recipes` entry's `data` fits as is. */
export type RecipeFactsEntry = {
	ingredients?: string | null;
	prep_time?: string | null;
	rest_time?: string | null;
	servings?: string | null;
};

/** Empty string or list when unknown. */
export type RecipeFacts = {
	prepTime: string;
	restTime: string;
	servings: string;
	foodLines: string[];
	/** Equipment listed among the ingredients; not checklist items. */
	toolLines: string[];
};

const TIME_LINE = /^(?:time|tempo)\s*:\s*(.+)$/i;
const SERVES_LINE = /^(?:serves?|servizio\s+per)\s+(.+?)\s*:?\s*$/i;
const INGREDIENTS_FOR_LINE =
	/^(?:ingredients\s+for|ingredienti\s+per)\s+(.+?)\s*:?\s*$/i;
const BARE_INGREDIENTS_HEADING = /^(?:ingredients|ingredienti)\s*:?\s*$/i;
/** Yield after “Ingredients for …”: a count, range, or “one …”, not a pastry/filling subhead. */
const YIELD_VALUE = /^(?:\d|one\b|un[oa]?\b)/i;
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

/** Split “45 minutes + 60 minutes resting” into prep vs rest; leave prep-only as-is. */
function splitRecipeTimes(raw: string): { prep: string; rest: string } {
	const trimmed = raw.replace(/\s+/g, " ").trim();
	if (!trimmed) return { prep: "", rest: "" };

	const plus = trimmed.match(/^(.+?)\s*\+\s*(.+)$/);
	if (plus && WAIT_HINT.test(plus[2])) {
		const restRaw = plus[2].trim();
		const restClean = /^time\s+to\s+rest$/i.test(restRaw)
			? restRaw
			: restRaw.replace(WAIT_TRAILING, "").trim() || restRaw;
		return {
			prep: plus[1].trim(),
			rest: restClean,
		};
	}

	return { prep: trimmed, rest: "" };
}

/**
 * Equipment listed in the ingredients blob (tray, dish, teglia…), not edible items.
 * Skip measuring phrases like “1 dish of flour”.
 */
function isRecipeToolLine(line: string): boolean {
	if (/^\d/.test(line) && /\bof\b/i.test(line)) return false;

	return (
		/\b(?:baking\s+(?:tray|dish|pan|tin)|anti-?stick\s+baking\s+tray|nonstick\s+baking\s+dish|teglia(?:\s+da\s+forno)?|stampo|pasta\s+machine|rolling\s+pin|mattarello)\b/i.test(
			line,
		) ||
		/^\d+\s*cm\b.+\b(?:tray|pan|dish|teglia)\b/i.test(line) ||
		/^A\s+.+\b(?:baking\s+(?:dish|tray|pan)|teglia|stampo)\b/i.test(line)
	);
}

/**
 * Keep non-headcount yields as-is (“12 cannoli”); force person/persone on counts.
 */
function formatRecipeServings(locale: Locale, servings: string): string {
	const headcount = servings.match(HEADCOUNT_SERVINGS);
	if (!headcount) return servings;

	const amount = headcount[1].replace(/\s+/g, "");
	const singular = amount === "1";
	const unit = singular
		? uiTerm(locale, "recipesServingsPerson")
		: uiTerm(locale, "recipesServingsPersons");
	return `${amount} ${unit}`;
}

/** Capitalize a list item when it starts with a letter (“salt” → “Salt”). */
function capitalizeIngredientLine(line: string): string {
	const first = line[0];
	if (first.toLocaleLowerCase("en") === first.toLocaleUpperCase("en")) {
		return line;
	}
	return first.toLocaleUpperCase("en") + line.slice(1);
}

function yieldFromServingsLine(trimmed: string): string | null {
	const serves = trimmed.match(SERVES_LINE);
	if (serves) return serves[1].replace(/\s*:$/, "").trim();

	const ingredientsFor = trimmed.match(INGREDIENTS_FOR_LINE);
	if (!ingredientsFor) return null;
	const rest = ingredientsFor[1].replace(/\s*:$/, "").trim();
	return YIELD_VALUE.test(rest) ? rest : null;
}

/** CMS fields win over the blob; lines peeled as facts leave the lists either way. */
export function readRecipeFacts(
	locale: Locale,
	entry: RecipeFactsEntry,
): RecipeFacts {
	let prepTime = (entry.prep_time ?? "").trim();
	let restTime = (entry.rest_time ?? "").trim();
	let servings = (entry.servings ?? "").trim();
	let peeledServingsLine = false;
	let peeledBareHeading = false;
	const kept: string[] = [];

	const lines = (entry.ingredients ?? "")
		.split("\n")
		.map((line) => line.trim())
		.filter(Boolean);

	for (const line of lines) {
		const timeMatch = line.match(TIME_LINE);
		if (timeMatch) {
			const split = splitRecipeTimes(timeMatch[1]);
			prepTime ||= split.prep;
			restTime ||= split.rest;
			continue;
		}

		const yieldValue = yieldFromServingsLine(line);
		if (yieldValue && !peeledServingsLine) {
			servings ||= yieldValue;
			peeledServingsLine = true;
			continue;
		}

		if (
			BARE_INGREDIENTS_HEADING.test(line) &&
			!peeledBareHeading &&
			kept.length === 0
		) {
			peeledBareHeading = true;
			continue;
		}

		kept.push(capitalizeIngredientLine(line));
	}

	return {
		prepTime,
		restTime,
		servings: formatRecipeServings(locale, servings),
		foodLines: kept.filter((line) => !isRecipeToolLine(line)),
		toolLines: kept.filter(isRecipeToolLine),
	};
}

/**
 * Multi-recipe posts store each grocery run as a blank-line-separated group
 * inside the one ingredients string. A single recipe stays one group.
 */
export function splitRecipeIngredientGroups(
	ingredients: string | null | undefined,
): string[] {
	const raw = (ingredients ?? "").replace(/\r\n/g, "\n").trim();
	if (!raw) return [];
	return raw
		.split(/\n\s*\n/)
		.map((group) => group.trim())
		.filter(Boolean);
}
