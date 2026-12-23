/**
 * Committed non-secret Cloudflare resource identifiers per environment.
 * Data only — `@spaghettiabc/cloudflare` reads and writes this file.
 * accountId is resolved at runtime (CLOUDFLARE_ACCOUNT_ID / auth), never here.
 *
 * Staging pins the spaghettiabc-account EU D1/KV created by cf:ensure.
 * Production omits d1/kv so config stays fail-closed until bootstrap.
 * cf:ensure writes this file; do not invent IDs by hand.
 */

export const resources: {
	staging: { d1?: string; kv?: string; r2?: string };
	production: { d1?: string; kv?: string; r2?: string };
} = {
	staging: {
		d1: "a293e92a-e835-4210-90da-10b1a1e0f8d9",
		kv: "873d0e1d00284e1db3df4c0d9114e3ad",
		r2: "spaghettiabc-staging-media",
	},
	production: {
		// d1 and kv intentionally unset until cf:ensure -- production
		r2: "spaghettiabc-media",
	},
};
