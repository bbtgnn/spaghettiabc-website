#!/usr/bin/env node
/**
 * Smoke-check the Cloudflare build under workerd: staging-mode `astro build` then
 * `astro preview`, fetch `/`, stop. Any HTTP response for `/` means the Worker
 * booted; seeded D1 is not required (and not set up here — see ADR 0009).
 * The Modulo contatti POST is checked too: its plugin route
 * runs against D1 and Worker bindings, which Node dev and unit tests cannot exercise.
 */
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { devPort } from "./lib/dev-port.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PREVIEW_PORT) || devPort(root) + 1000;
const astroBin = path.join(root, "node_modules/astro/bin/astro.mjs");
const host = "127.0.0.1";
const readyMs = Number(process.env.CHECK_WORKERD_TIMEOUT_MS) || 120_000;

function run(cmd, args) {
	return new Promise((resolve, reject) => {
		const child = spawn(cmd, args, {
			cwd: root,
			stdio: "inherit",
			env: process.env,
			shell: process.platform === "win32",
		});
		child.on("error", reject);
		child.on("exit", (code, signal) => {
			if (signal) reject(new Error(`${cmd} ${args.join(" ")} killed by ${signal}`));
			else if (code) reject(new Error(`${cmd} ${args.join(" ")} exited ${code}`));
			else resolve();
		});
	});
}

function isPortFree(p) {
	return new Promise((resolve) => {
		const server = net.createServer();
		server.once("error", () => resolve(false));
		server.once("listening", () => {
			server.close(() => resolve(true));
		});
		server.listen(p, host);
	});
}

async function waitForHttp(url, deadline) {
	let lastErr;
	while (Date.now() < deadline) {
		try {
			const res = await fetch(url, { redirect: "manual" });
			return res;
		} catch (err) {
			lastErr = err;
			await new Promise((r) => setTimeout(r, 400));
		}
	}
	throw lastErr ?? new Error(`timed out waiting for ${url}`);
}

async function checkContactForm(base) {
	const endpoint = `${base}/_emdash/api/plugins/contact-form/submit`;
	const page = await fetch(`${base}/contact`, { redirect: "manual" });
	if (page.status >= 500) throw new Error(`GET /contact responded HTTP ${page.status}`);

	const res = await fetch(endpoint, {
		method: "POST",
		redirect: "manual",
		headers: { Origin: base },
		body: new URLSearchParams({
			name: "workerd:check",
			email: "check@example.com",
			message: "Smoke check",
			return: "/contact",
		}),
	});
	const location = res.headers.get("location") ?? "";
	// No email provider is configured here, so "sent" would mean mail was dropped silently.
	if (res.status !== 303 || !/^\/contact\?status=error#contact-form$/.test(location)) {
		throw new Error(
			`contact form POST responded HTTP ${res.status} location=${location || "none"}; expected 303 to /contact?status=error`,
		);
	}
	const json = await fetch(endpoint, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: "{}",
	});
	if (json.status !== 415) {
		throw new Error(`non-form contact POST responded HTTP ${json.status}; expected 415`);
	}
	console.log(`contact form: GET ${page.status}, POST 303 ${location}`);
}

if (!(await isPortFree(port))) {
	console.error(`Port ${port} is in use. Set PREVIEW_PORT to a free port and retry.`);
	process.exit(1);
}

console.log("Building for Cloudflare (workerd, staging mode)…");
await run("npm", ["run", "build:staging"]);

console.log(`Starting astro preview on http://${host}:${port}…`);
// Spawned without npm, whose shell can leave Astro running on SIGTERM (dash on Debian and Ubuntu).
const preview = spawn(
	process.execPath,
	[astroBin, "preview", "--mode", "staging", "--host", host, "--port", String(port)],
	{
		cwd: root,
		stdio: ["ignore", "pipe", "pipe"],
		// Under an AI agent Astro would detach the server, and it would outlive this script.
		env: { ...process.env, ASTRO_PREVIEW_BACKGROUND: "0" },
	},
);
const previewExited = new Promise((resolve) => preview.once("exit", resolve));

let previewLog = "";
const append = (chunk) => {
	previewLog += chunk.toString();
};
preview.stdout.on("data", append);
preview.stderr.on("data", append);

async function stop() {
	preview.kill("SIGTERM");
	const force = setTimeout(() => preview.kill("SIGKILL"), 5_000);
	await previewExited;
	clearTimeout(force);
}

process.on("exit", () => preview.kill());
for (const [signal, code] of [
	["SIGINT", 130],
	["SIGTERM", 143],
]) {
	process.on(signal, async () => {
		await stop();
		process.exit(code);
	});
}

try {
	const res = await waitForHttp(`http://${host}:${port}/`, Date.now() + readyMs);
	console.log(`workerd preview responded HTTP ${res.status} for /`);
	await checkContactForm(`http://${host}:${port}`);
	console.log("workerd:check ok");
} catch (err) {
	console.error("workerd:check failed:", err.message);
	if (previewLog.trim()) {
		console.error("--- preview log ---");
		console.error(previewLog.trim());
	}
	process.exitCode = 1;
} finally {
	await stop();
}
