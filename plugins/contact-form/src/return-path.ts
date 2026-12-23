import { CONTACT_FORM_ANCHOR, type ContactSubmitStatus } from "./form.ts";

const ORIGIN = "https://return.invalid";

/**
 * Where the visitor goes after the POST: the form's `return` page with the outcome.
 * EmDash refuses off-site redirects too, but only after the mail has been sent.
 * Checks the parsed URL, not the raw string: `/\t/evil.test` and `/.//evil.test`
 * only turn protocol-relative after normalization.
 */
export function contactRedirectPath(
	raw: unknown,
	status: ContactSubmitStatus,
): string {
	const path = typeof raw === "string" ? raw.trim() : "";
	const parsed =
		path.startsWith("/") && URL.canParse(path, ORIGIN)
			? new URL(path, ORIGIN)
			: null;
	const safe =
		parsed?.origin === ORIGIN && !parsed.pathname.startsWith("//")
			? parsed
			: new URL("/", ORIGIN);
	safe.searchParams.set("status", status);
	safe.hash = CONTACT_FORM_ANCHOR;
	return `${safe.pathname}${safe.search}${safe.hash}`;
}
