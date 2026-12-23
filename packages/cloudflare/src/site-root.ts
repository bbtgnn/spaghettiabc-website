import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Walk up to the site that owns the root Cloudflare data files.
 * The package may be loaded through a node_modules symlink, so counting `..` is brittle.
 */
export function siteRoot(fromUrl: string = import.meta.url): string {
	let dir = path.dirname(fileURLToPath(fromUrl));
	for (;;) {
		if (
			existsSync(path.join(dir, "cloudflare.names.ts")) &&
			existsSync(path.join(dir, "cloudflare.ids.ts"))
		) {
			return dir;
		}
		const parent = path.dirname(dir);
		if (parent === dir) {
			throw new Error(
				"Could not find cloudflare.names.ts and cloudflare.ids.ts; this package reads those site root config files",
			);
		}
		dir = parent;
	}
}
