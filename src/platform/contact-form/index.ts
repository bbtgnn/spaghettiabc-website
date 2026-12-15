export {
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
	PLACEHOLDER_CONTACT_EMAILS,
	resolveContactDestination,
	type ContactDestinationResult,
} from "./destination.ts";
export {
	CONTACT_PAGE_SLUG,
	contactPagePathSegment,
	contactRedirectUrl,
	defaultContactReturnPath,
	localeFromReturnPath,
	type ContactSubmitStatus,
} from "./return-path.ts";
export {
	allowContactSubmission,
	contactRateLimitKey,
	resetContactRateLimitForTests,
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

export const CONTACT_API_PATH = "/api/contact";