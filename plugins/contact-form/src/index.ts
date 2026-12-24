import {
	definePlugin,
	definePluginRoute,
	type PluginContext,
	type PluginDescriptor,
	type StorageCollection,
} from "emdash";
import { pluginResponse } from "emdash/plugin";
import {
	CONTACT_FIELDS,
	CONTACT_INBOX_SETTING,
	CONTACT_PLUGIN_ID,
	TURNSTILE_SITE_KEY_SETTING,
	type ContactSubmitStatus,
} from "./form.ts";
import { pruneAttempts, type Attempts } from "./rate-limit.ts";
import { contactRedirectPath } from "./return-path.ts";
import { TURNSTILE_SECRET_SETTING, submitEnquiry } from "./submit.ts";
import { TURNSTILE_TEST_KEYS } from "./turnstile.ts";
import packageJson from "../package.json" with { type: "json" };

const PLUGIN_VERSION = packageJson.version;
/** Longest accepted message, percent-encoded, plus the other fields and the token. */
const MAX_BODY_BYTES = 128 * 1024;
/** Reserved domain: local mail is only printed, and must reach nobody if it ever is sent. */
const LOCAL_INBOX = "inbox@example.com";

export type ContactFormPluginOptions = {
	/**
	 * Local dev: store a test inbox and Cloudflare's published always-pass keys on
	 * first boot, because a wiped local database has no plugin settings.
	 */
	localDefaults?: boolean;
};

export function contactFormPlugin(
	options: ContactFormPluginOptions = {},
): PluginDescriptor<ContactFormPluginOptions> {
	return {
		id: CONTACT_PLUGIN_ID,
		version: PLUGIN_VERSION,
		format: "native",
		entrypoint: "@spaghettiabc/contact-form",
		options,
	};
}

/** Never throws: EmDash disables a plugin whose activation fails. */
async function storeLocalDefaults({
	settings,
	log,
}: Pick<PluginContext, "settings" | "log">): Promise<void> {
	try {
		await settings.set(CONTACT_INBOX_SETTING, LOCAL_INBOX);
		// Secret first: a site key without it would fail every submission.
		await settings.set(TURNSTILE_SECRET_SETTING, TURNSTILE_TEST_KEYS.secret);
		await settings.set(TURNSTILE_SITE_KEY_SETTING, TURNSTILE_TEST_KEYS.siteKey);
	} catch {
		log.warn("Turnstile stays off: storing its test keys needs EMDASH_ENCRYPTION_KEY");
	}
}

const attemptsOf = (storage: PluginContext["storage"]) =>
	storage.attempts as StorageCollection<Attempts>;

export function createPlugin(options: ContactFormPluginOptions = {}) {
	return definePlugin({
		id: CONTACT_PLUGIN_ID,
		version: PLUGIN_VERSION,
		capabilities: ["content:read", "email:send", "network:request"],
		allowedHosts: ["challenges.cloudflare.com"],
		storage: { attempts: { indexes: ["windowStart", "count"] } },
		admin: {
			settingsSchema: {
				[CONTACT_INBOX_SETTING]: {
					type: "email",
					label: "Email di destinazione",
					description:
						"Riceve i messaggi del modulo contatti; vuota, ogni invio fallisce. I visitatori la vedono quando un invio non riesce. Dopo ogni modifica apri Impostazioni → Cache e premi «Refresh all pages».",
				},
				[TURNSTILE_SITE_KEY_SETTING]: {
					type: "string",
					label: "Turnstile site key",
					description:
						"Attiva il controllo antispam del modulo contatti; vuota lo disattiva. Dopo ogni modifica apri Impostazioni → Cache e premi «Refresh all pages», altrimenti alcuni visitatori vedono ancora il modulo precedente.",
				},
				[TURNSTILE_SECRET_SETTING]: {
					type: "secret",
					label: "Turnstile secret key",
					description:
						"Chiave segreta dello stesso widget: senza, con la site key attiva, ogni invio fallisce. Richiede EMDASH_ENCRYPTION_KEY.",
				},
			},
		},
		hooks: {
			"plugin:activate": async (_event, ctx) => {
				await ctx.cron?.schedule("prune-attempts", { schedule: "@hourly" });
				if (options.localDefaults) await storeLocalDefaults(ctx);
			},
			cron: async (_event, ctx) => {
				await pruneAttempts(attemptsOf(ctx.storage));
			},
		},
		routes: {
			submit: definePluginRoute({
				public: true,
				methods: ["POST"],
				request: { body: "form-data", maxBytes: MAX_BODY_BYTES },
				response: "raw",
				handler: async (ctx) => {
					const form = new Map(
						ctx.input.entries.flatMap((entry) =>
							entry.kind === "text" ? [[entry.name, entry.value] as const] : [],
						),
					);
					let status: ContactSubmitStatus;
					try {
						status = await submitEnquiry(
							{
								settings: ctx.settings,
								content: ctx.content,
								http: ctx.http,
								email: ctx.email,
								log: ctx.log,
								rateLimit: { kv: ctx.kv, attempts: attemptsOf(ctx.storage) },
								ip: ctx.requestMeta.ip,
								hostname: new URL(ctx.request.url).hostname,
							},
							form,
						);
					} catch (error) {
						ctx.log.error(
							`enquiry not delivered: unexpected ${error instanceof Error ? error.name : "error"}`,
						);
						status = "error";
					}
					return pluginResponse({
						status: 303,
						headers: {
							location: contactRedirectPath(
								form.get(CONTACT_FIELDS.returnPath),
								status,
							),
						},
						body: null,
					});
				},
			}),
		},
	});
}

export default createPlugin;
