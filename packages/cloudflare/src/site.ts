/**
 * Site-owned Cloudflare data. Static imports keep Worker config evaluation synchronous.
 * Paths are from this package to the repo root names/IDs files.
 */
export {
	APP_TAG,
	BINDINGS,
	CF_ENVS,
	JURISDICTION,
	NAMES,
} from "../../../cloudflare.names.ts";
export { resources } from "../../../cloudflare.ids.ts";
