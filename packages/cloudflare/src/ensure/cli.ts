/**
 * CLI entry: `npm run cf:ensure -- <staging|production> [--check]`
 */

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { isCfEnv } from "../resources.ts";
import { siteRoot } from "../site-root.ts";
import { CF_ENVS } from "../site.ts";
import type { CfEnv } from "../types.ts";
import { createFetchEnsureClient } from "./client.ts";
import { runEnsure, type EnsureMode } from "./run.ts";
import { createFileIdsWriter } from "./write-ids.ts";

export type ParsedArgs = {
	env: CfEnv;
	mode: EnsureMode;
};

export function parseEnsureArgs(argv: string[]): ParsedArgs {
	const args = argv.filter((a) => a !== "--");
	const check = args.includes("--check");
	const positional = args.filter((a) => !a.startsWith("-"));
	const envArg = positional[0];
	if (!envArg || !isCfEnv(envArg)) {
		throw new Error(
			`usage: npm run cf:ensure -- <${CF_ENVS.join("|")}> [--check]`,
		);
	}
	return { env: envArg, mode: check ? "check" : "create" };
}

export function resolveAccountId(envVars: NodeJS.ProcessEnv = process.env): string {
	const accountId = envVars.CLOUDFLARE_ACCOUNT_ID?.trim();
	if (!accountId) {
		throw new Error(
			"CLOUDFLARE_ACCOUNT_ID is required (resolve account at runtime; never commit it)",
		);
	}
	return accountId;
}

function resolveApiToken(envVars: NodeJS.ProcessEnv = process.env): string {
	const token =
		envVars.CLOUDFLARE_API_TOKEN?.trim() ||
		envVars.CF_API_TOKEN?.trim() ||
		"";
	if (!token) {
		throw new Error(
			"CLOUDFLARE_API_TOKEN (or CF_API_TOKEN) is required for cf:ensure",
		);
	}
	return token;
}

export async function main(
	argv: string[] = process.argv.slice(2),
	envVars: NodeJS.ProcessEnv = process.env,
): Promise<number> {
	const { env, mode } = parseEnsureArgs(argv);
	const accountId = resolveAccountId(envVars);
	const apiToken = resolveApiToken(envVars);

	const idsPath = path.join(siteRoot(), "cloudflare.ids.ts");

	const client = createFetchEnsureClient({ accountId, apiToken });
	const writeIds =
		mode === "create"
			? createFileIdsWriter({
					path: idsPath,
					readFile: (p) => readFile(p, "utf8"),
					writeFile: (p, content) => writeFile(p, content, "utf8"),
				})
			: undefined;

	const result = await runEnsure(env, mode, {
		client,
		writeIds,
		log: (line) => console.log(line),
	});

	if (!result.ok) {
		for (const message of result.messages) {
			console.error(message);
		}
	}
	return result.exitCode;
}

const isDirectRun =
	process.argv[1] &&
	path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
	main()
		.then((code) => {
			process.exitCode = code;
		})
		.catch((error: unknown) => {
			const message = error instanceof Error ? error.message : String(error);
			console.error(message);
			process.exitCode = 1;
		});
}
