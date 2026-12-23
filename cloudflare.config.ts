import { bindings, defineConfig, exports, triggers } from "cf/config";
import {
	BINDINGS,
	JURISDICTION,
	requireStorageIds,
	resourceNames,
	type CfEnv,
} from "@spaghettiabc/cloudflare";

const compatibilityDate = "2026-11-25";

function siteWorker(env: CfEnv) {
	const names = resourceNames(env);
	const ids = requireStorageIds(env);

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
				[BINDINGS.MEDIA]: bindings.r2({
					name: ids.r2,
					jurisdiction: JURISDICTION,
				}),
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
		return siteWorker("staging");
	}

	if (mode !== "production") {
		throw new Error(
			`Cloudflare config requires --mode staging or production (got ${String(mode)})`,
		);
	}

	// requireStorageIds throws while production D1/KV are unset (OD-1 A).
	return siteWorker("production");
});
