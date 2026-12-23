/**
 * Enquiry POST body — parse/validate only (no I/O).
 */
import {
	CONTACT_EMAIL_PATTERN,
	CONTACT_FIELD_MAX,
	CONTACT_FIELDS,
	CONTACT_TOPICS,
	type ContactTopic,
} from "./form.ts";

/** Text fields by name, whatever encoding the form was posted in. */
export type PostedForm = { get(name: string): unknown };

const EMAIL_RE = new RegExp(`^${CONTACT_EMAIL_PATTERN}$`);

const TOPIC_SET = new Set<string>(CONTACT_TOPICS);

const EXPERIENCE_SLUG_MAX = 200;

export type ContactFormFields = {
	name: string;
	email: string;
	message: string;
	topic: ContactTopic | null;
	experienceSlug: string | null;
};

export type ParseContactFormResult =
	| { ok: true; fields: ContactFormFields; honeypotFilled: boolean }
	| { ok: false };

function trimField(raw: unknown): string {
	return typeof raw === "string" ? raw.trim() : "";
}

function isValidEmail(email: string): boolean {
	return email.length <= CONTACT_FIELD_MAX.email && EMAIL_RE.test(email);
}

function isContactTopic(
	raw: string,
): raw is ContactTopic {
	return TOPIC_SET.has(raw);
}

function experienceSlugField(raw: unknown): string | null {
	const value = trimField(raw);
	if (!value || value.length > EXPERIENCE_SLUG_MAX) return null;
	// Single-line attribution only — reject control chars.
	if (/[\r\n\0]/.test(value)) return null;
	return value;
}

export function parseContactForm(form: PostedForm): ParseContactFormResult {
	const honeypot = trimField(form.get(CONTACT_FIELDS.honeypot));
	if (honeypot.length > 0) {
		return {
			ok: true,
			fields: {
				name: "",
				email: "",
				message: "",
				topic: null,
				experienceSlug: null,
			},
			honeypotFilled: true,
		};
	}

	const name = trimField(form.get(CONTACT_FIELDS.name));
	const email = trimField(form.get(CONTACT_FIELDS.email));
	// Forms submit line breaks as CRLF, but `maxlength` counts each as one character.
	const message = trimField(form.get(CONTACT_FIELDS.message)).replaceAll(
		"\r\n",
		"\n",
	);
	const topicRaw = trimField(form.get(CONTACT_FIELDS.topic));
	const experienceSlug = experienceSlugField(
		form.get(CONTACT_FIELDS.experienceSlug),
	);

	if (!name || name.length > CONTACT_FIELD_MAX.name) return { ok: false };
	if (!isValidEmail(email)) return { ok: false };
	if (!message || message.length > CONTACT_FIELD_MAX.message) {
		return { ok: false };
	}

	let topic: ContactTopic | null = null;
	// Experience attribution is the subject; a posted topic is not part of Richiesta.
	if (!experienceSlug && topicRaw) {
		if (!isContactTopic(topicRaw)) return { ok: false };
		topic = topicRaw;
	}

	return {
		ok: true,
		fields: {
			name,
			email,
			message,
			topic,
			experienceSlug,
		},
		honeypotFilled: false,
	};
}
