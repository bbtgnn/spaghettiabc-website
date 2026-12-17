/**
 * Esperienza kind (`tour` | `other`) and the UI copy keys that branch on it.
 * Teaser, Scheda body, and Scheda aside all resolve through here.
 */
import type { UiKey } from "../../platform/i18n/ui.ts";

export type ExperienceKind = "tour" | "other";

export type ExperienceKindCopy = {
	ctaKey: UiKey;
	asideKey: UiKey;
	bodyHeadingKey: UiKey;
};

/**
 * CMS may omit or send unexpected values; anything other than `other` is a tour.
 */
export function resolveExperienceKind(
	value: string | null | undefined,
): ExperienceKind {
	return value === "other" ? "other" : "tour";
}

/**
 * Card CTA, Scheda aside label, and Scheda body heading for a resolved kind.
 * Book CTA/aside share `tourBook` (EN/IT identical). Enquire keeps
 * `tourEnquire` (card verb) vs `schedaEnquire` (aside noun: Enquiry / Richiesta).
 */
export function kindCopy(kind: ExperienceKind): ExperienceKindCopy {
	if (kind === "other") {
		return {
			ctaKey: "tourEnquire",
			asideKey: "schedaEnquire",
			bodyHeadingKey: "experienceBodyHeading",
		};
	}
	return {
		ctaKey: "tourBook",
		asideKey: "tourBook",
		bodyHeadingKey: "tourBodyHeading",
	};
}
