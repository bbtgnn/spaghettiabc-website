/**
 * Site root Cloudflare resource names, binding names, tags, and jurisdiction.
 * Data only — `@spaghettiabc/cloudflare` reads this file. Edit values here.
 */

export const CF_ENVS = ["staging", "production"] as const;

/** Create-time jurisdiction for D1, R2, and KV (cannot change later). */
export const JURISDICTION = "eu" as const;

export const APP_TAG = "spaghettiabc" as const;

/** Worker binding names — identical across environments. */
export const BINDINGS = {
	DB: "DB",
	MEDIA: "MEDIA",
	SESSION: "SESSION",
	IMAGES: "IMAGES",
	EMDASH_ROOMS: "EMDASH_ROOMS",
} as const;

export const NAMES: Record<
	(typeof CF_ENVS)[number],
	{ worker: string; d1: string; r2: string; kv: string }
> = {
	staging: {
		worker: "spaghettiabc-staging",
		d1: "spaghettiabc-staging",
		r2: "spaghettiabc-staging-media",
		kv: "spaghettiabc-staging-session",
	},
	production: {
		worker: "spaghettiabc",
		d1: "spaghettiabc",
		r2: "spaghettiabc-media",
		kv: "spaghettiabc-session",
	},
};
