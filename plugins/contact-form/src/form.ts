/**
 * Contract between the site's enquiry form and this plugin. The site owns markup,
 * copy, and consent; it imports names, limits, and statuses from here so the page
 * and the server cannot disagree.
 */

export const CONTACT_PLUGIN_ID = "contact-form";
export const CONTACT_SUBMIT_PATH = `/_emdash/api/plugins/${CONTACT_PLUGIN_ID}/submit`;

/** Form section id: the redirect lands here so the result is on screen. */
export const CONTACT_FORM_ANCHOR = "contact-form";

/** `unconfirmed`: the provider did not answer in time, so the mail may or may not go out. */
export const CONTACT_SUBMIT_STATUSES = [
	"sent",
	"error",
	"invalid",
	"unverified",
	"unconfirmed",
] as const;
export type ContactSubmitStatus = (typeof CONTACT_SUBMIT_STATUSES)[number];

export function parseContactSubmitStatus(
	raw: string | null,
): ContactSubmitStatus | null {
	return CONTACT_SUBMIT_STATUSES.find((status) => status === raw) ?? null;
}

/** Optional subject; each topic's mail label is in `mail.ts`, its page label in the site. */
export const CONTACT_TOPICS = [
	"tailored",
	"press",
	"formazione",
	"partnership",
	"other",
] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export function parseContactTopic(raw: string | null): ContactTopic | null {
	return CONTACT_TOPICS.find((topic) => topic === raw) ?? null;
}

/** Posted name of every field this form writes. */
export const CONTACT_FIELDS = {
	name: "name",
	email: "email",
	topic: "topic",
	message: "message",
	/** Optional Scheda Richiesta attribution (hidden). */
	experienceSlug: "experience_slug",
	locale: "locale",
	/** Page to go back to with the outcome. */
	returnPath: "return",
	/**
	 * Hidden field — bots that fill it get a silent success redirect. The name must
	 * mean nothing to browser autofill (`website`, `company`, … get filled for real
	 * visitors, whose message would then vanish).
	 */
	honeypot: "leave_blank",
} as const;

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

export const TURNSTILE_SITE_KEY_SETTING = "turnstileSiteKey";
/** Names this form's widget, so a token solved for another form is refused. */
export const TURNSTILE_ACTION = "contact";

const SEED_PLACEHOLDER_CONTACT_EMAIL = "hello@example.com";

export type ContactInboxResult =
	| { ok: true; to: string }
	| { ok: false; reason: "missing" | "placeholder" };

/** Impostazioni sito `contact_email`; the seed placeholder is not a deliverable inbox. */
export function resolveContactInbox(raw: unknown): ContactInboxResult {
	const to = typeof raw === "string" ? raw.trim() : "";
	if (!to) return { ok: false, reason: "missing" };
	if (to.toLowerCase() === SEED_PLACEHOLDER_CONTACT_EMAIL) {
		return { ok: false, reason: "placeholder" };
	}
	return { ok: true, to };
}

/** The site key alone switches Turnstile on, for the page and the submission alike; null is off. */
export function resolveTurnstileSiteKey(raw: unknown): string | null {
	return (typeof raw === "string" && raw.trim()) || null;
}
