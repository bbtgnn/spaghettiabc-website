/**
 * Content-entry locale resolve + fallback (requested → EN → IT).
 * Kept free of `astro:i18n` so Impostazioni / chrome loaders stay node-testable.
 */
import {
	getEmDashEntry,
	type EntryResult,
	type InferCollectionData,
	type SelectableReferences,
	type SelectedReferences,
} from "emdash";
import { defaultLocale, locales, type Locale } from "./ui.ts";

/** Decision content fallback order when a locale row is missing. */
export const CONTENT_FALLBACK_LOCALES: readonly Locale[] = ["en", "it"];

export function resolveLocale(raw: string | undefined | null): Locale {
	if (raw && (locales as readonly string[]).includes(raw)) {
		return raw as Locale;
	}
	return defaultLocale;
}

export function contentLocaleChain(
	locale: string | undefined | null,
): Locale[] {
	const requested = resolveLocale(locale);
	const chain: Locale[] = [requested];
	for (const next of CONTENT_FALLBACK_LOCALES) {
		if (!chain.includes(next)) chain.push(next);
	}
	return chain;
}

/**
 * getEmDashEntry with decision fallback: requested → EN → IT.
 * EmDash already walks Astro's it→en chain for a single call; this helper
 * adds the EN→IT safety net and retries when a locale row is absent.
 *
 * Generics mirror getEmDashEntry so collection literals keep emdash-env.d.ts
 * field types (a plain `string` collection widens data to unknown).
 */
export async function getEmDashEntryWithFallback<
	T extends string,
	S extends SelectableReferences<T> = {},
>(
	collection: T,
	slug: string,
	options?: { locale?: string; references?: S },
): Promise<EntryResult<InferCollectionData<T>, SelectedReferences<T, S>>> {
	const chain = contentLocaleChain(options?.locale);
	let last:
		| EntryResult<InferCollectionData<T>, SelectedReferences<T, S>>
		| undefined;

	for (const loc of chain) {
		const result = await getEmDashEntry<T, InferCollectionData<T>, S>(
			collection,
			slug,
			{
				...options,
				locale: loc,
			},
		);
		last = result;
		if (result.entry) return result;
	}

	return (
		last ?? {
			entry: null,
			isPreview: false,
			cacheHint: { tags: [collection] },
		}
	);
}
