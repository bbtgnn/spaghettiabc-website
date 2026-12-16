/**
 * Redirect target for a non-public locale request (ADR 0013): paired EN entry
 * when the path maps to content, else EN home. Astro layouts cannot redirect
 * under HTML streaming — middleware owns this gate.
 */
import type { Locale } from "../i18n/ui.ts";
import { matchPublicContentPath } from "../public-routes.ts";
import {
	localeSwitchHref,
	type LocaleSwitchContent,
	type LookupTranslations,
} from "./locale-switch-href.ts";

export type ResolveEntryId = (
	collection: string,
	slug: string,
	locale: string,
) => Promise<string | null>;

export type HiddenLocaleRedirectInput = {
	/** Full request pathname (may include `/it` prefix). */
	pathname: string;
	/** Locale-stripped path (`/tours/foo` or `/`). */
	restPath: string;
	currentLocale: Locale;
	targetLocale: Locale;
	resolveEntryId: ResolveEntryId;
	lookupTranslations: LookupTranslations;
	toLocaleHref: (locale: Locale, path?: string) => string;
};

export async function hiddenLocaleRedirectTarget(
	input: HiddenLocaleRedirectInput,
): Promise<string> {
	const {
		pathname,
		restPath,
		currentLocale,
		targetLocale,
		resolveEntryId,
		lookupTranslations,
		toLocaleHref,
	} = input;

	let content: LocaleSwitchContent | null = null;
	const matched = matchPublicContentPath(restPath);
	if (matched) {
		try {
			const id = await resolveEntryId(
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
		targetLocale,
		currentPath: pathname,
		content,
		lookupTranslations,
		toLocaleHref,
	});
}
