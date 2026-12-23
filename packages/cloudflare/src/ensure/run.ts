/**
 * Orchestrates create / --check for one environment behind an injected API client.
 */

import { resolveIds, resourceNames, resourceTags } from "../resources.ts";
import { JURISDICTION } from "../site.ts";
import type { CfEnv, EnvResourceIds } from "../types.ts";
import {
	isTaggingResourceNotFound,
	type EnsureApiClient,
} from "./client.ts";
import {
	decideCheck,
	decideCreate,
	decideEncryptionKey,
	stillManualMessages,
	type ResourceKind,
} from "./decide.ts";
import type { IdsWriter } from "./write-ids.ts";

export type EnsureMode = "create" | "check";

export type EnsureResult = {
	ok: boolean;
	exitCode: number;
	messages: string[];
	ids?: EnvResourceIds;
};

export type EnsureDeps = {
	client: EnsureApiClient;
	writeIds?: IdsWriter;
	log?: (line: string) => void;
	/** Override committed IDs (tests). Defaults to cloudflare.ids.ts. */
	committedIds?: EnvResourceIds;
};

async function lookup(
	client: EnsureApiClient,
	kind: ResourceKind,
	name: string,
) {
	if (kind === "d1") return client.findD1(name);
	if (kind === "kv") return client.findKv(name);
	return client.findR2(name);
}

async function create(
	client: EnsureApiClient,
	kind: ResourceKind,
	name: string,
) {
	if (kind === "d1") return client.createD1(name, JURISDICTION);
	if (kind === "kv") return client.createKv(name, JURISDICTION);
	return client.createR2(name, JURISDICTION);
}

export async function runEnsure(
	env: CfEnv,
	mode: EnsureMode,
	deps: EnsureDeps,
): Promise<EnsureResult> {
	const log = deps.log ?? (() => {});
	const names = resourceNames(env);
	const tags = resourceTags(env);
	const committed = deps.committedIds ?? {
		d1: resolveIds(env).d1,
		kv: resolveIds(env).kv,
		r2: resolveIds(env).r2,
	};
	const kinds: Array<{ kind: ResourceKind; name: string; committedId: string | undefined }> =
		[
			{ kind: "d1", name: names.d1, committedId: committed.d1 },
			{ kind: "kv", name: names.kv, committedId: committed.kv },
			{ kind: "r2", name: names.r2, committedId: committed.r2 ?? names.r2 },
		];

	const messages: string[] = [];

	if (mode === "check") {
		for (const { kind, name, committedId } of kinds) {
			const remote = await lookup(deps.client, kind, name);
			const decision = decideCheck(kind, name, remote, committedId, env);
			if (decision.kind === "error") {
				messages.push(decision.message);
				return { ok: false, exitCode: 1, messages };
			}
			messages.push(`${kind} "${name}" ok`);
		}
		for (const line of messages) log(line);
		return { ok: true, exitCode: 0, messages };
	}

	// create mode
	const nextIds: EnvResourceIds = {
		d1: committed.d1,
		kv: committed.kv,
		r2: committed.r2 ?? names.r2,
	};
	let anyCreated = false;

	for (const { kind, name } of kinds) {
		const remote = await lookup(deps.client, kind, name);
		const decision = decideCreate(kind, name, remote);
		if (decision.kind === "error") {
			messages.push(decision.message);
			return { ok: false, exitCode: 1, messages };
		}
		if (decision.kind === "already_present") {
			messages.push(`${kind} "${name}" already present (${decision.id})`);
			if (kind === "d1") nextIds.d1 = decision.id;
			if (kind === "kv") nextIds.kv = decision.id;
			if (kind === "r2") nextIds.r2 = decision.id;
		} else {
			const created = await create(deps.client, kind, name);
			anyCreated = true;
			messages.push(`${kind} "${name}" created (${created.id})`);
			if (kind === "d1") nextIds.d1 = created.id;
			if (kind === "kv") nextIds.kv = created.id;
			if (kind === "r2") nextIds.r2 = created.id;
		}
	}

	if (deps.writeIds) {
		await deps.writeIds(env, nextIds);
		messages.push(`wrote ${env} block to cloudflare.ids.ts`);
	}

	for (const { kind } of kinds) {
		const id =
			kind === "d1" ? nextIds.d1 : kind === "kv" ? nextIds.kv : nextIds.r2;
		if (!id) continue;
		try {
			await deps.client.putTags(kind, id, tags);
			messages.push(`${kind} tags applied`);
		} catch (error) {
			// Tagging HeadBucket still looks in the default R2 jurisdiction.
			if (kind === "r2" && isTaggingResourceNotFound(error)) {
				messages.push(
					`r2 tags skipped: Resource Tagging cannot see EU bucket "${names.r2}" (Resource not found). IDs are written; tag the bucket in the dashboard if you need the labels.`,
				);
				continue;
			}
			throw error;
		}
	}

	const workerName = names.worker;
	const secretState =
		(await deps.client.getEncryptionKeyState?.(workerName)) ?? "unknown";
	const keyDecision = decideEncryptionKey(secretState);
	if (keyDecision.action === "generate_and_set") {
		messages.push(
			`EMDASH_ENCRYPTION_KEY missing on ${workerName}: generate with \`emdash secrets generate\`, set on the Worker, store in password manager (never overwrite an existing key).`,
		);
	} else if (keyDecision.action === "leave_alone") {
		messages.push(`EMDASH_ENCRYPTION_KEY already present on ${workerName}`);
	} else {
		messages.push(
			`EMDASH_ENCRYPTION_KEY: confirm manually for ${workerName} (probe skipped / unknown).`,
		);
	}

	for (const line of stillManualMessages(env)) {
		messages.push(`still manual: ${line}`);
	}

	if (!anyCreated) {
		messages.push("all resources already present");
	}

	for (const line of messages) log(line);
	return { ok: true, exitCode: 0, messages, ids: nextIds };
}
