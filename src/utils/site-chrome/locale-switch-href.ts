/**
 * Language switcher href policy (ADR 0007): paired translation entry when
 * available, else that locale's homepage — never prefix-swap independent slugs.
 */
import type { Locale } from "../../i18n/ui.ts";
import { contentPublicPath } from "../../public-routes.ts";

export type LocaleSwitchContent = {
	collection: string;
	id: string;
};

export type TranslationRow = {
	locale: string;
	slug?: string | null;
};

/** Port over EmDash getTranslations so the policy stays testable in-process. */
export type LookupTranslations = (
	collection: string,
	id: string,
) => Promise<{ translations: TranslationRow[]; error?: unknown } | null>;

export type LocaleSwitchHrefInput = {
	currentLocale: Locale;
	targetLocale: Locale;
	currentPath: string;
	content?: LocaleSwitchContent | null;
	lookupTranslations: LookupTranslations;
	/** Locale-aware site-relative href (typically `localePath`). */
	toLocaleHref: (locale: Locale, path?: string) => string;
};

export async function localeSwitchHref(
	input: LocaleSwitchHrefInput,
): Promise<string> {
	const {
		currentLocale,
		targetLocale,
		currentPath,
		content,
		lookupTranslations,
		toLocaleHref,
	} = input;

	if (targetLocale === currentLocale) return currentPath;

	if (content?.collection && content.id) {
		try {
			const result = await lookupTranslations(content.collection, content.id);
			if (result && !result.error) {
				const match = result.translations.find(
					(row) => row.locale === targetLocale,
				);
				if (match) {
					return toLocaleHref(
						targetLocale,
						contentPublicPath(content.collection, match.slug),
					);
				}
			}
		} catch {
			/* no translation group yet */
		}
	}

	return toLocaleHref(targetLocale, "/");
}
