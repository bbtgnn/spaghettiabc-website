/**
 * Patch cloudflare.ids.ts for one environment without touching the other.
 * Pure string transform so tests assert without writing the real file.
 */

import type { CfEnv, EnvResourceIds } from "../types.ts";

function quote(value: string): string {
	return JSON.stringify(value);
}

function renderEnvBlock(env: CfEnv, ids: EnvResourceIds): string {
	const lines: string[] = [`\t${env}: {`];
	if (ids.d1) lines.push(`\t\td1: ${quote(ids.d1)},`);
	if (ids.kv) lines.push(`\t\tkv: ${quote(ids.kv)},`);
	if (ids.r2) lines.push(`\t\tr2: ${quote(ids.r2)},`);
	if (!ids.d1 && !ids.kv && env === "production") {
		lines.push(`\t\t// d1 and kv intentionally unset until cf:ensure -- production`);
	}
	lines.push(`\t},`);
	return lines.join("\n");
}

function findEnvObjectStart(source: string, env: CfEnv, from: number): number {
	const marker = `${env}:`;
	let searchFrom = from;
	while (searchFrom < source.length) {
		const start = source.indexOf(marker, searchFrom);
		if (start === -1) return -1;
		let i = start + marker.length;
		while (i < source.length && /\s/.test(source[i]!)) i++;
		if (source[i] === "{") return start;
		searchFrom = start + marker.length;
	}
	return -1;
}

/** Skip the type annotation; `staging:` also appears there as `{ d1?: string; ... }`. */
function resourcesValueStart(source: string, resourcesAt: number): number {
	const assignAt = source.indexOf("=", resourcesAt);
	if (assignAt === -1) {
		throw new Error(`cloudflare.ids.ts: could not find resources assignment`);
	}
	const brace = source.indexOf("{", assignAt);
	if (brace === -1) {
		throw new Error(`cloudflare.ids.ts: could not find resources value object`);
	}
	return brace;
}

/**
 * Replace the `staging:` or `production:` object literal inside `resources`.
 * Matches a braced block starting at `${env}: {` with brace depth tracking.
 */
export function patchIdsFileContent(
	source: string,
	env: CfEnv,
	ids: EnvResourceIds,
): string {
	const resourcesAt = source.indexOf("export const resources");
	if (resourcesAt === -1) {
		throw new Error(`cloudflare.ids.ts: could not find resources export`);
	}

	const start = findEnvObjectStart(
		source,
		env,
		resourcesValueStart(source, resourcesAt),
	);
	if (start === -1) {
		throw new Error(`cloudflare.ids.ts: could not find "${env}:" block`);
	}

	const braceStart = source.indexOf("{", start);
	if (braceStart === -1) {
		throw new Error(`cloudflare.ids.ts: malformed "${env}" block`);
	}

	let depth = 0;
	let end = -1;
	for (let i = braceStart; i < source.length; i++) {
		const ch = source[i];
		if (ch === "{") depth++;
		else if (ch === "}") {
			depth--;
			if (depth === 0) {
				end = i;
				break;
			}
		}
	}
	if (end === -1) {
		throw new Error(`cloudflare.ids.ts: unclosed "${env}" block`);
	}

	// Include a trailing comma after the closing brace when present.
	let replaceEnd = end + 1;
	if (source[replaceEnd] === ",") replaceEnd++;

	const replacement = renderEnvBlock(env, ids).replace(/,$/, "");
	const withComma = `${replacement},`;
	return source.slice(0, start) + withComma + source.slice(replaceEnd);
}

export type IdsWriter = (env: CfEnv, ids: EnvResourceIds) => Promise<void>;

export function createFileIdsWriter(options: {
	readFile: (path: string) => Promise<string>;
	writeFile: (path: string, content: string) => Promise<void>;
	path: string;
}): IdsWriter {
	return async (env, ids) => {
		const source = await options.readFile(options.path);
		const next = patchIdsFileContent(source, env, ids);
		await options.writeFile(options.path, next);
	};
}
