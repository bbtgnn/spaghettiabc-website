#!/usr/bin/env node
/**
 * predev [--no-seed]
 *
 * Locale-page sync and illustration WebPs before `astro dev`. Seeds only when there is no local database (or its first
 * seeding was cut short); otherwise local data is kept and a schema that differs from the seed is reported.
 * Invoked via the npm `predev` lifecycle, and with --no-seed by `npm run dev:empty`.
 * Cross-platform (macOS, Linux, Windows) — uses Node + `shell: true` for npm.cmd.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { localSchemaStatus } from "./lib/local-schema.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function runNpmScript(script) {
	// Single-string + shell so Windows resolves npm.cmd without DEP0190.
	const result = spawnSync(`npm run ${script}`, {
		cwd: root,
		stdio: "inherit",
		shell: true,
		env: process.env,
	});
	if (result.error) {
		console.error(result.error.message);
		process.exit(1);
	}
	if (result.status !== 0) {
		process.exit(result.status ?? 1);
	}
}

function reportSchema() {
	const { status } = localSchemaStatus(root);
	if (status === "committed") {
		console.warn(`
predev: your local database has a different schema from seed/seed.json, so pages may break. Either:
  npm run dev:seed                                      # start again from the seed; local content is lost
  npm run schema:apply -- --url http://localhost:<port> # with dev running; keeps local content, needs a generated migration
`);
	} else if (status === "edited") {
		console.warn(`
predev: your local database has schema edits that are not in seed/seed.json.
To save them, run \`npm run schema:pull\` and then \`npm run schema:generate\` with dev running.
`);
	} else if (status === "unreadable") {
		console.warn("predev: could not read the schema in data.db. If the site does not start, run `npm run dev:seed`.");
	}
}

runNpmScript("locales:sync");
runNpmScript("assets:webp");

if (!process.argv.includes("--no-seed")) {
	// local:seed deletes the composed file when it finishes, so one left behind means a half-seeded database.
	const cutShort = existsSync(path.join(root, "seed/.composed.json"));
	if (cutShort || !existsSync(path.join(root, "data.db"))) runNpmScript("local:seed");
	else reportSchema();
}
