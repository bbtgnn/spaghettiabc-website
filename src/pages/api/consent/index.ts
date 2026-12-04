import type { APIRoute } from "astro";
import {
	CONSENT_COOKIE,
	CONSENT_MAX_AGE_SEC,
	consentCookieOptions,
	grantConsentPurpose,
	isConsentPurpose,
	safeConsentReturnPath,
} from "../../../platform/consent-gate/index.ts";

/**
 * No-JS Consent Gate endpoint (D1–D2): grant a purpose or withdraw all,
 * then 303 back. GET is rejected so a link prefetch cannot set the cookie.
 * Site Chrome footer Cookie settings posts intent=withdraw.
 */
export const POST: APIRoute = async ({ request, cookies, redirect, url }) => {
	const form = await request.formData();
	const returnTo = safeConsentReturnPath(form.get("return")?.toString(), "/");
	const intent = form.get("intent")?.toString() ?? "grant";
	const secure = url.protocol === "https:";

	if (intent === "withdraw") {
		cookies.set(CONSENT_COOKIE, "", consentCookieOptions(secure, 0));
		return redirect(returnTo, 303);
	}

	const purposeRaw = form.get("purpose")?.toString();
	if (!isConsentPurpose(purposeRaw)) {
		return new Response("Bad Request", { status: 400 });
	}

	const existing = cookies.get(CONSENT_COOKIE)?.value;
	cookies.set(
		CONSENT_COOKIE,
		grantConsentPurpose(existing, purposeRaw),
		consentCookieOptions(secure, CONSENT_MAX_AGE_SEC),
	);

	return redirect(returnTo, 303);
};

export const GET: APIRoute = async () =>
	new Response("Method Not Allowed", {
		status: 405,
		headers: { Allow: "POST" },
	});
