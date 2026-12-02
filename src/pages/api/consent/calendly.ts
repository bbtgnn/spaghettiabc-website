import type { APIRoute } from "astro";
import {
	CALENDLY_EMBED_CONSENT_COOKIE,
	CALENDLY_EMBED_CONSENT_VALUE,
	calendlyEmbedConsentCookieSetOptions,
	safeConsentReturnPath,
} from "../../../utils/calendly-embed/consent";

/**
 * No-JS consent grant for Prenotazione (backlog D2): set the first-party
 * technical cookie and 303 back to the Scheda. GET is rejected so the
 * endpoint cannot be triggered by a mere link prefetch.
 */
export const POST: APIRoute = async ({ request, cookies, redirect, url }) => {
	const form = await request.formData();
	const returnTo = safeConsentReturnPath(
		form.get("return")?.toString(),
		"/",
	);

	cookies.set(
		CALENDLY_EMBED_CONSENT_COOKIE,
		CALENDLY_EMBED_CONSENT_VALUE,
		calendlyEmbedConsentCookieSetOptions(url.protocol === "https:"),
	);

	return redirect(returnTo, 303);
};

export const GET: APIRoute = async () =>
	new Response("Method Not Allowed", {
		status: 405,
		headers: { Allow: "POST" },
	});
