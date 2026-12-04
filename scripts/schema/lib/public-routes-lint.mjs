/**
 * Site public-route ↔ seed urlPattern lint. Only runs when the repo under
 * check owns `src/platform/public-routes.ts` — schema fixture temp repos are a miniature
 * seed for migration mechanics and must not be checked against the site map.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export async function lintPublicRoutesForRepo(root, collections) {
	const file = path.join(root, "src/platform/public-routes.ts");
	if (!existsSync(file)) return [];
	const { lintSeedPublicRoutes } = await import(pathToFileURL(file).href);
	return lintSeedPublicRoutes(collections);
}
