/**
 * Contact POST rate limit — in-process on Node; SESSION KV on Workers so
 * limits hold across isolates.
 */

const WINDOW_MS = 15 * 60 * 1000;
const WINDOW_SEC = Math.ceil(WINDOW_MS / 1000);
const MAX_REQUESTS = 8;
const KV_PREFIX = "contact-rl:";

const hitsByKey = new Map<string, number[]>();

export type ContactRateLimitStore = {
	get(key: string): Promise<string | null>;
	put(
		key: string,
		value: string,
		options?: { expirationTtl?: number },
	): Promise<void>;
};

/**
 * Rate-limit key for a contact POST: `cf:` when CF-Connecting-IP is present,
 * else `xff:` with the first X-Forwarded-For hop, else `unknown`.
 */
export function contactRateLimitKey(request: Request): string {
	const cf = request.headers.get("cf-connecting-ip")?.trim();
	if (cf) return `cf:${cf}`;
	const first = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
	if (first) return `xff:${first}`;
	return "unknown";
}

function allowInProcess(clientKey: string): boolean {
	const now = Date.now();
	const windowStart = now - WINDOW_MS;
	let hits = hitsByKey.get(clientKey);
	if (!hits) {
		hits = [];
		hitsByKey.set(clientKey, hits);
	}
	const recent = hits.filter((t) => t > windowStart);
	if (recent.length >= MAX_REQUESTS) {
		hitsByKey.set(clientKey, recent);
		return false;
	}
	recent.push(now);
	hitsByKey.set(clientKey, recent);
	return true;
}

async function allowWithStore(
	clientKey: string,
	store: ContactRateLimitStore,
): Promise<boolean> {
	const key = `${KV_PREFIX}${clientKey}`;
	const now = Date.now();
	const windowStart = now - WINDOW_MS;
	let recent: number[] = [];
	try {
		const raw = await store.get(key);
		if (raw) {
			const parsed = JSON.parse(raw) as unknown;
			if (Array.isArray(parsed)) {
				recent = parsed.filter(
					(t): t is number => typeof t === "number" && t > windowStart,
				);
			}
		}
	} catch {
		recent = [];
	}
	if (recent.length >= MAX_REQUESTS) {
		return false;
	}
	recent.push(now);
	try {
		await store.put(key, JSON.stringify(recent), {
			expirationTtl: WINDOW_SEC,
		});
	} catch {
		// Best-effort: allow the request if KV write fails.
	}
	return true;
}

/** Returns true when the request is within the limit. */
export async function allowContactSubmission(
	clientKey: string,
	store?: ContactRateLimitStore | null,
): Promise<boolean> {
	if (store) return allowWithStore(clientKey, store);
	return allowInProcess(clientKey);
}

/** Test-only reset of the in-process map. */
export function resetContactRateLimitForTests(): void {
	hitsByKey.clear();
}
