import { bindings, defineConfig, exports, triggers } from "cf/config";

const compatibilityDate = "2026-11-25";

// Hosting account for both environments (ADR 0017). Not a secret. `cf` and
// `emdash migrate` read it from here, so neither needs CLOUDFLARE_ACCOUNT_ID.
const ACCOUNT_ID = "460164b39263cff9f7bad64cf3caeafd";

// Storage is created by hand, in `eu`, before an environment's first deploy
// (docs/deploy/new-environment.md). Location is fixed at creation, so a deploy
// must never create it.
const ENVIRONMENTS = {
	staging: {
		worker: "spaghettiabc-staging",
		d1: { name: "spaghettiabc-staging", id: "a293e92a-e835-4210-90da-10b1a1e0f8d9" },
		r2: "spaghettiabc-staging-media",
		kv: "873d0e1d00284e1db3df4c0d9114e3ad",
	},
	production: {
		worker: "spaghettiabc",
		d1: { name: "spaghettiabc", id: "" },
		r2: "spaghettiabc-media",
		kv: "",
	},
};

export default defineConfig(({ mode }) => {
	if (mode !== "staging" && mode !== "production") {
		throw new Error(
			`Cloudflare config requires --mode staging or production (got ${String(mode)})`,
		);
	}

	const { worker, d1, r2, kv } = ENVIRONMENTS[mode];
	if (!d1.id || !kv) {
		throw new Error(
			`${mode} storage is not provisioned yet: set its D1 and KV ids in cloudflare.config.ts (docs/deploy/new-environment.md)`,
		);
	}

	return {
		accountId: ACCOUNT_ID,
		worker: {
			name: worker,
			compatibilityDate,
			compatibilityFlags: ["nodejs_compat"],
			entrypoint: "./src/worker.ts",
			workersDev: true,
			previewUrls: true,
			triggers: [triggers.scheduled({ schedule: "* * * * *" })],
			env: {
				DB: bindings.d1({ id: d1.id, name: d1.name }),
				MEDIA: bindings.r2({ name: r2, jurisdiction: "eu" }),
				SESSION: bindings.kv({ id: kv }),
				IMAGES: bindings.images(),
				// EMAIL: EmDash's cloudflareEmail provider, for system mail and Modulo contatti.
				EMAIL: bindings.sendEmail(),
				// Declared so a deploy stops when the Worker has no key.
				EMDASH_ENCRYPTION_KEY: bindings.secret(),
				EMDASH_ROOMS: bindings.durableObject({
					worker,
					exportName: "EmDashRoom",
				}),
			},
			exports: {
				EmDashRoom: exports.durableObject({ storage: "sqlite" }),
			},
		},
	};
});
