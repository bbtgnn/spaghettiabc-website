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

/** Hidden field — bots that fill it get a silent success redirect. */
export const CONTACT_HONEYPOT_FIELD = "website";

/** Optional Scheda Richiesta attribution (hidden). */
export const CONTACT_EXPERIENCE_SLUG_FIELD = "experience_slug";
export const CONTACT_EXPERIENCE_TITLE_FIELD = "experience_title";

const TOPIC_SET = new Set<string>(CONTACT_TOPICS);

const NAME_MAX = 200;
const MESSAGE_MIN = 1;
const MESSAGE_MAX = 10_000;
const EXPERIENCE_SLUG_MAX = 200;
const EXPERIENCE_TITLE_MAX = 300;

export type ContactFormFields = {
	name: string;
	email: string;
	message: string;
	topic: ContactTopic | null;
	experienceSlug: string | null;
	experienceTitle: string | null;
};

export type ParseContactFormResult =
	| { ok: true; fields: ContactFormFields; honeypotFilled: boolean }
	| { ok: false };

function trimField(raw: FormDataEntryValue | null): string {
	return raw?.toString().trim() ?? "";
}

function isValidEmail(email: string): boolean {
	if (email.length < 3 || email.length > 254) return false;
	// Practical subset — delivery bounces are acceptable; block obvious garbage.
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isContactTopic(
	raw: string | null | undefined,
): raw is ContactTopic {
	return typeof raw === "string" && TOPIC_SET.has(raw);
}

function optionalExperienceField(
	raw: FormDataEntryValue | null,
	max: number,
): string | null {
	const value = trimField(raw);
	if (!value) return null;
	if (value.length > max) return null;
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
				experienceTitle: null,
			},
			honeypotFilled: true,
		};
	}

	const name = trimField(form.get("name"));
	const email = trimField(form.get("email"));
	const message = trimField(form.get("message"));
	const topicRaw = trimField(form.get("topic"));
	const experienceSlug = optionalExperienceField(
		form.get(CONTACT_EXPERIENCE_SLUG_FIELD),
		EXPERIENCE_SLUG_MAX,
	);
	const experienceTitle = optionalExperienceField(
		form.get(CONTACT_EXPERIENCE_TITLE_FIELD),
		EXPERIENCE_TITLE_MAX,
	);

	if (!name || name.length > NAME_MAX) return { ok: false };
	if (!isValidEmail(email)) return { ok: false };
	if (message.length < MESSAGE_MIN || message.length > MESSAGE_MAX) {
		return { ok: false };
	}

	let topic: ContactTopic | null = null;
	// Experience attribution is the subject; a posted topic is not part of Richiesta.
	if (!experienceSlug && !experienceTitle && topicRaw) {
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
			experienceTitle,
		},
		honeypotFilled: false,
	};
}
