import type { APIRoute } from "astro";
import type { Locale } from "../../../platform/i18n/ui.ts";
import { resolveLocale } from "../../../platform/i18n/utils.ts";
import {
	contactRedirectUrl,
	submitContactEnquiry,
} from "../../../platform/contact-form/index.ts";

/**
 * Modulo contatti delivery — multipart POST, 303 back to the contact page.
 * Pipeline lives in {@link submitContactEnquiry}; this route only maps status → redirect.
 */
export const POST: APIRoute = async ({ request, redirect }) => {
	let form: FormData;
	try {
		form = await request.formData();
	} catch {
		return new Response("Bad Request", { status: 400 });
	}
	const locale: Locale = resolveLocale(form.get("locale")?.toString());
	const returnRaw = form.get("return")?.toString();

	const status = await submitContactEnquiry({
		form,
		request,
		locale,
	});
	return redirect(contactRedirectUrl(returnRaw, locale, status), 303);
};

export const GET: APIRoute = async () =>
	new Response("Method Not Allowed", {
		status: 405,
		headers: { Allow: "POST" },
	});
