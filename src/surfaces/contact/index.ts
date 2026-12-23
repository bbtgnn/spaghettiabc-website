/**
 * Modulo contatti copy and settings from Impostazioni sito. Pages load the entry
 * once and pass it in, so the form never fetches `site_globals` on its own.
 */
import {
	CONTACT_FIELDS,
	parseContactTopic,
	resolveContactInbox,
	type ContactSubmitStatus,
	type ContactTopic,
} from "@spaghettiabc/contact-form/form";
import type { SiteGlobal } from "../../../emdash-env";
import { uiTerm, type Locale, type UiKey } from "../../platform/i18n/ui.ts";
import { contactPath } from "../../platform/public-routes.ts";

/** Consent Gate purpose for the Turnstile spam check. */
export const TURNSTILE_CONSENT_PURPOSE = "turnstile" as const;

/** Where the Turnstile consent POST returns, so the loaded check is on screen. */
export const CONTACT_SPAM_CHECK_ANCHOR = "contact-spam-check";

export const CONTACT_TOPIC_UI_KEYS = {
	tailored: "contactTopicTailored",
	press: "contactTopicPress",
	formazione: "contactTopicFormazione",
	partnership: "contactTopicPartnership",
	other: "contactTopicOther",
} as const satisfies Record<ContactTopic, string>;

/** Modulo contatti with the topic already chosen (pass through `localePath`). */
export function contactTopicPath(topic: ContactTopic): string {
	return `${contactPath()}?${new URLSearchParams({ [CONTACT_FIELDS.topic]: topic })}`;
}

/** The topic a {@link contactTopicPath} link asked for; anything unknown is ignored. */
export function requestedContactTopic(url: URL): ContactTopic | null {
	return parseContactTopic(url.searchParams.get(CONTACT_FIELDS.topic));
}

export type ContactStatusTone = "success" | "error" | "warning";

export const CONTACT_STATUS_PRESENTATION: Record<
	ContactSubmitStatus,
	{ message: UiKey; tone: ContactStatusTone; offerInbox: boolean }
> = {
	sent: { message: "contactStatusSent", tone: "success", offerInbox: false },
	error: { message: "contactStatusError", tone: "error", offerInbox: true },
	invalid: {
		message: "contactStatusInvalid",
		tone: "warning",
		offerInbox: false,
	},
	unverified: {
		message: "contactStatusUnverified",
		tone: "warning",
		offerInbox: true,
	},
	unconfirmed: {
		message: "contactStatusUnconfirmed",
		tone: "warning",
		offerInbox: true,
	},
};

type EditAttributes = Record<string, unknown>;

export type ContactGlobalsSource =
	| {
			data: Pick<
				SiteGlobal,
				| "contact_title"
				| "contact_subtitle"
				| "contact_privacy_notice"
				| "contact_email"
			>;
			edit: {
				contact_title?: EditAttributes;
				contact_subtitle?: EditAttributes;
				contact_privacy_notice?: EditAttributes;
			};
	  }
	| null
	| undefined;

export type ContactIntro = {
	title: string;
	subtitle: string;
	edit: { title: EditAttributes; subtitle: EditAttributes };
};

export type ContactFormSettings = {
	/** Null when Flavia has not written one; the policy link still shows. */
	privacyNotice: NonNullable<SiteGlobal["contact_privacy_notice"]> | null;
	privacyNoticeEdit: EditAttributes;
	/** Offered when sending fails. Null while missing or still the seed placeholder. */
	inbox: string | null;
};

/** CMS title/subtitle; empty values fall back to ui.ts, as the catalogs do. */
export function buildContactIntro(
	globals: ContactGlobalsSource,
	locale: Locale,
): ContactIntro {
	return {
		title:
			globals?.data.contact_title?.trim() || uiTerm(locale, "contactPageTitle"),
		subtitle:
			globals?.data.contact_subtitle?.trim() ||
			uiTerm(locale, "contactPageLede"),
		edit: {
			title: globals?.edit.contact_title ?? {},
			subtitle: globals?.edit.contact_subtitle ?? {},
		},
	};
}

export function buildContactFormSettings(
	globals: ContactGlobalsSource,
): ContactFormSettings {
	const notice = globals?.data.contact_privacy_notice;
	const inbox = resolveContactInbox(globals?.data.contact_email);
	return {
		privacyNotice: notice?.length ? notice : null,
		privacyNoticeEdit: globals?.edit.contact_privacy_notice ?? {},
		inbox: inbox.ok ? inbox.to : null,
	};
}
