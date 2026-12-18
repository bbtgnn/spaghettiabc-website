export {
	CONTACT_EXPERIENCE_SLUG_FIELD,
	CONTACT_EXPERIENCE_TITLE_FIELD,
	CONTACT_HONEYPOT_FIELD,
	CONTACT_TOPIC_LABELS,
	CONTACT_TOPICS,
	contactTopicSelectOptions,
	isContactTopic,
	parseContactForm,
	type ContactFormFields,
	type ContactTopic,
	type ContactTopicSelectOption,
	type ContactTopicUiKey,
	type ParseContactFormResult,
} from "./parse.ts";
export {
	CONTACT_PAGE_SLUG,
	contactPagePathSegment,
	contactRedirectUrl,
	defaultContactReturnPath,
	localeFromReturnPath,
	parseContactSubmitStatus,
	type ContactSubmitStatus,
} from "./return-path.ts";
export { clientIpFromRequest } from "./client-ip.ts";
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
export {
	submitContactEnquiry,
	type SubmitContactEnquiryDeps,
	type SubmitContactEnquiryInput,
} from "./submit.ts";

export const CONTACT_API_PATH = "/api/contact";

/** Consent Gate purpose for Turnstile on Modulo contatti. */
export const TURNSTILE_CONSENT_PURPOSE = "turnstile" as const;
