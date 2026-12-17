/**
 * Non-public locale redirect decision (ADR 0013): paired default-locale entry
 * when the path maps to content, else default-locale home. Returns null when
 * the path should be served as-is (no locale prefix, or already public).
 */
import { defaultLocale, locales, type Locale } from "../i18n/ui.ts";
import { parseLocalePathPrefix } from "../i18n/path-prefix.ts";
import { matchPublicContentPath } from "../public-routes.ts";
import {
	localeSwitchHref,
	type LocaleSwitchContent,
	type LookupTranslations,
} from "../site-chrome/locale-switch-href.ts";
import { isPublicLocale } from "./allowlist.ts";

const KNOWN_LOCALES = new Set<string>(locales);

export type ResolveEntryId = (
	collection: string,
	slug: string,
	locale: string,
) => Promise<string | null>;

export type RedirectTargetDeps = {
	resolveEntryId: ResolveEntryId;
	lookupTranslations: LookupTranslations;
	toLocaleHref: (locale: Locale, path?: string) => string;
};

/**
 * @returns `null` to pass through; otherwise the 302 href (middleware adapter).
 */
export async function redirectTarget(
	pathname: string,
	deps: RedirectTargetDeps,
): Promise<string | null> {
	const parsed = parseLocalePathPrefix(pathname, { anyTwoLetter: true });
	if (!parsed) return null;
	if (isPublicLocale(parsed.code)) return null;

	// Unknown two-letter roots have no pairing — default-locale home only.
	if (!KNOWN_LOCALES.has(parsed.code)) {
		return deps.toLocaleHref(defaultLocale, "/");
	}

	const restPath =
		parsed.rest === "" || parsed.rest === "/" ? "/" : parsed.rest;
	const currentLocale = parsed.code as Locale;

	let content: LocaleSwitchContent | null = null;
	const matched = matchPublicContentPath(restPath);
	if (matched) {
		try {
			const id = await deps.resolveEntryId(
				matched.collection,
				matched.slug,
				currentLocale,
			);
			if (id) content = { collection: matched.collection, id };
		} catch {
			/* pairing optional — fall through to locale home */
		}
	}

	return localeSwitchHref({
		currentLocale,
		targetLocale: defaultLocale,
		currentPath: pathname,
		content,
		lookupTranslations: deps.lookupTranslations,
		toLocaleHref: deps.toLocaleHref,
	});
}
