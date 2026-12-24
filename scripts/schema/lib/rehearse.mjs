/**
 * Dress rehearsal of the schema deploy on a throwaway local server.
 *
 * Online: boots `astro dev`, runs apply + verify, checks model/live/seed parity, and asserts the
 * working tree is unchanged (unless `--update-types`). Import from this file, not the offline barrel.
 *
 *   rehearse(root, opts?) -> Promise<exitCode>
 *   assertModelLiveParity({ chainFinal, liveHash, liveCanonical, seedHash }) -> { ok } | { ok:false, message, diff }
 */
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { composeSeed } from "../../seed/load.mjs";
import { EXIT, LoopError } from "./errors.mjs";
import { diffPaths, loadSchemaStateOrFail } from "./index.mjs";
import { connect as defaultConnect } from "./server.mjs";

const scriptsDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const git = (root, args) => {
	const r = spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
	return { ok: r.status === 0, out: r.stdout ?? "" };
};

/** Copy `seed/` (media included) as it was at `ref` into `dest`. -> false when `ref` has no seed */
function extractSeedDir(root, ref, dest) {
	if (!git(root, ["cat-file", "-e", `${ref}:seed/seed.json`]).ok) return false;
	const archive = path.join(dest, "seed.tar");
	const ok = git(root, ["archive", "--format=tar", "-o", archive, ref, "seed"]).ok && spawnSync("tar", ["-xf", archive, "-C", dest]).status === 0;
	if (!ok) throw new LoopError(EXIT.REMOTE, "REHEARSE_FAILED", `cannot extract seed/ at ${ref}`);
	return true;
}

function freePort() {
	return new Promise((resolve, reject) => {
		const srv = net.createServer();
		srv.once("error", reject);
		srv.listen(0, "127.0.0.1", () => {
			const { port } = srv.address();
			srv.close(() => resolve(port));
		});
	});
}

function runChild(cmd, args, opts) {
	return new Promise((resolve) => {
		const child = spawn(cmd, args, { ...opts, stdio: ["ignore", "pipe", "pipe"] });
		let stdout = "";
		let stderr = "";
		child.stdout.on("data", (d) => (stdout += d));
		child.stderr.on("data", (d) => (stderr += d));
		child.on("close", (code) => resolve({ code, stdout, stderr }));
		child.on("error", (e) => resolve({ code: 127, stdout, stderr: String(e) }));
	});
}

/**
 * Pure parity check: live hash must equal the pure-model chain final and the seed hash
 * (full canonical: collections + blockTypes once both are in the loop).
 * @returns {{ ok: true } | { ok: false, message: string, diff: Array<{ path: string, a: unknown, b: unknown }> }}
 */
export function assertModelLiveParity({ chainFinal, liveHash, liveCanonical, seedHash }) {
	if (liveHash === chainFinal.hash && liveHash === seedHash) return { ok: true };
	return {
		ok: false,
		message: `parity failed: live ${liveHash.slice(0, 12)} model ${chainFinal.hash.slice(0, 12)} seed ${seedHash.slice(0, 12)}: the pure model in scripts/schema/lib/model.mjs disagrees with the server`,
		diff: diffPaths(chainFinal.canonical, liveCanonical).slice(0, 30),
	};
}

/**
 * Dress-rehearse the deploy against a throwaway local server.
 *
 * @param {string} root  repo root
 * @param {{
 *   keep?: boolean,
 *   updateTypes?: boolean,
 *   json?: boolean,
 *   connect?: typeof defaultConnect,
 *   log?: (...args: any[]) => void,
 * }} [opts]
 * @returns {Promise<number>} EXIT code
 */
export async function rehearse(root, opts = {}) {
	const json = Boolean(opts.json);
	// Process-group kill, `tar`, and `diff` are POSIX-only; Linux CI is the gate.
	if (process.platform === "win32") {
		console.error("");
		console.error("################################################################");
		console.error("# WARNING: schema:rehearse SKIPPED on Windows.                 #");
		console.error("# The migration chain was NOT replayed against a throwaway     #");
		console.error("# server. CI (Linux) will still run it and block the PR.       #");
		console.error("################################################################");
		console.error("");
		if (json) console.log(JSON.stringify({ ok: true, skipped: "win32", steps: [], timings: {}, notes: ["skipped on Windows; CI enforces"] }, null, 2));
		return EXIT.OK;
	}
	const keep = Boolean(opts.keep);
	const updateTypes = Boolean(opts.updateTypes);
	const connect = opts.connect ?? defaultConnect;
	const log = opts.log ?? ((...a) => (json ? console.error(...a) : console.log(...a)));
	const timings = {};
	const t0 = performance.now();
	const lap = (name, from) => (timings[name] = Math.round(performance.now() - from));
	const report = { ok: false, steps: [], timings, notes: [] };
	let server;
	let tmp;
	const logChunks = [];
	let envBackup;
	let desiredEnv; // what emdash-env.d.ts must contain once the server is gone
	const envFile = path.join(root, "emdash-env.d.ts");
	// setup-dev-bypass re-applies the project seed on first boot; pin merge-base seed so it
	// cannot overlay HEAD blockTypes/pages onto the throwaway DB before schema:apply.
	const emdashSeedFile = path.join(root, ".emdash", "seed.json");
	let emdashSeedBackup; // undefined = path did not exist before
	let cleaned = false;
	const cleanup = async () => {
		if (cleaned) return;
		cleaned = true;
		if (server && server.exitCode === null) {
			try {
				process.kill(-server.pid, "SIGTERM");
			} catch {
				/* already gone */
			}
			for (let i = 0; i < 20 && server.exitCode === null; i++) await sleep(100);
			if (server.exitCode === null) {
				try {
					process.kill(-server.pid, "SIGKILL");
				} catch {
					/* gone */
				}
			}
		}
		if (desiredEnv !== undefined && existsSync(envFile) && readFileSync(envFile, "utf8") !== desiredEnv) writeFileSync(envFile, desiredEnv);
		if (emdashSeedBackup !== undefined) {
			if (emdashSeedBackup === null) rmSync(emdashSeedFile, { force: true });
			else writeFileSync(emdashSeedFile, emdashSeedBackup);
		}
		if (tmp && keep) {
			try {
				writeFileSync(path.join(tmp, "dev.log"), logChunks.join(""));
				console.error(`rehearse: kept ${tmp}`);
			} catch {
				/* best effort */
			}
		}
		if (tmp && !keep) rmSync(tmp, { recursive: true, force: true });
	};
	const onSignal = (sig) => {
		cleanup().finally(() => process.exit(128 + (sig === "SIGINT" ? 2 : 15)));
	};
	process.once("SIGINT", () => onSignal("SIGINT"));
	process.once("SIGTERM", () => onSignal("SIGTERM"));

	const fail = (exit, msg) => {
		report.error = msg;
		throw new LoopError(exit, "REHEARSE_FAILED", msg);
	};

	try {
		const { seed, chain, migrations } = loadSchemaStateOrFail(root);
		const statusBefore = git(root, ["status", "--porcelain", "--untracked-files=no"]).out;
		envBackup = existsSync(envFile) ? readFileSync(envFile, "utf8") : undefined;
		desiredEnv = envBackup;

		// 1. merge-base seed
		const mb = git(root, ["merge-base", "HEAD", "origin/main"]);
		const base = mb.ok && mb.out.trim() ? mb.out.trim() : "HEAD";
		log(`rehearse: seeding from ${base === "HEAD" ? "HEAD" : base.slice(0, 10)} (${migrations.length} migration${migrations.length === 1 ? "" : "s"}, target ${chain.final.hash.slice(0, 12)})`);
		tmp = mkdtempSync(path.join(process.env.SCHEMA_REHEARSE_TMP || os.tmpdir(), "schema-rehearse-"));
		const baseSeedDir = path.join(tmp, "seed");
		if (!extractSeedDir(root, base, tmp)) {
			report.notes.push(`no seed/seed.json at ${base}: seeding from the working tree seed`);
			cpSync(path.dirname(seed.path), baseSeedDir, { recursive: true });
		}
		const composedSeed = path.join(baseSeedDir, ".composed.json");
		writeFileSync(composedSeed, JSON.stringify(composeSeed(baseSeedDir)));
		const dbPath = path.join(tmp, "data.db");
		const uploads = path.join(tmp, "uploads");
		emdashSeedBackup = existsSync(emdashSeedFile) ? readFileSync(emdashSeedFile, "utf8") : null;
		mkdirSync(path.dirname(emdashSeedFile), { recursive: true });
		cpSync(path.join(baseSeedDir, "seed.json"), emdashSeedFile);

		// 2. seed with content
		let t = performance.now();
		const emdashBin = path.join(root, "node_modules", ".bin", "emdash");
		const seeded = await runChild(emdashBin, ["seed", composedSeed, "--database", dbPath, "--uploads-dir", uploads, "--content"], { cwd: root, env: process.env });
		lap("seedMs", t);
		if (seeded.code !== 0) {
			console.error(seeded.stdout.split("\n").slice(-25).join("\n"), seeded.stderr);
			fail(EXIT.REMOTE, `emdash seed failed (exit ${seeded.code})`);
		}
		report.steps.push("seeded");

		// 3. boot the server
		t = performance.now();
		const port = await freePort();
		const url = `http://127.0.0.1:${port}`;
		const logFile = path.join(tmp, "dev.log");
		const astroBin = path.join(root, "node_modules", "astro", "bin", "astro.mjs");
		server = spawn(process.execPath, [astroBin, "dev", "--ignore-lock", "--port", String(port), "--host", "127.0.0.1"], {
			cwd: root,
			detached: true,
			stdio: ["ignore", "pipe", "pipe"],
			env: { ...process.env, EMDASH_DATABASE_URL: `file:${dbPath}`, EMDASH_UPLOADS_DIR: uploads, NO_COLOR: "1", FORCE_COLOR: "0" },
		});
		server.stdout.on("data", (d) => logChunks.push(String(d)));
		server.stderr.on("data", (d) => logChunks.push(String(d)));
		const dumpLog = () => {
			writeFileSync(logFile, logChunks.join(""));
			console.error(logChunks.join("").split("\n").slice(-40).join("\n"));
		};
		let ready = false;
		for (let i = 0; i < 600 && !ready; i++) {
			if (server.exitCode !== null) {
				dumpLog();
				fail(EXIT.REMOTE, `astro dev exited early (code ${server.exitCode})`);
			}
			try {
				await (await fetch(`${url}/_emdash/api/auth/dev-bypass`, { redirect: "manual" })).text();
				ready = true;
			} catch {
				await sleep(100);
			}
		}
		if (!ready) {
			dumpLog();
			fail(EXIT.REMOTE, "astro dev did not become ready in 60 s");
		}
		lap("bootMs", t);
		report.steps.push(`server ${url}`);
		log(`rehearse: server up on ${url} (${timings.bootMs} ms)`);

		// 4. apply + verify (the real CLIs)
		const generatedCount = () => (logChunks.join("").match(/Generated emdash-env\.d\.ts/g) ?? []).length;
		const generatedBefore = generatedCount();
		const env = { ...process.env, EMDASH_TOKEN: "" };
		delete env.EMDASH_TOKEN; // rehearsal always uses dev bypass on its own localhost server
		t = performance.now();
		const applied = await runChild(process.execPath, [path.join(scriptsDir, "apply.mjs"), "--url", url, "--phase", "all", "--json"], { cwd: root, env });
		lap("applyMs", t);
		let applyJson;
		try {
			applyJson = JSON.parse(applied.stdout);
		} catch {
			/* not json */
		}
		if (applied.code !== 0) {
			console.error(applied.stderr.trim());
			if (applyJson) console.error(JSON.stringify(applyJson, null, 2));
			else console.error(applied.stdout);
			report.apply = applyJson;
			throw new LoopError(applied.code || EXIT.REMOTE, "APPLY_FAILED", `schema:apply exited ${applied.code}`);
		}
		const nSteps = applyJson?.steps?.length ?? 0;
		log(`rehearse: schema:apply ok (${nSteps} step${nSteps === 1 ? "" : "s"}, ${timings.applyMs} ms; live was ${applyJson?.live?.position})`);
		report.apply = { steps: nSteps, from: applyJson?.live?.position, plan: applyJson?.plan };
		t = performance.now();
		const verified = await runChild(process.execPath, [path.join(scriptsDir, "verify.mjs"), "--url", url, "--json"], { cwd: root, env });
		lap("verifyMs", t);
		if (verified.code !== 0) {
			console.error(verified.stdout || verified.stderr);
			fail(EXIT.CHECK_FAILED, "schema:verify failed after apply");
		}
		log(`rehearse: schema:verify ok (${timings.verifyMs} ms)`);

		// 5. parity: live == pure model == seed
		const live = await (await connect({ url })).readLiveSchema();
		const parity = assertModelLiveParity({
			chainFinal: chain.final,
			liveHash: live.hash,
			liveCanonical: live.canonical,
			seedHash: seed.hash,
		});
		if (!parity.ok) {
			for (const d of parity.diff) console.error(`  ${d.path}: model=${JSON.stringify(d.a)} live=${JSON.stringify(d.b)}`);
			fail(EXIT.CHECK_FAILED, parity.message);
		}
		log(`rehearse: parity ok (live == model == seed == ${live.hash.slice(0, 12)})`);

		// 6. working tree untouched (the dev server rewrites emdash-env.d.ts from the DB schema after every schema change)
		const changedSchema = (applyJson?.steps ?? []).some((x) => x.kind === "ops");
		t = performance.now();
		if (changedSchema) {
			for (let i = 0; i < 200 && generatedCount() === generatedBefore; i++) await sleep(100);
			if (generatedCount() === generatedBefore) report.notes.push("dev server did not report regenerating emdash-env.d.ts after the schema change");
			for (let last = -1; last !== generatedCount(); ) {
				last = generatedCount();
				await sleep(1000);
			}
		}
		lap("typegenWaitMs", t);
		const envNow = existsSync(envFile) ? readFileSync(envFile, "utf8") : undefined;
		const problems = [];
		let typesUpdated = false;
		if (envNow !== envBackup) {
			const a = path.join(tmp, "env.expected.d.ts");
			const b = path.join(tmp, "env.generated.d.ts");
			writeFileSync(a, envBackup ?? "");
			writeFileSync(b, envNow ?? "");
			const d = spawnSync("diff", ["-u", a, b], { encoding: "utf8" }).stdout;
			if (updateTypes) {
				writeFileSync(envFile, envNow ?? "");
				typesUpdated = true;
				desiredEnv = envNow;
				log(`rehearse: emdash-env.d.ts regenerated for the final schema (--update-types); commit it:\n${d.split("\n").slice(0, 30).join("\n")}`);
			} else {
				writeFileSync(envFile, envBackup ?? "");
				problems.push(`emdash-env.d.ts is stale: after applying the migrations the dev server generates different types than the committed file.\nRegenerate and commit it: npm run schema:rehearse -- --update-types\n${d.split("\n").slice(0, 40).join("\n")}`);
			}
		}
		const statusAfter = git(root, ["status", "--porcelain", "--untracked-files=no"]).out;
		if (statusAfter !== statusBefore && !typesUpdated) problems.push(`tracked files changed during the rehearsal:\n${statusAfter}\n(before:\n${statusBefore})`);
		if (problems.length) {
			for (const p of problems) console.error(p);
			fail(EXIT.CHECK_FAILED, "rehearsal left the working tree modified");
		}
		log(typesUpdated ? "rehearse: emdash-env.d.ts updated" : "rehearse: working tree unchanged (emdash-env.d.ts identical)");

		report.ok = true;
		timings.totalMs = Math.round(performance.now() - t0);
		log(`rehearse: OK in ${(timings.totalMs / 1000).toFixed(1)} s (seed ${timings.seedMs} ms, boot ${timings.bootMs} ms, apply ${timings.applyMs} ms, verify ${timings.verifyMs} ms)`);
		return EXIT.OK;
	} catch (e) {
		timings.totalMs = Math.round(performance.now() - t0);
		if (e instanceof LoopError) report.exit = e.exit;
		throw e;
	} finally {
		await cleanup();
		if (json) console.log(JSON.stringify(report, null, 2));
	}
}
