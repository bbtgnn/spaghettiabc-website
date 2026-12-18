import { bindings, defineConfig, exports, triggers } from "cf/config";

const compatibilityDate = "2026-11-25";

// Staging still pins the live old-account resources. Production IDs are absent
// until bootstrap; throw rather than omit IDs (omitting auto-provisions on deploy).
const STAGING = {
	worker: "spaghettiabc-staging",
	d1: "9e31e1ba-bccd-4222-8fc8-ab40e327eb61",
	d1Name: "spaghettiabc-staging",
	kv: "d30d896b9e2b4b22bfd270bd524d1ca2",
	r2: "spaghettiabc-staging-media",
} as const;

function siteWorker(options: {
	worker: string;
	d1: string;
	d1Name: string;
	kv: string;
	r2: string;
}) {
	return {
		worker: {
			name: options.worker,
			compatibilityDate,
			compatibilityFlags: ["nodejs_compat"],
			entrypoint: "./src/worker.ts",
			workersDev: true,
			previewUrls: true,
			triggers: [triggers.scheduled({ schedule: "* * * * *" })],
			env: {
				DB: bindings.d1({ id: options.d1, name: options.d1Name }),
				MEDIA: bindings.r2({ name: options.r2 }),
				SESSION: bindings.kv({ id: options.kv }),
				IMAGES: bindings.images(),
				// CONTACT_SENDING_IDENTITY + TURNSTILE_SECRET_KEY: Worker secrets (see DEPLOY.md).
				// TURNSTILE_SITE_KEY: public Worker var (see DEPLOY.md).
				// EMAIL: EmDash cloudflareEmail + Modulo contatti (same binding).
				EMAIL: bindings.sendEmail(),
				EMDASH_ROOMS: bindings.durableObject({
					worker: options.worker,
					exportName: "EmDashRoom",
				}),
			},
			exports: {
				EmDashRoom: exports.durableObject({ storage: "sqlite" }),
			},
		},
	};
}

export default defineConfig(({ mode }) => {
	if (mode === "staging") {
		return siteWorker(STAGING);
	}

	if (mode !== "production") {
		throw new Error(
			`Cloudflare config requires --mode staging or production (got ${String(mode)})`,
		);
	}

	throw new Error(
		"production Cloudflare config requires D1 id and KV id; IDs are not provisioned yet",
	);
});
