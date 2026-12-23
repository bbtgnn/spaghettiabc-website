/**
 * Injected Cloudflare API seam for cf:ensure.
 * Live path is fetch-only (D1/KV/R2 + Resource Tagging); no SDK.
 * Unit tests never construct the live adapter.
 */

import { JURISDICTION } from "../site.ts";
import type { CfEnv } from "../types.ts";
import type { RemoteResource, ResourceKind } from "./decide.ts";

/**
 * Resource Tagging API `resource_type` values
 * (https://developers.cloudflare.com/resource-tagging/reference/resource-types/).
 * Kind shortcuts (`d1`/`r2`/`kv`) are not accepted by the API.
 */
export const TAGGING_RESOURCE_TYPE = {
	d1: "d1_database",
	r2: "r2_bucket",
	kv: "kv_namespace",
} as const;

export type TaggingApiResourceType =
	(typeof TAGGING_RESOURCE_TYPE)[ResourceKind];

export function taggingApiResourceType(kind: ResourceKind): TaggingApiResourceType {
	return TAGGING_RESOURCE_TYPE[kind];
}

export type EnsureApiClient = {
	findD1(name: string): Promise<RemoteResource>;
	createD1(name: string, jurisdiction: string): Promise<{ id: string }>;
	findKv(name: string): Promise<RemoteResource>;
	createKv(name: string, jurisdiction: string): Promise<{ id: string }>;
	findR2(name: string): Promise<RemoteResource>;
	createR2(name: string, jurisdiction: string): Promise<{ id: string }>;
	/**
	 * Apply tags; resource_id for R2 is the bucket name.
	 * Tagging HeadBucket currently looks in the default jurisdiction, so EU
	 * buckets can 404 even when this request sends cf-r2-jurisdiction.
	 */
	putTags(
		kind: ResourceKind,
		resourceId: string,
		tags: Readonly<Record<string, string>>,
	): Promise<void>;
	/** Optional probe; "unknown" avoids live Worker secret reads in cheap paths. */
	getEncryptionKeyState?(workerName: string): Promise<"present" | "missing" | "unknown">;
};

export type LiveClientOptions = {
	accountId: string;
	apiToken: string;
	/** Injected for tests; defaults to global fetch. */
	fetch?: typeof fetch;
	/** Base URL for Cloudflare API (default production). */
	apiBase?: string;
};

type CfResult<T> = { success: boolean; result: T; errors?: Array<{ message: string }> };

async function cfFetch<T>(
	fetchImpl: typeof fetch,
	apiBase: string,
	apiToken: string,
	path: string,
	init?: RequestInit & { headers?: Record<string, string> },
): Promise<T> {
	const res = await fetchImpl(`${apiBase}${path}`, {
		...init,
		headers: {
			Authorization: `Bearer ${apiToken}`,
			"Content-Type": "application/json",
			...(init?.headers ?? {}),
		},
	});
	const body = (await res.json()) as CfResult<T>;
	if (!res.ok || !body.success) {
		const detail = body.errors?.map((e) => e.message).join("; ") || res.statusText;
		throw new Error(`Cloudflare API ${path}: ${detail}`);
	}
	return body.result;
}

/** Live fetch adapter for D1/KV/R2 + Resource Tagging. */
export function createFetchEnsureClient(options: LiveClientOptions): EnsureApiClient {
	const fetchImpl = options.fetch ?? fetch;
	const apiBase = options.apiBase ?? "https://api.cloudflare.com/client/v4";
	const { accountId, apiToken } = options;

	return {
		async findD1(name) {
			const list = await cfFetch<Array<{ uuid: string; name: string; jurisdiction?: string }>>(
				fetchImpl,
				apiBase,
				apiToken,
				`/accounts/${accountId}/d1/database?name=${encodeURIComponent(name)}`,
			);
			const hit = list.find((row) => row.name === name);
			if (!hit) return null;
			return { id: hit.uuid, name: hit.name, jurisdiction: hit.jurisdiction ?? null };
		},

		async createD1(name, jurisdiction) {
			const created = await cfFetch<{ uuid: string }>(
				fetchImpl,
				apiBase,
				apiToken,
				`/accounts/${accountId}/d1/database`,
				{ method: "POST", body: JSON.stringify({ name, jurisdiction }) },
			);
			return { id: created.uuid };
		},

		async findKv(name) {
			// First page only; accounts with many namespaces may need cursor pagination later.
			const list = await cfFetch<Array<{ id: string; title: string; jurisdiction?: string }>>(
				fetchImpl,
				apiBase,
				apiToken,
				`/accounts/${accountId}/storage/kv/namespaces`,
			);
			const hit = list.find((row) => row.title === name);
			if (!hit) return null;
			return { id: hit.id, name: hit.title, jurisdiction: hit.jurisdiction ?? null };
		},

		async createKv(name, jurisdiction) {
			const created = await cfFetch<{ id: string }>(
				fetchImpl,
				apiBase,
				apiToken,
				`/accounts/${accountId}/storage/kv/namespaces`,
				{ method: "POST", body: JSON.stringify({ title: name, jurisdiction }) },
			);
			return { id: created.id };
		},

		async findR2(name) {
			try {
				const bucket = await cfFetch<{ name: string; jurisdiction?: string }>(
					fetchImpl,
					apiBase,
					apiToken,
					`/accounts/${accountId}/r2/buckets/${encodeURIComponent(name)}`,
					{ headers: { "cf-r2-jurisdiction": JURISDICTION } },
				);
				return {
					id: bucket.name,
					name: bucket.name,
					jurisdiction: bucket.jurisdiction ?? JURISDICTION,
				};
			} catch {
				// Retry without jurisdiction header for default-jurisdiction buckets.
				try {
					const bucket = await cfFetch<{ name: string; jurisdiction?: string }>(
						fetchImpl,
						apiBase,
						apiToken,
						`/accounts/${accountId}/r2/buckets/${encodeURIComponent(name)}`,
					);
					return {
						id: bucket.name,
						name: bucket.name,
						jurisdiction: bucket.jurisdiction ?? null,
					};
				} catch {
					return null;
				}
			}
		},

		async createR2(name, jurisdiction) {
			await cfFetch(
				fetchImpl,
				apiBase,
				apiToken,
				`/accounts/${accountId}/r2/buckets`,
				{
					method: "POST",
					body: JSON.stringify({ name }),
					headers: { "cf-r2-jurisdiction": jurisdiction },
				},
			);
			return { id: name };
		},

		async putTags(kind, resourceId, tags) {
			try {
				await cfFetch(fetchImpl, apiBase, apiToken, `/accounts/${accountId}/tags`, {
					method: "PUT",
					headers:
						kind === "r2" ? { "cf-r2-jurisdiction": JURISDICTION } : undefined,
					body: JSON.stringify({
						resource_type: taggingApiResourceType(kind),
						resource_id: resourceId,
						tags,
					}),
				});
			} catch (error) {
				const detail = error instanceof Error ? error.message : String(error);
				throw new Error(
					`${detail} (${taggingApiResourceType(kind)} ${resourceId})`,
				);
			}
		},

		async getEncryptionKeyState() {
			return "unknown";
		},
	};
}

/** Tagging reports a missing default-jurisdiction R2 bucket as Resource not found. */
export function isTaggingResourceNotFound(error: unknown): boolean {
	const message = error instanceof Error ? error.message : String(error);
	return /Resource not found/i.test(message);
}

export type ResourceLookup = Record<ResourceKind, RemoteResource>;

/** Test helper: build a client from in-memory records. */
export function createFakeEnsureClient(options: {
	resources: Partial<Record<ResourceKind, RemoteResource>>;
	onCreate?: (kind: ResourceKind, name: string) => { id: string };
	tags?: Array<{ type: string; id: string; tags: Record<string, string> }>;
	failTags?: (kind: ResourceKind) => Error | undefined;
}): EnsureApiClient & {
	created: ResourceKind[];
	tagged: Array<{ type: string; id: string; tags: Record<string, string> }>;
} {
	const store: Record<ResourceKind, RemoteResource> = {
		d1: options.resources.d1 ?? null,
		kv: options.resources.kv ?? null,
		r2: options.resources.r2 ?? null,
	};
	const created: ResourceKind[] = [];
	const tagged: Array<{ type: string; id: string; tags: Record<string, string> }> =
		options.tags ?? [];

	const create = (kind: ResourceKind, name: string) => {
		created.push(kind);
		const id =
			options.onCreate?.(kind, name)?.id ??
			(kind === "r2" ? name : `created-${kind}-id`);
		store[kind] = { id, name, jurisdiction: JURISDICTION };
		return { id };
	};

	return {
		created,
		tagged,
		findD1: async (name) =>
			store.d1 && store.d1.name === name ? store.d1 : null,
		createD1: async (name) => create("d1", name),
		findKv: async (name) =>
			store.kv && store.kv.name === name ? store.kv : null,
		createKv: async (name) => create("kv", name),
		findR2: async (name) =>
			store.r2 && store.r2.name === name ? store.r2 : null,
		createR2: async (name) => create("r2", name),
		putTags: async (kind, resourceId, tags) => {
			const failure = options.failTags?.(kind);
			if (failure) throw failure;
			tagged.push({
				type: taggingApiResourceType(kind),
				id: resourceId,
				tags: { ...tags },
			});
		},
		getEncryptionKeyState: async () => "unknown",
	};
}

export type { CfEnv };
