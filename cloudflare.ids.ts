/**
 * Committed non-secret Cloudflare resource identifiers per environment.
 * Data only — `@spaghettiabc/cloudflare` reads and writes this file.
 * accountId is resolved at runtime (CLOUDFLARE_ACCOUNT_ID / auth), never here.
 *
 * Staging pins the current old-account IDs until remote phase 4.
 * Production omits d1/kv so config stays fail-closed until bootstrap.
 * cf:ensure writes this file; do not invent IDs by hand.
 */

export const resources: {
	staging: { d1?: string; kv?: string; r2?: string };
	production: { d1?: string; kv?: string; r2?: string };
} = {
	staging: {
		d1: "9e31e1ba-bccd-4222-8fc8-ab40e327eb61",
		kv: "d30d896b9e2b4b22bfd270bd524d1ca2",
		r2: "spaghettiabc-staging-media",
	},
	production: {
		// d1 and kv intentionally unset until cf:ensure -- production
		r2: "spaghettiabc-media",
	},
};
