export { submitContactEnquiry } from "./submit.ts";
export {
	CONTACT_FORM_ANCHOR,
	contactRedirectUrl,
	parseContactSubmitStatus,
} from "./return-path.ts";
export {
	CONTACT_EMAIL_PATTERN,
	CONTACT_EXPERIENCE_SLUG_FIELD,
	CONTACT_FIELD_MAX,
	CONTACT_HONEYPOT_FIELD,
	contactTopicSelectOptions,
} from "./parse.ts";

export const CONTACT_API_PATH = "/api/contact";
