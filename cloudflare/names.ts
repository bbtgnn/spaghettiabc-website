/**
 * Shared Cloudflare resource names, binding names, tags, and jurisdiction.
 * Imported by cf:ensure and cloudflare.config.ts.
 */

export const CF_ENVS = ["staging", "production"] as const;
export type CfEnv = (typeof CF_ENVS)[number];

/** Create-time jurisdiction for D1, R2, and KV (cannot change later). */
export const JURISDICTION = "eu" as const;
export type Jurisdiction = typeof JURISDICTION;

export const APP_TAG = "spaghettiabc" as const;

/** Worker binding names — identical across environments. */
export const BINDINGS = {
	DB: "DB",
	MEDIA: "MEDIA",
	SESSION: "SESSION",
	IMAGES: "IMAGES",
	EMDASH_ROOMS: "EMDASH_ROOMS",
} as const;

export type BindingName = (typeof BINDINGS)[keyof typeof BINDINGS];

export type ResourceNames = {
	worker: string;
	d1: string;
	r2: string;
	kv: string;
};

const NAMES: Record<CfEnv, ResourceNames> = {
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

export function isCfEnv(value: string): value is CfEnv {
	return (CF_ENVS as readonly string[]).includes(value);
}

export function resourceNames(env: CfEnv): ResourceNames {
	return NAMES[env];
}

/** Resource Tagging key-value pairs for an environment. */
export function resourceTags(env: CfEnv): Readonly<Record<string, string>> {
	return {
		app: APP_TAG,
		environment: env,
	};
}
