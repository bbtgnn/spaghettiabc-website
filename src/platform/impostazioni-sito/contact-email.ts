/**
 * Impostazioni sito `contact_email`: fail-closed inbox for Modulo contatti.
 * Seed placeholder fails closed for delivery until Flavia sets a real address.
 * Footer legal identity uses `legal_email` instead.
 */

import type { Locale } from "../i18n/ui.ts";
import { loadImpostazioniSito } from "./load.ts";

export const SEED_PLACEHOLDER_CONTACT_EMAIL = "hello@example.com";

export type ContactInboxResult =
	| { ok: true; to: string }
	| { ok: false; reason: "missing" | "placeholder" };

export function isPlaceholderContactEmail(email: string): boolean {
	return email.trim().toLowerCase() === SEED_PLACEHOLDER_CONTACT_EMAIL;
}

/** Resolve a raw Impostazioni sito `contact_email` field to a deliverable inbox. */
export function resolveContactInbox(
	raw: string | null | undefined,
): ContactInboxResult {
	if (typeof raw !== "string") return { ok: false, reason: "missing" };
	const to = raw.trim();
	if (!to) return { ok: false, reason: "missing" };
	if (isPlaceholderContactEmail(to)) return { ok: false, reason: "placeholder" };
	return { ok: true, to };
}

/** Load Impostazioni sito and resolve the deliverable inbox (POST delivery). */
export async function loadContactInbox(
	locale: Locale,
): Promise<ContactInboxResult> {
	const result = await loadImpostazioniSito(locale);
	return resolveContactInbox(result.entry?.data?.contact_email);
}
