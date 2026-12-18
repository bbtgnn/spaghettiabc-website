import type { APIRoute } from "astro";
import type { Locale } from "../../../platform/i18n/ui.ts";
import { resolveLocale } from "../../../platform/i18n/utils.ts";
import {
	allowContactSubmission,
	buildContactMailPayload,
	contactRateLimitKey,
	contactRedirectUrl,
	contactTurnstileSecret,
	contactWorkerEnv,
	createContactMailTransport,
	parseContactForm,
	readTurnstileToken,
	resolveContactDestination,
	verifyTurnstileToken,
} from "../../../platform/contact-form/index.ts";

/**
 * Modulo contatti delivery — multipart POST, 303 back to the contact page.
 * No submission store; honeypot + Turnstile (when configured) + rate limit.
 */
export const POST: APIRoute = async ({ request, redirect, locals }) => {
	const form = await request.formData();
	const locale: Locale = resolveLocale(form.get("locale")?.toString());
	const returnRaw = form.get("return")?.toString();

	const parsed = parseContactForm(form);
	if (!parsed.ok) {
		return redirect(contactRedirectUrl(returnRaw, locale, "invalid"), 303);
	}

	if (parsed.honeypotFilled) {
		return redirect(contactRedirectUrl(returnRaw, locale, "sent"), 303);
	}

	const env = contactWorkerEnv(locals);
	const clientKey = contactRateLimitKey(request);
	if (!(await allowContactSubmission(clientKey, env?.SESSION ?? null))) {
		return redirect(contactRedirectUrl(returnRaw, locale, "error"), 303);
	}

	const turnstileSecret = contactTurnstileSecret(locals);
	if (turnstileSecret) {
		const token = readTurnstileToken(form);
		const remoteIp =
			request.headers.get("cf-connecting-ip") ??
			request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
			null;
		const ok = await verifyTurnstileToken({
			secret: turnstileSecret,
			token,
			remoteIp,
		});
		if (!ok) {
			return redirect(contactRedirectUrl(returnRaw, locale, "invalid"), 303);
		}
	}

	const destination = await resolveContactDestination(locale);
	if (!destination.ok) {
		return redirect(contactRedirectUrl(returnRaw, locale, "error"), 303);
	}

	const transport = createContactMailTransport(locals);
	const payload = buildContactMailPayload(parsed.fields, destination.to);
	const sent = await transport.send(payload);
	const status = sent.ok ? "sent" : "error";
	return redirect(contactRedirectUrl(returnRaw, locale, status), 303);
};

export const GET: APIRoute = async () =>
	new Response("Method Not Allowed", {
		status: 405,
		headers: { Allow: "POST" },
	});
