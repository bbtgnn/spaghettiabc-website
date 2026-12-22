/**
 * Committed non-secret Cloudflare resource identifiers per environment.
 * accountId is resolved at runtime (CLOUDFLARE_ACCOUNT_ID / auth), never here.
 *
 * Staging pins the current old-account IDs until remote phase 4.
 * Production omits d1/kv so config stays fail-closed until bootstrap.
 */

import { type CfEnv, resourceNames } from "./names.ts";

export type EnvResourceIds = {
	d1?: string;
	kv?: string;
	/** R2 identity is the bucket name. */
	r2?: string;
};

export type ResourcesByEnv = {
	staging: EnvResourceIds;
	production: EnvResourceIds;
};

export const resources: ResourcesByEnv = {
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

export type ResolvedIds = {
	d1: string | undefined;
	kv: string | undefined;
	r2: string | undefined;
};

export function resolveIds(env: CfEnv): ResolvedIds {
	const block = resources[env];
	return {
		d1: block.d1,
		kv: block.kv,
		r2: block.r2 ?? resourceNames(env).r2,
	};
}

/** True when D1 and KV UUIDs are present (required for Worker bindings). */
export function hasStorageIds(env: CfEnv): boolean {
	const ids = resolveIds(env);
	return Boolean(ids.d1 && ids.kv);
}

export type StorageIds = {
	d1: string;
	kv: string;
	r2: string;
};

/**
 * Returns committed storage IDs or throws so deploy cannot auto-provision.
 */
export function requireStorageIds(env: CfEnv): StorageIds {
	const ids = resolveIds(env);
	if (!ids.d1 || !ids.kv) {
		throw new Error(
			`${env} Cloudflare resources require D1 id and KV id; run npm run cf:ensure -- ${env}`,
		);
	}
	return {
		d1: ids.d1,
		kv: ids.kv,
		r2: ids.r2 ?? resourceNames(env).r2,
	};
}
