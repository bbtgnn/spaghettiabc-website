/**
 * Seam 1: public scripts / CLI flags must always name a Cloudflare mode and
 * must not still invoke Wrangler after the adapter-15 move.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const deployYml = readFileSync(path.join(root, ".github/workflows/deploy.yml"), "utf8");
const schemaYml = readFileSync(path.join(root, ".github/workflows/schema.yml"), "utf8");
const scripts = packageJson.scripts ?? {};
const scriptBlob = Object.entries(scripts)
	.map(([name, cmd]) => `${name}=${cmd}`)
	.join("\n");
const publicBlob = [scriptBlob, deployYml, schemaYml].join("\n");

function script(name) {
	const value = scripts[name];
	assert.equal(typeof value, "string", `missing script ${name}`);
	return value;
}

describe("toolchain public scripts and CI flags", () => {
	it("exposes staged and production build/deploy entrypoints", () => {
		assert.match(script("build:staging"), /astro build --mode staging/);
		assert.match(script("build:production"), /astro build --mode production/);
		assert.match(script("deploy:staging"), /cf deploy --prebuilt --mode staging/);
		assert.match(script("deploy:production"), /cf deploy --prebuilt --mode production/);
		assert.equal(scripts.deploy, undefined, "unscoped deploy must not remain a Wrangler path");
	});

	it("deploy scripts run cf:ensure --check before build/deploy (seam 4)", () => {
		const staging = script("deploy:staging");
		const production = script("deploy:production");
		assert.match(staging, /npm run cf:ensure -- staging --check/);
		assert.match(production, /npm run cf:ensure -- production --check/);
		const stagingEnsureAt = staging.indexOf("npm run cf:ensure -- staging --check");
		const stagingBuildAt = staging.indexOf("npm run build:staging");
		const stagingDeployAt = staging.indexOf("cf deploy");
		assert.ok(stagingEnsureAt >= 0 && stagingBuildAt > stagingEnsureAt);
		assert.ok(stagingDeployAt > stagingBuildAt);
		const productionEnsureAt = production.indexOf("npm run cf:ensure -- production --check");
		const productionBuildAt = production.indexOf("npm run build:production");
		const productionDeployAt = production.indexOf("cf deploy");
		assert.ok(productionEnsureAt >= 0 && productionBuildAt > productionEnsureAt);
		assert.ok(productionDeployAt > productionBuildAt);
	});

	it("Deploy workflow runs staging ensure --check after npm ci and before migrate (seam 4)", () => {
		assert.match(deployYml, /npm run cf:ensure -- staging --check/);
		const ciAt = deployYml.indexOf("npm ci");
		const ensureAt = deployYml.indexOf("npm run cf:ensure -- staging --check");
		const migrateStatusAt = deployYml.search(/npm run migrate:status/);
		assert.ok(ciAt >= 0 && ensureAt > ciAt, "ensure --check must follow npm ci");
		assert.ok(
			migrateStatusAt > ensureAt,
			"ensure --check must run before migrate status",
		);
		const ensureStep = deployYml.slice(ensureAt - 200, ensureAt + 80);
		assert.match(
			ensureStep,
			/CLOUDFLARE_API_TOKEN:\s*\$\{\{\s*secrets\.CLOUDFLARE_API_TOKEN\s*\}\}/,
		);
		assert.match(
			ensureStep,
			/CLOUDFLARE_ACCOUNT_ID:\s*\$\{\{\s*vars\.CLOUDFLARE_ACCOUNT_ID\s*\}\}/,
		);
		const ensureLines = deployYml.split("\n").filter((line) => /\bcf:ensure\b/.test(line));
		assert.ok(ensureLines.length >= 1);
		for (const line of ensureLines) {
			assert.match(line, /--check/, `ensure without --check: ${line}`);
		}
	});

	it("points migrate commands at cloudflare.config.ts with an explicit mode", () => {
		for (const name of ["migrate", "migrate:status", "migrate:check"]) {
			const cmd = script(name);
			assert.match(cmd, /--cloudflare-config\s+cloudflare\.config\.ts/);
			assert.match(cmd, /--cloudflare-mode\s+(staging|production)/);
			assert.doesNotMatch(cmd, /wrangler/);
		}
	});

	it("typechecks with staging mode so Astro sync does not evaluate production IDs", () => {
		const cmd = script("typecheck");
		assert.match(cmd, /CLOUDFLARE_CONFIG_MODE=staging/);
		assert.match(cmd, /astro check/);
		assert.doesNotMatch(cmd, /--noSync/);
	});

	it("never invokes wrangler from package scripts or workflows", () => {
		assert.doesNotMatch(publicBlob, /\bwrangler\b/);
	});

	it("passes --mode staging|production on every cf invocation", () => {
		const cfLines = publicBlob.split("\n").flatMap((line, i) => {
			const trimmed = line.trim();
			if (trimmed.startsWith("#")) return [];
			// Real CLI calls only (ignore prose like "cf output").
			if (!/\b(?:npx\s+)?cf\s+(?:deploy|build|d1|workers|auth)\b/.test(trimmed)) {
				return [];
			}
			return [{ line, n: i + 1 }];
		});
		assert.ok(cfLines.length > 0, "expected at least one cf invocation");
		for (const { line, n } of cfLines) {
			assert.match(
				line,
				/--mode\s+(staging|production)/,
				`cf call without --mode at line ${n}: ${line}`,
			);
		}
	});

	it("Deploy workflow builds and deploys staging with --prebuilt", () => {
		assert.match(deployYml, /npm run build:staging|astro build --mode staging/);
		assert.match(deployYml, /cf deploy --prebuilt --mode staging/);
		assert.doesNotMatch(deployYml, /\bwrangler\b/);
	});

	it("Deploy migrate steps call npm migrate scripts and pass --d1", () => {
		assert.match(deployYml, /npm run migrate:status -- --json/);
		assert.match(deployYml, /npm run migrate --/);
		assert.match(deployYml, /npm run migrate:check --/);
		assert.doesNotMatch(deployYml, /--cloudflare-config/);
		assert.doesNotMatch(deployYml, /--cloudflare-mode/);
		const migrateBlocks =
			deployYml.match(/npm run migrate(?::status|:check)?[\s\S]*?(?=\n\n|\n\s+- name:|$)/g) ?? [];
		assert.ok(migrateBlocks.length >= 3, "expected status/apply/check migrate steps");
		for (const block of migrateBlocks) {
			assert.match(block, /--account-id\s+"\$\{\{\s*vars\.CLOUDFLARE_ACCOUNT_ID\s*\}\}"/);
			assert.match(block, /--d1\s+"\$\{\{\s*vars\.D1_DATABASE_ID\s*\}\}"/);
		}
	});

	it("Time Travel uses cf get-bookmark with the D1 UUID and --mode staging", () => {
		assert.match(
			deployYml,
			/cf d1 time-travel get-bookmark\s+"\$\{\{\s*vars\.D1_DATABASE_ID\s*\}\}"\s+--mode staging/,
		);
		assert.match(
			deployYml,
			/cf d1 time-travel restore[\s\S]*?vars\.D1_DATABASE_ID[\s\S]*?--bookmark=\$bookmark[\s\S]*?--mode staging/,
		);
		assert.doesNotMatch(deployYml, /time-travel (info|restore) DB\b/);
	});
});
