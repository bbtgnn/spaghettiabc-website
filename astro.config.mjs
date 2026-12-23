import cloudflare from "@astrojs/cloudflare";
import { cacheCloudflare } from "@astrojs/cloudflare/cache";
import node from "@astrojs/node";
import react from "@astrojs/react";
import { defineConfig } from "astro/config";
import { contactFormPlugin } from "@spaghettiabc/contact-form";
import { formHeadingsPlugin } from "@spaghettiabc/form-headings";
import { googleReviewsPlugin } from "@spaghettiabc/google-reviews";
import { layoutConsigliatoPlugin } from "@spaghettiabc/layout-consigliato";
import { d1, r2 } from "@emdash-cms/cloudflare";
import { cloudflareEmail } from "@emdash-cms/cloudflare/plugins";
import emdash, { local } from "emdash/astro";
import { sqlite } from "emdash/db";

// Local `astro dev`: Node + SQLite + filesystem (so `$media.file` works).
// `astro build` / deploy: Cloudflare + D1 + R2.
const isProd = import.meta.env.PROD;
// Local-only overrides (ignored by prod builds): `schema:rehearse` boots a throwaway server on temp paths.
const localDatabaseUrl = process.env.EMDASH_DATABASE_URL || "file:./data.db";
const localUploadsDir = process.env.EMDASH_UPLOADS_DIR || "./uploads";

// Worktree PORT lives in `.env.local` (never read `.env` — secrets). An existing process.env.PORT wins.
try {
	process.loadEnvFile(".env.local");
} catch {}

/** Verified Cloudflare Email Sending identity (public address), set at build time. */
const contactSendingIdentity = process.env.CONTACT_SENDING_IDENTITY?.trim() || "";


export default defineConfig({
	output: "server",
	adapter: isProd ? cloudflare() : node({ mode: "standalone" }),
	// Prod-only: pages already Astro.cache.set() content + chrome hints; TTL
	// lives in base.astro. Node local / astro dev never use Workers Cache.
	...(isProd ? { cache: { provider: cacheCloudflare() } } : {}),
	// Astro sync hardcodes Vite mode "production"; typecheck sets this so the
	// Cloudflare config evaluates staging (production IDs are absent until bootstrap).
	...(process.env.CLOUDFLARE_CONFIG_MODE
		? { vite: { mode: process.env.CLOUDFLARE_CONFIG_MODE } }
		: {}),
	i18n: {
		defaultLocale: "en",
		// Length 1 turns EmDash i18n off (ADR 0016). Restore "it" to go bilingual.
		locales: ["en"],
		// Do not set prefixDefaultLocale — it 404s EmDash /_emdash/admin.
		// Content fallback (requested → EN → IT) is getEmDashEntryWithFallback only.
	},
	server: {
		port: Number(process.env.PORT) || 4321,
		strictPort: true,
	},
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	integrations: [
		react(),
		emdash({
			database: isProd
				? d1({ binding: "DB", session: "auto", coalesce: true })
				: sqlite({ url: localDatabaseUrl }),
			storage: isProd
				? r2({ binding: "MEDIA" })
				: local({
						directory: localUploadsDir,
						baseUrl: "/_emdash/api/media/file",
					}),
			// Shared edge cache: client toolbar so editors still get the edit pill.
			toolbar: "client",
			plugins: [
				contactFormPlugin({ turnstileTestKeys: !isProd }),
				formHeadingsPlugin(),
				googleReviewsPlugin(),
				layoutConsigliatoPlugin(),
				// Workers only: local Node keeps EmDash’s console provider (ADR-0009).
				...(isProd && contactSendingIdentity
					? [
							cloudflareEmail({
								binding: "EMAIL",
								from: {
									email: contactSendingIdentity,
									name: "Spaghetti ABC",
								},
							}),
						]
					: []),
			],
			admin: {
				// Keep Menus + Redirects; hide unused built-in admin areas (#31).
				hiddenNavItems: [
					"calendar",
					"comments",
					"widgets",
					"sections",
					"bylines",
					"import",
				],
			},
		}),
	],
	devToolbar: { enabled: false },
});