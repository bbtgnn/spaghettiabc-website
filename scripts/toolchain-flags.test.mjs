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
		assert.match(script("deploy:staging"), /cf deploy --prebuilt --no-provision --mode staging/);
		assert.match(script("deploy:production"), /cf deploy --prebuilt --no-provision --mode production/);
		assert.equal(scripts.deploy, undefined, "unscoped deploy must not remain a Wrangler path");
	});

	it("points migrate commands at cloudflare.config.ts with an explicit mode", () => {
		assert.equal(scripts.migrate, undefined, "emdash migrate defaults to production without a mode");
		for (const mode of ["staging", "production"]) {
			const cmd = script(`migrate:${mode}`);
			assert.match(cmd, /--cloudflare-config\s+cloudflare\.config\.ts/);
			assert.match(cmd, new RegExp(`--cloudflare-mode\\s+${mode}$`));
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

	it("does not keep wrangler as a direct dependency", () => {
		assert.equal(packageJson.dependencies?.wrangler, undefined);
		assert.equal(packageJson.devDependencies?.wrangler, undefined);
		assert.equal(packageJson.optionalDependencies?.wrangler, undefined);
	});

	it("passes an explicit --mode on every cf invocation", () => {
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
				/--mode\s+(staging|production|"?\$DEPLOY_ENV)/,
				`cf call without --mode at line ${n}: ${line}`,
			);
		}
	});

	it("never lets a deploy create storage", () => {
		const deploys = publicBlob.split("\n").filter((line) => /\bcf deploy\b/.test(line));
		assert.ok(deploys.length >= 3, "expected both package scripts and the workflow");
		for (const line of deploys) assert.match(line, /--no-provision/);
	});

	it("Deploy workflow uses one environment for every step", () => {
		assert.match(deployYml, /environment: \$\{\{ inputs\.environment \|\| 'staging' \}\}/);
		assert.match(deployYml, /npm run "build:\$DEPLOY_ENV"/);
		assert.match(deployYml, /cf deploy --prebuilt --no-provision --mode "\$DEPLOY_ENV"/);
		assert.equal(deployYml.match(/"migrate:\$DEPLOY_ENV"/g)?.length, 3, "status, apply, check");
		assert.doesNotMatch(deployYml, /--mode staging|:staging\b/);
	});

	it("Deploy workflow never falls back from production's URL to staging's", () => {
		assert.match(
			deployYml,
			/SITE_URL: \$\{\{ vars\[inputs\.environment == 'production' && 'PRODUCTION_URL' \|\| 'STAGING_URL'\] \}\}/,
		);
	});

	it("PR check never asks for a deploy credential", () => {
		assert.match(schemaYml, /secrets\.STAGING_SCHEMA_READ_TOKEN\b/);
		assert.doesNotMatch(schemaYml, /secrets\.(EMDASH_TOKEN|CLOUDFLARE_API_TOKEN)\b/);
	});

	it("takes the account and database from cloudflare.config.ts, not GitHub variables", () => {
		assert.doesNotMatch(deployYml, /vars\.(CLOUDFLARE_ACCOUNT_ID|D1_DATABASE_ID)/);
	});
});
