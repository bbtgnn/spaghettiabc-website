/**
 * Pure lookups over root Cloudflare name and ID data.
 * No I/O — config and cf:ensure import these helpers.
 */

import { APP_TAG, CF_ENVS, NAMES, resources } from "./site.ts";
import type { CfEnv, EnvResourceIds, ResourceNames } from "./types.ts";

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

export type ResolvedIds = {
	d1: string | undefined;
	kv: string | undefined;
	r2: string | undefined;
};

export function resolveIds(env: CfEnv): ResolvedIds {
	const block: EnvResourceIds = resources[env];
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
