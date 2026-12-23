/**
 * Keeps the visitor's message across POST → 303 round trips: a failed send, or the
 * consent step before the spam check.
 * It stays in this tab's sessionStorage: a server-side copy would store personal data.
 */
import { CONTACT_FIELDS } from "@spaghettiabc/contact-form/form";

const STORAGE_KEY = "contact-draft";
const DRAFT_FIELDS = [
	CONTACT_FIELDS.name,
	CONTACT_FIELDS.email,
	CONTACT_FIELDS.topic,
	CONTACT_FIELDS.message,
];

function draftControls(form: HTMLFormElement) {
	return DRAFT_FIELDS.flatMap((name) => {
		const control = form.elements.namedItem(name);
		return control instanceof HTMLInputElement ||
			control instanceof HTMLSelectElement ||
			control instanceof HTMLTextAreaElement
			? [{ name, control }]
			: [];
	});
}

function restoreDraft(form: HTMLFormElement): void {
	const raw = sessionStorage.getItem(STORAGE_KEY);
	if (!raw) return;
	const draft = JSON.parse(raw) as Record<string, unknown>;
	for (const { name, control } of draftControls(form)) {
		const value = draft[name];
		if (typeof value === "string" && !control.value) control.value = value;
	}
}

function saveDraft(form: HTMLFormElement): void {
	const draft: Record<string, string> = {};
	for (const { name, control } of draftControls(form)) {
		draft[name] = control.value;
	}
	sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
}

/** Storage can be blocked or full; the form must still submit normally. */
function quietly(run: () => void): void {
	try {
		run();
	} catch {
		// Losing the draft is the no-JS behaviour, not an error.
	}
}

/**
 * A stored draft means the last send did not go through, or the page reloaded to
 * grant the spam check, so any form page may restore it.
 */
export function initContactDraft(section: HTMLElement): void {
	const form = section.querySelector<HTMLFormElement>("form.contact-form");
	if (!form) {
		quietly(() => sessionStorage.removeItem(STORAGE_KEY));
		return;
	}
	quietly(() => restoreDraft(form));
	// On the section, because the consent form is a sibling of the enquiry form.
	section.addEventListener("submit", () => quietly(() => saveDraft(form)));
}
