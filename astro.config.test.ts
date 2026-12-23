import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const astroConfig = readFileSync(new URL("./astro.config.mjs", import.meta.url), "utf8");

describe("local astro dev runtime", () => {
	it("keeps Node adapter unless the build is production", () => {
		assert.match(astroConfig, /import\.meta\.env\.PROD/);
		assert.match(
			astroConfig,
			/adapter:\s*isProd \? cloudflare\(\) : node\(\{ mode: "standalone" \}\)/,
		);
		assert.doesNotMatch(astroConfig, /adapter:\s*cloudflare\(\)/);
	});

	it("leaves prefixDefaultLocale unset", () => {
		assert.doesNotMatch(astroConfig, /prefixDefaultLocale\s*:/);
	});

	it("runs English-only until Italian is restored", () => {
		assert.match(astroConfig, /locales:\s*\["en"\]/);
		assert.doesNotMatch(astroConfig, /locales:\s*\["en",\s*"it"\]/);
	});
});
