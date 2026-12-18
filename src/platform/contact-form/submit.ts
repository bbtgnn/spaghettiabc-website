/**
 * Enquiry submit Module — parse → honeypot → rate-limit → Turnstile → inbox → transport.
 * HTTP adapters map the returned status to a redirect; they do not own this pipeline.
 */

import type { Locale } from "../i18n/ui.ts";
import {
	loadContactInbox,
	type ContactInboxResult,
} from "../impostazioni-sito/contact-email.ts";
import { clientIpFromRequest } from "./client-ip.ts";
import { contactTurnstileSecret, contactWorkerEnv } from "./env.ts";
import { parseContactForm } from "./parse.ts";
import {
	allowContactSubmission,
	contactRateLimitKey,
	type ContactRateLimitStore,
} from "./rate-limit.ts";
import type { ContactSubmitStatus } from "./return-path.ts";
import {
	buildContactMailPayload,
	createContactMailTransport,
	type ContactMailTransport,
} from "./transport.ts";
import { readTurnstileToken, verifyTurnstileToken } from "./turnstile.ts";

export type SubmitContactEnquiryInput = {
	form: FormData;
	request: Request;
	locale: Locale;
	/** Astro `locals` — Worker env / Turnstile secrets when deps omit overrides. */
	locals?: unknown;
};

export type SubmitContactEnquiryDeps = {
	allowSubmission?: (
		clientKey: string,
		store?: ContactRateLimitStore | null,
	) => Promise<boolean>;
	rateLimitStore?: ContactRateLimitStore | null;
	turnstileSecret?: string | null;
	verifyTurnstile?: (options: {
		secret: string;
		token: string;
		remoteIp?: string | null;
	}) => Promise<boolean>;
	loadInbox?: (locale: Locale) => Promise<ContactInboxResult>;
	createTransport?: (locals: unknown) => ContactMailTransport;
	clientIp?: (request: Request) => string | null;
	rateLimitKey?: (request: Request) => string;
};

/**
 * Run the full enquiry pipeline. Status semantics match the contact redirect
 * contract: honeypot → `sent`; bad parse / Turnstile → `invalid`;
 * rate-limit / inbox / send failure → `error`.
 */
export async function submitContactEnquiry(
	input: SubmitContactEnquiryInput,
	deps: SubmitContactEnquiryDeps = {},
): Promise<ContactSubmitStatus> {
	const { form, request, locale, locals } = input;

	const parsed = parseContactForm(form);
	if (!parsed.ok) return "invalid";
	if (parsed.honeypotFilled) return "sent";

	const rateLimitKey = deps.rateLimitKey ?? contactRateLimitKey;
	const allowSubmission = deps.allowSubmission ?? allowContactSubmission;
	const rateLimitStore =
		deps.rateLimitStore !== undefined
			? deps.rateLimitStore
			: (contactWorkerEnv(locals)?.SESSION ?? null);
	if (!(await allowSubmission(rateLimitKey(request), rateLimitStore))) {
		return "error";
	}

	const turnstileSecret =
		deps.turnstileSecret !== undefined
			? deps.turnstileSecret
			: contactTurnstileSecret(locals);
	if (turnstileSecret) {
		const verify = deps.verifyTurnstile ?? verifyTurnstileToken;
		const clientIp = deps.clientIp ?? clientIpFromRequest;
		const ok = await verify({
			secret: turnstileSecret,
			token: readTurnstileToken(form),
			remoteIp: clientIp(request),
		});
		if (!ok) return "invalid";
	}

	const loadInbox = deps.loadInbox ?? loadContactInbox;
	const inbox = await loadInbox(locale);
	if (!inbox.ok) return "error";

	const createTransport = deps.createTransport ?? createContactMailTransport;
	const transport = createTransport(locals);
	const payload = buildContactMailPayload(parsed.fields, inbox.to);
	const sent = await transport.send(payload);
	return sent.ok ? "sent" : "error";
}
