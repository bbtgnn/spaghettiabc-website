import {
	isPlaceholderContactEmail,
	resolveContactInbox,
	type ContactInboxResult,
} from "../impostazioni-sito/contact-email.ts";
import { loadImpostazioniSito } from "../impostazioni-sito/load.ts";
import type { Locale } from "../i18n/ui.ts";

export {
	isPlaceholderContactEmail,
	SEED_PLACEHOLDER_CONTACT_EMAIL,
} from "../impostazioni-sito/contact-email.ts";

export type ContactDestinationResult = ContactInboxResult;

export async function resolveContactDestination(
	locale: Locale,
): Promise<ContactDestinationResult> {
	const result = await loadImpostazioniSito(locale);
	return resolveContactInbox(result.entry?.data?.contact_email);
}
