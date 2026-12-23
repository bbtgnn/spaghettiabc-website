/**
 * Public surface of the site Cloudflare toolchain package.
 * The site adds root `cloudflare.config.ts`, `cloudflare.names.ts`, and `cloudflare.ids.ts`;
 * this package reads the two data files.
 */

export {
	APP_TAG,
	BINDINGS,
	CF_ENVS,
	JURISDICTION,
	NAMES,
	resources,
} from "./site.ts";
export type {
	BindingName,
	CfEnv,
	EnvResourceIds,
	Jurisdiction,
	ResourceNames,
} from "./types.ts";
export {
	hasStorageIds,
	isCfEnv,
	requireStorageIds,
	resolveIds,
	resourceNames,
	resourceTags,
} from "./resources.ts";
export type { ResolvedIds, StorageIds } from "./resources.ts";
export { runEnsure } from "./ensure/run.ts";
export type { EnsureDeps, EnsureMode, EnsureResult } from "./ensure/run.ts";
