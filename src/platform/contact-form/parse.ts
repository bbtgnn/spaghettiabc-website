/**
 * Contact form POST body — parse/validate only (no I/O).
 * Field names match the Modulo contatti HTML surface.
 */

export const CONTACT_TOPICS = [
	"press",
	"formazione",
	"partnership",
	"other",
] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

/**
 * UI i18n key + EN mail subject/body label per allowlisted topic.
 * Adding a topic: extend CONTACT_TOPICS, this map, and the matching ui.ts keys.
 */
export const CONTACT_TOPIC_LABELS = {
	press: { uiKey: "contactTopicPress", mail: "Press" },
	formazione: { uiKey: "contactTopicFormazione", mail: "Formazione" },
	partnership: { uiKey: "contactTopicPartnership", mail: "Partnership" },
	other: { uiKey: "contactTopicOther", mail: "Other" },
} as const satisfies Record<
	ContactTopic,
	{ readonly uiKey: string; readonly mail: string }
>;

export type ContactTopicUiKey =
	(typeof CONTACT_TOPIC_LABELS)[ContactTopic]["uiKey"];

export type ContactTopicSelectOption = {
	value: "" | ContactTopic;
	labelKey: "contactTopicEmpty" | ContactTopicUiKey;
};

/** Select options: empty placeholder + one entry per CONTACT_TOPICS. */
export function contactTopicSelectOptions(): ContactTopicSelectOption[] {
	return [
		{ value: "", labelKey: "contactTopicEmpty" },
		...CONTACT_TOPICS.map((value) => ({
			value,
			labelKey: CONTACT_TOPIC_LABELS[value].uiKey,
		})),
	];
}

/**
 * Hidden field — bots that fill it get a silent success redirect. The name must
 * mean nothing to browser autofill (`website`, `company`, … get filled for real
 * visitors, whose message would then vanish).
 */
export const CONTACT_HONEYPOT_FIELD = "leave_blank";

/** Optional Scheda Richiesta attribution (hidden). */
export const CONTACT_EXPERIENCE_SLUG_FIELD = "experience_slug";

/** Shared with the form's `maxlength`, so the browser stops what the server rejects. */
export const CONTACT_FIELD_MAX = {
	name: 200,
	email: 254,
	message: 10_000,
} as const;

/**
 * Practical subset — delivery bounces are acceptable; block obvious garbage.
 * Also the input's `pattern`: `type="email"` alone accepts `a@b`.
 */
export const CONTACT_EMAIL_PATTERN = "[^\\s@]+@[^\\s@]+\\.[^\\s@]+";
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

function trimField(raw: FormDataEntryValue | null): string {
	return raw?.toString().trim() ?? "";
}

function isValidEmail(email: string): boolean {
	return email.length <= CONTACT_FIELD_MAX.email && EMAIL_RE.test(email);
}

export function isContactTopic(
	raw: string | null | undefined,
): raw is ContactTopic {
	return typeof raw === "string" && TOPIC_SET.has(raw);
}

function experienceSlugField(raw: FormDataEntryValue | null): string | null {
	const value = trimField(raw);
	if (!value || value.length > EXPERIENCE_SLUG_MAX) return null;
	// Single-line attribution only — reject control chars.
	if (/[\r\n\0]/.test(value)) return null;
	return value;
}

export function parseContactForm(form: FormData): ParseContactFormResult {
	const honeypot = trimField(form.get(CONTACT_HONEYPOT_FIELD));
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

	const name = trimField(form.get("name"));
	const email = trimField(form.get("email"));
	// Forms submit line breaks as CRLF, but `maxlength` counts each as one character.
	const message = trimField(form.get("message")).replaceAll("\r\n", "\n");
	const topicRaw = trimField(form.get("topic"));
	const experienceSlug = experienceSlugField(
		form.get(CONTACT_EXPERIENCE_SLUG_FIELD),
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
