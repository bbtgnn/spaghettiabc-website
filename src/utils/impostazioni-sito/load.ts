/**
 * Impostazioni sito load: fixed site_globals/site entry with content fallback.
 * Site Chrome projects footer business; Scheda Tour uses FAQ + Calendly default.
 */
import type { CacheHint, EntryResult } from "emdash";
import type { SiteGlobal } from "../../../emdash-env";
import { getEmDashEntryWithFallback } from "../../i18n/content-entry.ts";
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
 */
export async function loadImpostazioniSito(
	locale: Locale,
): Promise<ImpostazioniSitoResult> {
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
