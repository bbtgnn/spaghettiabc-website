import { locales } from "./ui.ts";

const LOCALE_PREFIX = new RegExp(`^/(${locales.join("|")})(?=/|$)`, "i");
/** Middleware safety net: any ISO-like two-letter root (`/fr`, `/fr/...`). */
const ANY_TWO_LETTER_PREFIX = /^\/([a-z]{2})(?=\/|$)/i;

export { LOCALE_PREFIX };

export type ParseLocalePathPrefixOptions = {
	/**
	 * Match any `[a-z]{2}` segment (HEAD middleware behaviour).
	 * Default: known `locales` only, so `/italy` is not a locale path.
	 */
	anyTwoLetter?: boolean;
};

/**
 * Leading CMS locale segment when present (`/it`, `/it/...`).
 * Default uses known `locales`; pass `{ anyTwoLetter: true }` for the
 * middleware safety-net that still catches unknown roots like `/fr`.
 */
export function parseLocalePathPrefix(
	pathname: string,
	options?: ParseLocalePathPrefixOptions,
): { code: string; rest: string } | null {
	const pattern = options?.anyTwoLetter ? ANY_TWO_LETTER_PREFIX : LOCALE_PREFIX;
	const match = pathname.match(pattern);
	if (!match) return null;
	return {
		code: match[1].toLowerCase(),
		rest: pathname.slice(match[0].length),
	};
}
