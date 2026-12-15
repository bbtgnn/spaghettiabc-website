/**
 * Best-effort in-process contact POST rate limit (per client key).
 *
 * TODO(workers): replace with a shared store (KV/DO) when contact POST rate
 * limits must hold across isolates — Giovanni / Track D wrangler bindings.
 */

const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 8;

const hitsByKey = new Map<string, number[]>();

export function contactRateLimitKey(
	request: Request,
): string {
	const cf = request.headers.get("cf-connecting-ip")?.trim();
	if (cf) return `cf:${cf}`;
	const forwarded = request.headers.get("x-forwarded-for");
	if (forwarded) {
		const first = forwarded.split(",")[0]?.trim();
		if (first) return `xff:${first}`;
	}
	return "unknown";
}

/** Returns true when the request is within the limit. */
export function allowContactSubmission(clientKey: string): boolean {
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

/** Test-only reset. */
export function resetContactRateLimitForTests(): void {
	hitsByKey.clear();
}