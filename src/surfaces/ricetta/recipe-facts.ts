/**
 * Shared Ricetta facts: peel Time / servings out of the WXR ingredients blob
 * until Flavia fills prep_time / rest_time / servings on the entry.
 * Catalogo and Scheda both read from here so a card and a scheda cannot drift.
 */
import { uiTerm, type Locale } from "../../platform/i18n/ui.ts";

export type RecipeIngredientLine = {
	text: string;
	/** Tools stay in the list but are not checklist items. */
	kind: "ingredient" | "tool";
};

/** Presentation fields derived from CMS strings + leftover WXR lines. */
export type RecipeFactsDisplay = {
	body: string;
	/** Non-empty lines for the ingredients block (tools included, unmarked). */
	lines: RecipeIngredientLine[];
	prepTime: string;
	restTime: string;
	servings: string;
	/**
	 * Original Time line when CMS fields are empty, so rest wording stays
	 * (“45 minutes + 60 minutes resting”). Fields win once Flavia fills them.
	 */
	indicatedTime: string;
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

export type SplitRecipeTimes = {
	prep: string;
	rest: string;
};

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

function composeFieldTime(prep: string, rest: string): string {
	if (prep && rest) return `${prep} + ${rest}`;
	return prep || rest;
}

/** Capitalize a list item when it starts with a letter (“salt” → “Salt”). */
export function capitalizeIngredientLine(line: string): string {
	const trimmed = line.trim();
	if (!trimmed) return trimmed;
	const first = trimmed[0];
	if (first.toLocaleLowerCase("en") === first.toLocaleUpperCase("en")) {
		return trimmed;
	}
	return first.toLocaleUpperCase("en") + trimmed.slice(1);
}

function yieldFromServingsLine(trimmed: string): string | null {
	const serves = trimmed.match(SERVES_LINE);
	if (serves) return serves[1].replace(/\s*:$/, "").trim();

	const ingredientsFor = trimmed.match(INGREDIENTS_FOR_LINE);
	if (!ingredientsFor) return null;
	const rest = ingredientsFor[1].replace(/\s*:$/, "").trim();
	return YIELD_VALUE.test(rest) ? rest : null;
}

export function displayRecipeIngredients(
	locale: Locale,
	ingredients: string | null | undefined,
	prepTimeField: string | null | undefined,
	restTimeField: string | null | undefined,
	servingsField: string | null | undefined,
): RecipeFactsDisplay {
	const lines = (ingredients ?? "")
		.replace(/\r\n/g, "\n")
		.split("\n")
		.map((line) => line.trimEnd());

	const prepField = (prepTimeField ?? "").trim();
	const restField = (restTimeField ?? "").trim();
	let prepTime = prepField;
	let restTime = restField;
	let servings = (servingsField ?? "").trim();
	let peeledTime = "";
	let peeledServingsLine = false;
	let peeledBareHeading = false;
	const kept: string[] = [];

	for (const line of lines) {
		const trimmed = line.trim();
		if (!trimmed) {
			kept.push(line);
			continue;
		}

		const timeMatch = trimmed.match(TIME_LINE);
		if (timeMatch) {
			const raw = timeMatch[1].replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
			if (!peeledTime) peeledTime = raw;
			const split = splitRecipeTimes(raw);
			if (!prepTime && split.prep) prepTime = split.prep;
			if (!restTime && split.rest) restTime = split.rest;
			continue;
		}

		const yieldValue = yieldFromServingsLine(trimmed);
		if (yieldValue) {
			if (!peeledServingsLine) {
				if (!servings) servings = yieldValue;
				peeledServingsLine = true;
				continue;
			}
			kept.push(trimmed);
			continue;
		}

		if (BARE_INGREDIENTS_HEADING.test(trimmed)) {
			if (!peeledBareHeading && kept.every((keptLine) => !keptLine.trim())) {
				peeledBareHeading = true;
				continue;
			}
			kept.push(trimmed);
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
			.map((text) => {
				const labeled = capitalizeIngredientLine(text);
				return {
					text: labeled,
					kind: isRecipeToolLine(labeled)
						? ("tool" as const)
						: ("ingredient" as const),
				};
			}),
		prepTime,
		restTime,
		servings: formatRecipeServings(locale, servings),
		indicatedTime:
			prepField || restField
				? composeFieldTime(prepField, restField)
				: peeledTime,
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
