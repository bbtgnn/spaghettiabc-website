/**
 * Delivery can take several seconds before the POST redirects back, so the button
 * shows that it is working and refuses a second send.
 */
function setSending(section: HTMLElement, sending: boolean): void {
	// Looked up each time: the spam check's server island replaces the button.
	const button = section.querySelector<HTMLButtonElement>("[data-contact-submit]");
	if (!button) return;
	button.disabled = sending;
	button.ariaBusy = String(sending);
}

export function initSendingState(section: HTMLElement): void {
	section
		.querySelector("form.contact-form")
		?.addEventListener("submit", () => setSending(section, true));
	// The back button can restore the page exactly as it was left: still sending.
	window.addEventListener("pageshow", (event) => {
		if (event.persisted && section.querySelector("[data-contact-submit][aria-busy='true']")) {
			setSending(section, false);
		}
	});
}
