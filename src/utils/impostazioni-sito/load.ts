/**
 * Impostazioni sito load: fixed site_globals/site entry with content fallback.
 * Site Chrome projects footer business; Scheda Tour uses FAQ + Calendly default.
 */
import type { CacheHint, EntryResult } from "emdash";
import type { SiteGlobal } from "../../../emdash-env";
import type { Locale } from "../../i18n/ui.ts";

/** ADR-0001 fixed slug for the single Impostazioni sito entry. */
export const IMPOSTAZIONI_SITO_COLLECTION = "site_globals" as const;
export const IMPOSTAZIONI_SITO_SLUG = "site" as const;

export type ImpostazioniSitoResult = EntryResult<SiteGlobal>;

export type ImpostazioniSitoDataSource = {
	data?: SiteGlobal | null;
	cacheHint: CacheHint;
};

/**
 * Load Impostazioni sito once (requested → EN → IT). Fail soft when missing.
 * Dynamic import of `i18n/utils` keeps this module free of `astro:i18n` for node:test
 * (avoids splitting content-entry out of utils for this slice).
 */
export async function loadImpostazioniSito(
	locale: Locale,
): Promise<ImpostazioniSitoResult> {
	const { getEmDashEntryWithFallback } = await import("../../i18n/utils.ts");
	return getEmDashEntryWithFallback(
		IMPOSTAZIONI_SITO_COLLECTION,
		IMPOSTAZIONI_SITO_SLUG,
		{ locale },
	);
}

/** Project Impostazioni data + cache hint for Site Chrome's globals adapter. */
export function toSiteChromeGlobalsSource(
	result: ImpostazioniSitoResult,
): ImpostazioniSitoDataSource {
	return {
		data: result.entry?.data ?? null,
		cacheHint: result.cacheHint,
	};
}
