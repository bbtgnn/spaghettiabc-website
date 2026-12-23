#!/usr/bin/env node
/**
 * Parsing and lookups behind the deploy companion scripts. The .sh files own prompts and
 * confirmations; everything that reads .env, cloudflare.config.ts, or `cf` JSON is here so it
 * can be tested. Secrets come in on stdin, never argv, where other local processes can read them.
 */
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseEnv } from "node:util";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const envPath = path.join(root, ".env");
const configPath = path.join(root, "cloudflare.config.ts");

export function readEnvValue(text, key) {
	return parseEnv(text)[key] ?? "";
}

/** Replaces the key in place, else its commented placeholder, else appends. Leaves one entry. */
export function setEnvValue(text, key, value) {
	if (!value) throw new Error(`${key} is empty`);
	// .env has no portable escaping for these, and no value stored here needs them.
	if (/[\s#"'`\\]/.test(value)) throw new Error(`${key} contains whitespace, quotes, # or \\`);
	const lines = text.replace(/\n+$/, "").split("\n");
	const active = new RegExp(`^\\s*(?:export\\s+)?${key}\\s*=`);
	const placeholder = new RegExp(`^\\s*#\\s*${key}\\s*=`);
	let at = lines.findIndex((line) => active.test(line));
	if (at < 0) at = lines.findIndex((line) => placeholder.test(line));
	if (at < 0) at = lines.push("") - 1;
	lines[at] = `${key}=${value}`;
	return `${lines.filter((line, i) => i === at || !active.test(line)).join("\n").replace(/^\n+/, "")}\n`;
}

/** Reads the evaluated config, so a pin or jurisdiction is found however the source spells it. */
export function stagingResources(config) {
	const { name, env } = config.worker;
	return {
		worker: name,
		d1: env.DB.id,
		d1Name: env.DB.name,
		kv: env.SESSION.id,
		kvTitle: `${name}-session`,
		r2: env.MEDIA.name,
		jurisdiction: env.MEDIA.jurisdiction ?? "",
	};
}

export function pinStagingIds(source, { d1, kv }) {
	if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(d1 ?? "")) {
		throw new Error(`D1 id is not a UUID: ${d1}`);
	}
	if (!/^[0-9a-f]{32}$/i.test(kv ?? "")) throw new Error(`KV id is not 32 hex characters: ${kv}`);
	let out = source;
	for (const [field, id] of Object.entries({ d1, kv })) {
		const pin = new RegExp(`(const STAGING = \\{[^}]*?\\b${field}: ")[^"]*(")`);
		if (!pin.test(out)) throw new Error(`no STAGING.${field} pin in cloudflare.config.ts`);
		out = out.replace(pin, (_, before, after) => before + id + after);
	}
	return out;
}

export function accountsFromWhoami(whoami) {
	if (!whoami?.authenticated || whoami.tokenValid === false) {
		throw new Error("not authenticated with Cloudflare; run scripts/deploy/01-login.sh");
	}
	return whoami.accounts ?? [];
}

/** Fails when these credentials can list accounts and the saved one is not among them. */
export function accountLabel(accounts, id) {
	if (accounts.length === 0) return `${id} (these credentials cannot list account names)`;
	const account = accounts.find((candidate) => candidate.id === id);
	if (!account) {
		const seen = accounts.map((a) => `${a.name} ${a.id}`).join(", ");
		throw new Error(`these credentials cannot access account ${id}; they can access: ${seen}`);
	}
	return `${account.name} ${id}`;
}

/**
 * Id (D1, KV) or name (R2) of an exact name match, or "" when the account has none.
 * Throws on output it does not recognise: "unreadable" must never read as "missing",
 * because the caller creates what is missing.
 */
export function findResource(cf, kind, name, jurisdiction = "") {
	const rows = (payload) => {
		const list = Array.isArray(payload) ? payload : payload?.buckets;
		if (!Array.isArray(list)) throw new Error(`unexpected cf ${kind} list output`);
		return list;
	};
	if (kind === "d1") {
		const row = rows(cf(["d1", "list", "--name", name])).find((r) => r.name === name);
		return row?.uuid ?? "";
	}
	if (kind === "r2") {
		const scope = jurisdiction ? ["--cf-r2-jurisdiction", jurisdiction] : [];
		const list = rows(cf(["r2", "buckets", "list", "--name-contains", name, ...scope]));
		return list.find((r) => r.name === name)?.name ?? "";
	}
	if (kind === "kv") {
		// No name filter in this API, so walk the pages until one is empty.
		for (let page = 1; page <= 100; page++) {
			const list = rows(cf(["kv", "namespaces", "list", "--per-page", "100", "--page", String(page)]));
			const row = list.find((r) => r.title === name);
			if (row) return row.id;
			if (list.length === 0) return "";
		}
		throw new Error("gave up listing KV namespaces after 100 pages");
	}
	throw new Error(`unknown resource kind: ${kind}`);
}

export function targetFingerprint(report) {
	const value = report?.target?.fingerprint;
	if (!isTargetFingerprint(value)) throw new Error("no target.fingerprint in migrate --status output");
	return value;
}

export function isTargetFingerprint(value) {
	return typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
}

/** Origin only: CI appends paths to it, and the .env.example placeholder must not get through. */
export function normalizeOrigin(value) {
	const url = URL.canParse(value) ? new URL(value) : undefined;
	if (url?.protocol !== "https:" || url.pathname !== "/" || url.search || url.hash || /[<>]|%3c/i.test(value)) {
		throw new Error(`STAGING_URL must be an https origin such as https://name.workers.dev (got ${value || "nothing"})`);
	}
	return url.origin;
}

function runCf(args) {
	const out = execFileSync(path.join(root, "node_modules/.bin/cf"), ["--mode", "staging", ...args], {
		cwd: root,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "inherit"],
	});
	return JSON.parse(out);
}

const readEnvFile = () => (existsSync(envPath) ? readFileSync(envPath, "utf8") : "");
const readStdin = () => readFileSync(0, "utf8").replace(/\r?\n$/, "");
const whoamiAccounts = () => accountsFromWhoami(runCf(["auth", "whoami", "--json"]));

async function loadStaging() {
	const { default: config } = await import(pathToFileURL(configPath).href);
	return stagingResources(await config({ mode: "staging", isPreview: false }));
}

const commands = {
	"env-get": (key) => readEnvValue(readEnvFile(), key),
	"env-set": (key) => {
		const text = setEnvValue(readEnvFile(), key, readStdin());
		writeFileSync(envPath, text, { mode: 0o600 });
		chmodSync(envPath, 0o600);
	},
	config: async (field) => {
		const resources = await loadStaging();
		if (!(field in resources)) throw new Error(`unknown staging field: ${field}`);
		return resources[field];
	},
	pin: (d1, kv) => {
		writeFileSync(configPath, pinStagingIds(readFileSync(configPath, "utf8"), { d1, kv }));
	},
	accounts: () => whoamiAccounts().map((a) => `${a.id}\t${a.name}`).join("\n"),
	"account-label": (id) => accountLabel(whoamiAccounts(), id),
	find: (kind, name, jurisdiction) => findResource(runCf, kind, name, jurisdiction),
	"key-fingerprint": async () => {
		// EmDash's CLI takes the key as an argument only and does not export the function. Running it
		// in this process keeps the key out of the OS process list. It prints, and exits 1 if invalid.
		process.argv = [process.argv[0], "emdash", "secrets", "fingerprint", readStdin()];
		await import("emdash/cli");
	},
	"target-fingerprint": () => targetFingerprint(JSON.parse(readStdin())),
	"check-target-fingerprint": (value) => {
		if (!isTargetFingerprint(value)) throw new Error("fingerprint must be the 64-character hash from 09-fingerprint.sh");
	},
	origin: (value) => normalizeOrigin(value),
};

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const [name, ...args] = process.argv.slice(2);
	try {
		if (!Object.hasOwn(commands, name ?? "")) throw new Error(`unknown helper command: ${name}`);
		const result = await commands[name](...args);
		if (result) console.log(result);
	} catch (error) {
		console.error(`error: ${error.message}`);
		process.exit(1);
	}
}
