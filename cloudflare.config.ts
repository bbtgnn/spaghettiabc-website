import { bindings, defineConfig, exports, triggers } from "cf/config";
import {
	BINDINGS,
	JURISDICTION,
	requireStorageIds,
	resourceNames,
	type CfEnv,
	type Jurisdiction,
} from "@spaghettiabc/cloudflare";

const compatibilityDate = "2026-11-25";

function siteWorker(options: {
	env: CfEnv;
	/**
	 * EU R2 binding only for spaghettiabc end-state buckets.
	 * Omit while staging still pins the old-account (non-EU) bucket.
	 */
	r2Jurisdiction?: Jurisdiction;
}) {
	const names = resourceNames(options.env);
	const ids = requireStorageIds(options.env);
	const media = options.r2Jurisdiction
		? bindings.r2({ name: ids.r2, jurisdiction: options.r2Jurisdiction })
		: bindings.r2({ name: ids.r2 });

	return {
		worker: {
			name: names.worker,
			compatibilityDate,
			compatibilityFlags: ["nodejs_compat"],
			entrypoint: "./src/worker.ts",
			workersDev: true,
			previewUrls: true,
			triggers: [triggers.scheduled({ schedule: "* * * * *" })],
			env: {
				[BINDINGS.DB]: bindings.d1({ id: ids.d1, name: names.d1 }),
				[BINDINGS.MEDIA]: media,
				[BINDINGS.SESSION]: bindings.kv({ id: ids.kv }),
				[BINDINGS.IMAGES]: bindings.images(),
				[BINDINGS.EMDASH_ROOMS]: bindings.durableObject({
					worker: names.worker,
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
		return siteWorker({ env: "staging" });
	}

	if (mode !== "production") {
		throw new Error(
			`Cloudflare config requires --mode staging or production (got ${String(mode)})`,
		);
	}

	// requireStorageIds throws while production D1/KV are unset (OD-1 A).
	// Once provisioned, bind with #119 names and EU R2 jurisdiction.
	return siteWorker({ env: "production", r2Jurisdiction: JURISDICTION });
});
