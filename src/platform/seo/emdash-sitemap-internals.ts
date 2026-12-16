/**
 * EmDash does not export sitemap data handlers on a stable public subpath.
 * These source imports stay inside the shipped `emdash` package so Vite can
 * resolve them (and their `#` imports) without depending on hashed dist chunks.
 */
export { handleSitemapData } from "../../../node_modules/emdash/src/api/handlers/seo.ts";
export { getPublicSiteUrl } from "../../../node_modules/emdash/src/api/public-url.ts";
export { getSiteSettingsWithDb } from "../../../node_modules/emdash/src/settings/index.ts";
export { resolveLocalizedContentRoutePath } from "../../../node_modules/emdash/src/i18n/resolve.ts";
export { buildSeoImageUrl } from "../../../node_modules/emdash/src/seo/media-url.ts";
export { parseCollectionSitemapName } from "../../../node_modules/emdash/src/seo/sitemap-name.ts";
