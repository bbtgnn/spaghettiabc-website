/**
 * Keeps the visitor's message across the POST → 303 round trip when sending fails.
 * It stays in this tab's sessionStorage: a server-side copy would store personal data.
 */
const STORAGE_KEY = "contact-draft";
const DRAFT_FIELDS = ["name", "email", "topic", "message"] as const;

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

export function initContactDraft(section: HTMLElement): void {
	const { status } = section.dataset;
	if (status === "sent") {
		quietly(() => sessionStorage.removeItem(STORAGE_KEY));
	}
	const form = section.querySelector("form");
	if (!form) return;
	if (status === "error" || status === "invalid") {
		quietly(() => restoreDraft(form));
	}
	form.addEventListener("submit", () => quietly(() => saveDraft(form)));
}
