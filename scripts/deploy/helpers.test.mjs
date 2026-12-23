import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
	accountLabel,
	accountsFromWhoami,
	findResource,
	normalizeOrigin,
	pinStagingIds,
	readEnvValue,
	setEnvValue,
	stagingResources,
	targetFingerprint,
} from "./helpers.mjs";

const D1 = "11111111-2222-3333-4444-555555555555";
const KV = "0123456789abcdef0123456789abcdef";
const source = readFileSync(new URL("../../cloudflare.config.ts", import.meta.url), "utf8");

describe(".env values", () => {
	it("fills a commented placeholder and keeps the rest of the file", () => {
		const out = setEnvValue("# note\n# A=\nB=2\n", "A", "1");
		assert.equal(out, "# note\nA=1\nB=2\n");
	});
	it("replaces the live entry, not a comment above it, and drops duplicates", () => {
		assert.equal(setEnvValue("# A=example\nA=old\nB=2\nA=older\n", "A", "new"), "# A=example\nA=new\nB=2\n");
	});
	it("appends to a file without the key, and to an empty one", () => {
		assert.equal(setEnvValue("B=2\n", "A", "1"), "B=2\nA=1\n");
		assert.equal(setEnvValue("", "A", "1"), "A=1\n");
	});
	it("does not touch keys that only share a prefix", () => {
		assert.equal(setEnvValue("AB=2\n", "A", "1"), "AB=2\nA=1\n");
	});
	it("refuses values .env cannot hold unescaped", () => {
		for (const bad of ["", "a b", "a#b", 'a"b', "a\nB=2"]) assert.throws(() => setEnvValue("", "A", bad));
	});
	it("reads quoted values, and empty for missing keys", () => {
		assert.equal(readEnvValue('A="x y"\n', "A"), "x y");
		assert.equal(readEnvValue("# A=1\n", "A"), "");
	});
});

describe("staging config", () => {
	it("reads the jurisdiction from the evaluated binding", () => {
		const env = { DB: { id: D1, name: "db" }, SESSION: { id: KV }, MEDIA: { name: "b", jurisdiction: "eu" } };
		const resources = stagingResources({ worker: { name: "w", env } });
		assert.equal(resources.jurisdiction, "eu");
		assert.equal(resources.kvTitle, "w-session");
	});
	it("pins both ids in the real config and changes nothing else", () => {
		const out = pinStagingIds(source, { d1: D1, kv: KV });
		const changed = out.split("\n").filter((line, i) => line !== source.split("\n")[i]);
		assert.deepEqual(changed.map((line) => line.trim()), [`d1: "${D1}",`, `kv: "${KV}",`]);
	});
	it("refuses malformed ids", () => {
		assert.throws(() => pinStagingIds(source, { d1: "nope", kv: KV }), /UUID/);
		assert.throws(() => pinStagingIds(source, { d1: D1, kv: "nope" }), /32 hex/);
	});
});

describe("accounts", () => {
	const accounts = [{ id: "a", name: "Personal" }, { id: "b", name: "Client" }];
	it("names the saved account and rejects one the credentials cannot reach", () => {
		assert.equal(accountLabel(accounts, "b"), "Client b");
		assert.throws(() => accountLabel(accounts, "c"), /cannot access account c/);
	});
	it("still shows the id when the token cannot list accounts", () => {
		assert.match(accountLabel([], "a"), /^a /);
	});
	it("fails when logged out or when the token is dead", () => {
		assert.throws(() => accountsFromWhoami({ authenticated: false }), /not authenticated/);
		assert.throws(() => accountsFromWhoami({ authenticated: true, tokenValid: false }), /not authenticated/);
	});
});

describe("findResource", () => {
	it("matches the exact name only", () => {
		const cf = () => [{ name: "site-old", uuid: "1" }, { name: "site", uuid: "2" }];
		assert.equal(findResource(cf, "d1", "site"), "2");
		assert.equal(findResource(cf, "d1", "sit"), "");
	});
	it("finds a KV namespace past the first page", () => {
		const pages = [[{ title: "x", id: "1" }], [{ title: "want", id: "2" }], []];
		const cf = (args) => pages[Number(args.at(-1)) - 1];
		assert.equal(findResource(cf, "kv", "want"), "2");
		assert.equal(findResource(cf, "kv", "absent"), "");
	});
	it("scopes R2 to the jurisdiction", () => {
		const cf = (args) => ({ buckets: args.includes("eu") ? [{ name: "b" }] : [] });
		assert.equal(findResource(cf, "r2", "b", "eu"), "b");
		assert.equal(findResource(cf, "r2", "b"), "");
	});
	it("throws on unrecognised output instead of reporting the resource missing", () => {
		for (const kind of ["d1", "kv", "r2"]) assert.throws(() => findResource(() => ({ oops: 1 }), kind, "x"));
	});
});

describe("GitHub values", () => {
	it("accepts only a full target fingerprint", () => {
		const fingerprint = "a".repeat(64);
		assert.equal(targetFingerprint({ target: { fingerprint } }), fingerprint);
		assert.throws(() => targetFingerprint({ target: { fingerprint: "abc" } }));
		assert.throws(() => targetFingerprint({}));
	});
	it("strips a trailing slash and rejects anything but an https origin", () => {
		assert.equal(normalizeOrigin("https://x.workers.dev/"), "https://x.workers.dev");
		for (const bad of ["", "http://x.dev", "https://x.dev/path", "https://s.<account>.workers.dev"]) {
			assert.throws(() => normalizeOrigin(bad), /https origin/);
		}
	});
});
