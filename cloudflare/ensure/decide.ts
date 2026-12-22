/**
 * Pure ensure/check decisions. No I/O — tests inject fake remote records.
 */

import { JURISDICTION, type CfEnv } from "../names.ts";

export type ResourceKind = "d1" | "kv" | "r2";

/** Remote lookup result; null means the named resource does not exist. */
export type RemoteResource = {
	id: string;
	name: string;
	/** null/undefined = unrestricted / unknown (treated as non-EU). */
	jurisdiction: string | null | undefined;
} | null;

export type CreateDecision =
	| { kind: "create" }
	| { kind: "already_present"; id: string }
	| { kind: "error"; code: "wrong_jurisdiction"; message: string };

export type CheckDecision =
	| { kind: "ok" }
	| {
			kind: "error";
			code: "missing" | "wrong_jurisdiction" | "id_mismatch" | "missing_committed_id";
			message: string;
	  };

function ensureHint(env: CfEnv): string {
	return `run \`npm run cf:ensure -- ${env}\``;
}

function jurisdictionLabel(value: string | null | undefined): string {
	if (value == null || value === "") return "none";
	return value;
}

export function decideCreate(
	kind: ResourceKind,
	name: string,
	remote: RemoteResource,
	requiredJurisdiction: string = JURISDICTION,
): CreateDecision {
	if (!remote) {
		return { kind: "create" };
	}
	if (remote.jurisdiction !== requiredJurisdiction) {
		return {
			kind: "error",
			code: "wrong_jurisdiction",
			message:
				`${kind} "${name}" exists with jurisdiction ${jurisdictionLabel(remote.jurisdiction)}; ` +
				`required "${requiredJurisdiction}". Never delete/recreate automatically.`,
		};
	}
	return { kind: "already_present", id: remote.id };
}

export function decideCheck(
	kind: ResourceKind,
	name: string,
	remote: RemoteResource,
	committedId: string | undefined,
	env: CfEnv,
	requiredJurisdiction: string = JURISDICTION,
): CheckDecision {
	const hint = ensureHint(env);

	if (kind === "d1" || kind === "kv") {
		if (!committedId) {
			return {
				kind: "error",
				code: "missing_committed_id",
				message: `${kind} id for ${env} is not in cloudflare/ids.ts; ${hint}`,
			};
		}
	}

	if (!remote) {
		return {
			kind: "error",
			code: "missing",
			message: `${kind} "${name}" is missing; ${hint}`,
		};
	}

	if (remote.jurisdiction !== requiredJurisdiction) {
		return {
			kind: "error",
			code: "wrong_jurisdiction",
			message:
				`${kind} "${name}" has jurisdiction ${jurisdictionLabel(remote.jurisdiction)}; ` +
				`required "${requiredJurisdiction}"; ${hint}`,
		};
	}

	const expectedId = kind === "r2" ? (committedId ?? name) : committedId;
	if (expectedId && remote.id !== expectedId) {
		return {
			kind: "error",
			code: "id_mismatch",
			message:
				`${kind} "${name}" id is ${remote.id}, committed file has ${expectedId}; ${hint}`,
		};
	}

	return { kind: "ok" };
}

export type EncryptionKeyDecision =
	| { action: "generate_and_set"; reason: "missing" }
	| { action: "leave_alone"; reason: "already_present" }
	| { action: "print_manual"; reason: "cannot_probe_without_live_calls" };

/**
 * Stub decision tree for EMDASH_ENCRYPTION_KEY (#119 step 7).
 * When probe is unavailable (tests / no worker yet), print the manual path.
 */
export function decideEncryptionKey(
	workerSecretState: "present" | "missing" | "unknown",
): EncryptionKeyDecision {
	if (workerSecretState === "present") {
		return { action: "leave_alone", reason: "already_present" };
	}
	if (workerSecretState === "missing") {
		return { action: "generate_and_set", reason: "missing" };
	}
	return { action: "print_manual", reason: "cannot_probe_without_live_calls" };
}

/** Still-manual operator checklist printed after create (no live calls). */
export function stillManualMessages(env: CfEnv): string[] {
	return [
		`Set GitHub vars/secrets for ${env}: CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, D1_DATABASE_ID, EMDASH_TOKEN, EMDASH_TARGET_FINGERPRINT, STAGING_URL (staging) or production equivalents.`,
		`Store EMDASH_ENCRYPTION_KEY for ${env} in the password manager (Worker secrets cannot be read back).`,
		`Open /_emdash/admin on the new Worker hostname and complete the wizard (first completer is admin).`,
	];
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
