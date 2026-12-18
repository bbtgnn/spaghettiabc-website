export { submitContactEnquiry } from "./submit.ts";
export { contactRedirectUrl, parseContactSubmitStatus } from "./return-path.ts";
export {
	CONTACT_EXPERIENCE_SLUG_FIELD,
	CONTACT_EXPERIENCE_TITLE_FIELD,
	contactTopicSelectOptions,
} from "./parse.ts";
export { contactTurnstileSiteKey } from "./env.ts";

export const CONTACT_API_PATH = "/api/contact";

/** Consent Gate purpose for Turnstile on Modulo contatti. */
export const TURNSTILE_CONSENT_PURPOSE = "turnstile" as const;
