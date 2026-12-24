#!/usr/bin/env node
/**
 * Wipe local Node/SQLite state (`data.db` + WAL) and `uploads/`.
 * Also clears local `cf` / Vite plugin state under `.cloudflare/state`, and
 * leftover Wrangler Miniflare D1/R2 under `.wrangler` if present.
 * Refuses when the local collections/fields were edited in the admin and never saved to the seed (FORCE_WIPE=1 skips).
 *
 * Local only — never touches remote D1/R2. Works on macOS, Linux, and Windows.
 */
import { existsSync, readFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { devPort } from "./lib/dev-port.mjs";
import { localSchemaStatus } from "./lib/local-schema.mjs";
import { classifyListener, listenerCwds } from "./lib/port-owner.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Same port as `astro dev` so we refuse while this checkout's server is up.
const DEV_PORT = devPort(root);

const TARGETS = [
	"data.db",
	"data.db-shm",
	"data.db-wal",
	"uploads",
	"seed/.composed.json",
	".cloudflare/state",
	".wrangler/state/v3/d1",
	".wrangler/state/v3/r2",
];

/** Astro listens on `localhost`, which can be only IPv6, so both loopback addresses have to be free. */
async function isPortInUse(port) {
	const busy = (host) =>
		new Promise((resolve) => {
			const server = net.createServer();
			server.once("error", (err) => resolve(err?.code === "EADDRINUSE"));
			server.listen(port, host, () => server.close(() => resolve(false)));
		});
	return (await busy("127.0.0.1")) || (await busy("::1"));
}

/** Astro's lock names this checkout's server whatever port it was started on. -> { pid, url } or null */
function runningServer() {
	try {
		const { pid, url } = JSON.parse(readFileSync(path.join(root, ".astro/dev.json"), "utf8"));
		process.kill(pid, 0); // throws when the process is gone and the lock is stale
		return { pid, url };
	} catch {
		return null;
	}
}

const server = runningServer();
if (server) {
	console.error(`This checkout's dev server is running at ${server.url} (pid ${server.pid}). Stop it first, then re-run.`);
	process.exit(1);
}

if (await isPortInUse(DEV_PORT)) {
	const listener = listenerCwds(DEV_PORT);
	const { cwds, unknown } = listener;
	const ours = classifyListener(listener, root) !== "foreign";
	if (ours) {
		console.error(
			`Port ${DEV_PORT} is in use${unknown ? " (cannot tell which checkout owns it)" : " by this checkout's dev server"}. Stop \`npm run dev\` first, then re-run.`,
		);
		process.exit(1);
	}
	console.log(`Port ${DEV_PORT} is held by another checkout (${cwds.join(", ")}); continuing.`);
}

if (process.env.FORCE_WIPE === "1") {
	console.warn("FORCE_WIPE=1: skipping the unsaved-schema check.");
} else {
	const { status, dbHash, seedHash } = localSchemaStatus(root);
	if (status === "edited") {
		console.error(`
REFUSING to wipe data.db: its collections/fields differ from seed/seed.json
and match no committed migration state (db ${dbHash.slice(0, 12)}, seed ${seedHash.slice(0, 12)}).
Local schema edits would be lost. Either:
  1. keep them:    npm run dev              # starts on the existing data.db
                   npm run schema:pull      # (second terminal) writes the live schema into seed/seed.json
                   npm run schema:generate  # writes the migration; then stop dev
  2. discard them: FORCE_WIPE=1 npm run local:wipe
`);
		process.exit(1);
	}
}

let removed = 0;
for (const relative of TARGETS) {
	const target = path.join(root, relative);
	if (!existsSync(target)) continue;
	await rm(target, { recursive: true, force: true });
	console.log(`Removed ${relative}`);
	removed += 1;
}

if (removed === 0) {
	console.log("Nothing to wipe (already clean).");
} else {
	console.log(
		"Local SQLite + uploads (and local Cloudflare / leftover Wrangler state, if present) wiped.",
	);
}
