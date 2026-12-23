/**
 * Enquiry submit Module — parse → honeypot → rate-limit → Turnstile → inbox → transport.
 * HTTP adapters map the returned status to a redirect; they do not own this pipeline.
 */

import type { Locale } from "../i18n/ui.ts";
import {
	loadContactInbox,
	type ContactInboxResult,
} from "../impostazioni-sito/contact-email.ts";
import { loadContactWorkerEnv, type ContactWorkerEnv } from "./env.ts";
import {
	loadEnquiryExperience,
	type EnquiryExperience,
} from "./experience.ts";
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
import {
	readTurnstileToken,
	turnstileConfig,
	verifyTurnstileToken,
	type VerifyTurnstile,
} from "./turnstile.ts";

export type SubmitContactEnquiryInput = {
	form: FormData;
	request: Request;
	locale: Locale;
};

export type SubmitContactEnquiryDeps = {
	allowSubmission?: (
		clientKey: string,
		store?: ContactRateLimitStore | null,
	) => Promise<boolean>;
	/** Rate-limit store, Turnstile keys, and mail binding all come from here. */
	workerEnv?: ContactWorkerEnv | null;
	verifyTurnstile?: VerifyTurnstile;
	loadInbox?: (locale: Locale) => Promise<ContactInboxResult>;
	loadExperience?: (
		slug: string,
		locale: Locale,
	) => Promise<EnquiryExperience | null>;
	createTransport?: (env: ContactWorkerEnv | null) => ContactMailTransport;
	rateLimitKey?: (request: Request) => string;
};

/**
 * Run the full enquiry pipeline. Status semantics match the contact redirect
 * contract: honeypot → `sent`; bad parse → `invalid`;
 * Turnstile missing or refused → `unverified`;
 * rate-limit / inbox / configuration / send failure → `error`.
 */
export async function submitContactEnquiry(
	input: SubmitContactEnquiryInput,
	deps: SubmitContactEnquiryDeps = {},
): Promise<ContactSubmitStatus> {
	const { form, request, locale } = input;

	const parsed = parseContactForm(form);
	if (!parsed.ok) return "invalid";
	if (parsed.honeypotFilled) return "sent";

	const workerEnv =
		deps.workerEnv !== undefined
			? deps.workerEnv
			: await loadContactWorkerEnv();

	const rateLimitKey = deps.rateLimitKey ?? contactRateLimitKey;
	const allowSubmission = deps.allowSubmission ?? allowContactSubmission;
	if (
		!(await allowSubmission(rateLimitKey(request), workerEnv?.SESSION ?? null))
	) {
		return "error";
	}

	const turnstile = turnstileConfig(workerEnv);
	if (turnstile) {
		if (!turnstile.secret) return "error";
		const token = readTurnstileToken(form);
		const verifyTurnstile = deps.verifyTurnstile ?? verifyTurnstileToken;
		if (!token || !(await verifyTurnstile({ secret: turnstile.secret, token }))) {
			return "unverified";
		}
	}

	const loadInbox = deps.loadInbox ?? loadContactInbox;
	const inbox = await loadInbox(locale);
	if (!inbox.ok) return "error";

	const { experienceSlug } = parsed.fields;
	const loadExperience = deps.loadExperience ?? loadEnquiryExperience;
	const experience = experienceSlug
		? await loadExperience(experienceSlug, locale)
		: null;

	const createTransport = deps.createTransport ?? createContactMailTransport;
	const transport = createTransport(workerEnv);
	const payload = buildContactMailPayload(parsed.fields, inbox.to, experience);
	const sent = await transport.send(payload);
	return sent.ok ? "sent" : "error";
}
