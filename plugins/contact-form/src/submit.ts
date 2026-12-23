/**
 * Enquiry submission: parse → honeypot → rate limit → Turnstile → inbox → mail.
 * Nothing about the enquiry is stored or logged (ADR-0013).
 */
import type { ContentAccess, PluginContext } from "emdash";
import {
	CONTACT_FIELDS,
	CONTACT_INBOX_SETTING,
	TURNSTILE_SITE_KEY_SETTING,
	filledSetting,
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

type TourEntry = Awaited<ReturnType<ContentAccess["list"]>>["items"][number];

/** Published tour by slug: plugins can only look entries up by id, so walk the list. */
async function findTour(
	content: EnquiryContext["content"],
	slug: string,
	locale: string,
): Promise<TourEntry | null> {
	let fallback: TourEntry | null = null;
	let cursor: string | undefined;
	do {
		const page = await content?.list("tours", {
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
	const title = (await findTour(content, slug, locale))?.data.title;
	return typeof title === "string" && title.trim()
		? { slug, title: title.trim() }
		: null;
}

async function checkTurnstile(
	ctx: EnquiryContext,
	form: PostedForm,
	notDelivered: (cause: string) => void,
): Promise<ContactSubmitStatus | null> {
	if (!filledSetting(await ctx.settings.get(TURNSTILE_SITE_KEY_SETTING))) {
		return null;
	}

	// Reading throws when the stored secret can no longer be decrypted.
	const secret = filledSetting(
		await ctx.settings.get(TURNSTILE_SECRET_SETTING).catch(() => null),
	);
	if (!secret || !ctx.http) {
		notDelivered("turnstile secret missing or unreadable");
		return "error";
	}
	const token = readTurnstileToken(form);
	if (!token) return "unverified";
	const check = await verifyTurnstileToken(
		{ secret, token, hostname: ctx.hostname },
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

	const inbox = filledSetting(await ctx.settings.get(CONTACT_INBOX_SETTING));
	if (!inbox) {
		notDelivered("inbox missing");
		return "error";
	}
	if (!ctx.email) {
		notDelivered("no email provider");
		return "error";
	}

	const experienceSlug = parsed.fields.experienceSlug;
	const experience = experienceSlug
		? await loadExperience(
				ctx.content,
				experienceSlug,
				String(form.get(CONTACT_FIELDS.locale) ?? ""),
			)
		: null;
	try {
		await ctx.email.send(buildContactMail(parsed.fields, inbox, experience));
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
