export {
	CONTACT_EXPERIENCE_SLUG_FIELD,
	CONTACT_EXPERIENCE_TITLE_FIELD,
	CONTACT_HONEYPOT_FIELD,
	CONTACT_TOPICS,
	isContactTopic,
	parseContactForm,
	type ContactFormFields,
	type ContactTopic,
	type ParseContactFormResult,
} from "./parse.ts";
export {
	isPlaceholderContactEmail,
	resolveContactDestination,
	SEED_PLACEHOLDER_CONTACT_EMAIL,
	type ContactDestinationResult,
} from "./destination.ts";
export {
	CONTACT_PAGE_SLUG,
	contactPagePathSegment,
	contactRedirectUrl,
	defaultContactReturnPath,
	localeFromReturnPath,
	parseContactSubmitStatus,
	type ContactSubmitStatus,
} from "./return-path.ts";
export {
	allowContactSubmission,
	contactRateLimitKey,
	resetContactRateLimitForTests,
	type ContactRateLimitStore,
} from "./rate-limit.ts";
export {
	buildContactMailPayload,
	createContactMailTransport,
	localContactMailDeliveryCount,
	resetLocalContactMailSinkForTests,
	type ContactMailPayload,
	type ContactMailSendResult,
	type ContactMailTransport,
	type ContactMailWorkerEnv,
} from "./transport.ts";
export {
	contactTurnstileSecret,
	contactTurnstileSiteKey,
	contactWorkerEnv,
} from "./env.ts";
export {
	readTurnstileToken,
	TURNSTILE_RESPONSE_FIELD,
	verifyTurnstileToken,
} from "./turnstile.ts";

export const CONTACT_API_PATH = "/api/contact";

/** Consent Gate purpose for Turnstile on Modulo contatti. */
export const TURNSTILE_CONSENT_PURPOSE = "turnstile" as const;
