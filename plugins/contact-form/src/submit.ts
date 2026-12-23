/**
 * Enquiry submission: parse → honeypot → rate limit → Turnstile → inbox → mail.
 * Nothing about the enquiry is stored or logged (ADR-0013).
 */
import type { ContentAccess, PluginContext } from "emdash";
import {
	CONTACT_FIELDS,
	TURNSTILE_SITE_KEY_SETTING,
	resolveContactInbox,
	resolveTurnstileSiteKey,
	type ContactSubmitStatus,
} from "./form.ts";
import {
	buildContactMail,
	isDeliveryTimeout,
	sendErrorCode,
	type EnquiryExperience,
} from "./mail.ts";
import { parseContactForm, type PostedForm } from "./parse.ts";
import { allowAttempt, type RateLimitContext } from "./rate-limit.ts";
import { readTurnstileToken, verifyTurnstileToken } from "./turnstile.ts";

export const TURNSTILE_SECRET_SETTING = "turnstileSecret";

export type EnquiryContext = {
	settings: Pick<PluginContext["settings"], "get">;
	content?: Pick<ContentAccess, "list">;
	http?: PluginContext["http"];
	/** Undefined while EmDash has no active email provider. */
	email?: PluginContext["email"];
	log: Pick<PluginContext["log"], "error" | "warn">;
	rateLimit: RateLimitContext;
	ip: string | null;
	/** Host the form was posted to. */
	hostname: string;
};

type PublishedEntry = Awaited<ReturnType<ContentAccess["list"]>>["items"][number];

/** Published entry by slug: plugins can only look entries up by id, so walk the list. */
async function findPublished(
	content: EnquiryContext["content"],
	collection: string,
	slug: string,
	locale: string,
): Promise<PublishedEntry | null> {
	let fallback: PublishedEntry | null = null;
	let cursor: string | undefined;
	do {
		const page = await content?.list(collection, {
			where: { status: "published" },
			limit: 100,
			cursor,
		});
		for (const item of page?.items ?? []) {
			if (item.slug !== slug) continue;
			if (item.locale === locale) return item;
			fallback ??= item;
		}
		cursor = page?.cursor;
	} while (cursor);
	return fallback;
}

/**
 * The form posts only a slug: the title becomes the mail subject, so it must come
 * from the CMS and not from the visitor. Unknown slugs read as a general enquiry.
 */
async function loadExperience(
	content: EnquiryContext["content"],
	slug: string,
	locale: string,
): Promise<EnquiryExperience | null> {
	const title = (await findPublished(content, "tours", slug, locale))?.data.title;
	return typeof title === "string" && title.trim()
		? { slug, title: title.trim() }
		: null;
}

async function checkTurnstile(
	ctx: EnquiryContext,
	form: PostedForm,
	notDelivered: (cause: string) => void,
): Promise<ContactSubmitStatus | null> {
	const siteKey = await ctx.settings.get(TURNSTILE_SITE_KEY_SETTING);
	if (!resolveTurnstileSiteKey(siteKey)) return null;

	// Reading throws when the stored secret can no longer be decrypted.
	const secret = await ctx.settings
		.get<string>(TURNSTILE_SECRET_SETTING)
		.catch(() => null);
	if (!secret?.trim() || !ctx.http) {
		notDelivered("turnstile secret missing or unreadable");
		return "error";
	}
	const token = readTurnstileToken(form);
	if (!token) return "unverified";
	const check = await verifyTurnstileToken(
		{ secret: secret.trim(), token, hostname: ctx.hostname },
		ctx.http.fetch,
	);
	if (check.ok) return null;
	if (check.fault) notDelivered(`turnstile ${check.fault}`);
	return "unverified";
}

export async function submitEnquiry(
	ctx: EnquiryContext,
	form: PostedForm,
): Promise<ContactSubmitStatus> {
	/**
	 * Nothing is stored, so this line is the only trace of an enquiry the site failed
	 * to deliver. Pass fixed causes and codes, never enquiry data.
	 */
	const notDelivered = (cause: string) =>
		ctx.log.error(`enquiry not delivered: ${cause}`);

	const parsed = parseContactForm(form);
	if (!parsed.ok) return "invalid";
	if (parsed.honeypotFilled) return "sent";

	const allowed = await allowAttempt(ctx.rateLimit, ctx.ip).catch(() => {
		ctx.log.warn("rate limit unavailable, accepting the enquiry");
		return true;
	});
	if (!allowed) return "error";

	const refusal = await checkTurnstile(ctx, form, notDelivered);
	if (refusal) return refusal;

	const locale = String(form.get(CONTACT_FIELDS.locale) ?? "");
	const site = await findPublished(ctx.content, "site_globals", "site", locale);
	const inbox = resolveContactInbox(site?.data.contact_email);
	if (!inbox.ok) {
		notDelivered(`inbox ${inbox.reason}`);
		return "error";
	}
	if (!ctx.email) {
		notDelivered("no email provider");
		return "error";
	}

	const experienceSlug = parsed.fields.experienceSlug;
	const experience = experienceSlug
		? await loadExperience(ctx.content, experienceSlug, locale)
		: null;
	try {
		await ctx.email.send(buildContactMail(parsed.fields, inbox.to, experience));
		return "sent";
	} catch (error) {
		if (isDeliveryTimeout(error)) {
			notDelivered("provider timeout, delivery unconfirmed");
			return "unconfirmed";
		}
		notDelivered(`send failed ${sendErrorCode(error)}`);
		return "error";
	}
}
