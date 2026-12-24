#!/usr/bin/env node
/**
 * content:push --url <url> [--dry-run] [--replace <item>]... [--json]
 * local:push             [--dry-run] [--replace <item>]... [--json]    this checkout's dev server
 *
 * Sends seed/content/ (not seed/demo/) to a site: creates what is missing and never changes what is there, because
 * Flavia owns it. `--replace <item>` overwrites one item, by the name this script prints.
 * Auth: EMDASH_TOKEN, or dev bypass for localhost. `--local` ignores the token, which belongs to a real site.
 * Exit: 0 ok · 2 usage · 6 at least one item failed, or API error. A failed item does not stop the others; run again.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { devPort } from "../lib/dev-port.mjs";
import { listenerCwds, ownershipVerdict } from "../lib/port-owner.mjs";
import { LoopError, parseArgs, run } from "../schema/lib/cli.mjs";
import { EXIT } from "../schema/lib/errors.mjs";
import { connect } from "../schema/lib/server.mjs";
import { createPusher } from "./lib/push-unit.mjs";
import { buildUnits } from "./lib/units.mjs";
import { loadContent } from "./load.mjs";

const USAGE = "npm run content:push -- --url <url> [--dry-run] [--replace <item>]... [--json]\n       npm run local:push -- [--dry-run] [--replace <item>]... [--json]";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SEED_DIR = path.join(ROOT, "seed");
const STATUSES = ["created", "replaced", "skipped", "failed"];

/** Connects to this checkout's dev server; another checkout can be serving the same port. */
async function connectLocal() {
	const port = devPort(ROOT);
	const owner = ownershipVerdict(listenerCwds(port), ROOT, { port, explicitUrl: false });
	if (owner.status === "foreign") throw new LoopError(EXIT.USAGE, "FOREIGN_SERVER", owner.message);
	try {
		return await connect({ url: `http://localhost:${port}`, token: null });
	} catch (e) {
		throw new LoopError(e.exit ?? EXIT.REMOTE, e.code ?? "NO_SERVER", `${e.message}\nIs \`npm run dev\` running in this checkout?`);
	}
}

export async function main(argv = process.argv.slice(2), { seedDir = SEED_DIR } = {}) {
	const opts = parseArgs(argv, { url: "string", local: "boolean", "dry-run": "boolean", replace: "string[]", json: "boolean" }, USAGE);
	if (Boolean(opts.url) === Boolean(opts.local)) throw new LoopError(EXIT.USAGE, "USAGE", `pass either --url or --local\nusage: ${USAGE}`);
	const dryRun = Boolean(opts["dry-run"]);
	const say = opts.json ? () => {} : console.log;

	const { taxonomies, defaultLocale } = JSON.parse(readFileSync(path.join(seedDir, "seed.json"), "utf8"));
	const units = buildUnits({ content: loadContent(seedDir, defaultLocale), taxonomies, defaultLocale, seedDir });
	const names = units.map((u) => u.name);
	const unknown = opts.replace.filter((r) => !names.includes(r));
	if (unknown.length) throw new LoopError(EXIT.USAGE, "USAGE", `--replace: no item named ${unknown.join(", ")}. Items:\n  ${names.join("\n  ")}`);

	const server = opts.local ? await connectLocal() : await connect({ url: opts.url });
	say(`content:push ${server.baseUrl} (auth ${server.auth}${dryRun ? ", dry run: nothing is written" : ""})`);
	const push = createPusher(server, { seedDir, dryRun });
	const items = [];
	let stopped;
	for (const unit of units) {
		const { status, note, unauthenticated } = await push(unit, { replace: opts.replace.includes(unit.name) });
		items.push({ name: unit.name, status, note });
		say(`  ${status.padEnd(8)}  ${unit.name}${note ? `  (${note})` : ""}`);
		if (unauthenticated) {
			stopped = "the site refused the token, so the remaining items were not tried";
			break;
		}
	}

	const summary = Object.fromEntries(STATUSES.map((s) => [s, items.filter((i) => i.status === s).length]));
	const exit = summary.failed ? EXIT.REMOTE : EXIT.OK;
	if (opts.json) {
		console.log(JSON.stringify({ ok: exit === EXIT.OK, exit, url: server.baseUrl, dryRun, summary, stopped, items }, null, 2));
		return exit;
	}
	say(`${dryRun ? "would be: " : ""}${STATUSES.map((s) => `${summary[s]} ${s}`).join(", ")}`);
	if (stopped) console.error(stopped);
	if (summary.failed) console.error(`failed:\n${items.filter((i) => i.status === "failed").map((i) => `  ${i.name}: ${i.note}`).join("\n")}`);
	return exit;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await run(() => main());
