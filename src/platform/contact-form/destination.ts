import { loadImpostazioniSito } from "../impostazioni-sito/load.ts";
import type { Locale } from "../i18n/ui.ts";

/** Seed placeholder until Flavia sets a real inbox (fail closed for delivery). */
export const PLACEHOLDER_CONTACT_EMAILS: ReadonlySet<string> = new Set([
	"hello@example.com",
	"contact@example.com",
]);

export function isPlaceholderContactEmail(email: string): boolean {
	return PLACEHOLDER_CONTACT_EMAILS.has(email.trim().toLowerCase());
}

export type ContactDestinationResult =
	| { ok: true; to: string }
	| { ok: false; reason: "missing" | "placeholder" };

export async function resolveContactDestination(
	locale: Locale,
): Promise<ContactDestinationResult> {
	const result = await loadImpostazioniSito(locale);
	const raw = result.entry?.data?.contact_email;
	if (typeof raw !== "string") return { ok: false, reason: "missing" };
	const to = raw.trim();
	if (!to) return { ok: false, reason: "missing" };
	if (isPlaceholderContactEmail(to)) return { ok: false, reason: "placeholder" };
	return { ok: true, to };
}