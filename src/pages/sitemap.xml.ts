/**
 * Site-owned sitemap index so EmDash skips its injected `/sitemap.xml`.
 * Index locs are collection sitemaps only (no per-locale URLs) — wrap is enough.
 */
export { prerender, GET } from "emdash/internal/routes/sitemap.xml";
