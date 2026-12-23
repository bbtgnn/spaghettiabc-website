/**
 * Submissions per visitor IP. Counters live in plugin storage under a salted hash;
 * the salt stays in plugin KV, apart from the hashes. That is still pseudonymous
 * personal data, so `pruneAttempts` must keep running (hourly cron).
 */
import type { KVAccess, StorageCollection } from "emdash";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;
const SALT_KEY = "rate-limit-salt";

export type Attempts = { count: number; windowStart: number };

export type RateLimitContext = {
	kv: Pick<KVAccess, "get" | "compareAndSet">;
	attempts: Pick<
		StorageCollection<Attempts>,
		"compareAndSet" | "updateIf" | "query" | "deleteMany"
	>;
};

async function readSalt(kv: RateLimitContext["kv"]): Promise<string> {
	const existing = await kv.get<string>(SALT_KEY);
	if (existing) return existing;
	const created = crypto.randomUUID();
	const { applied } = await kv.compareAndSet(SALT_KEY, null, created);
	return applied ? created : ((await kv.get<string>(SALT_KEY)) ?? created);
}

async function hashIp(ip: string, salt: string): Promise<string> {
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(`${salt}:${ip}`),
	);
	return Buffer.from(digest).toString("hex");
}

/** Counts this attempt; false once the visitor is over the limit for the window. */
export async function allowAttempt(
	{ kv, attempts }: RateLimitContext,
	ip: string | null,
	now = Date.now(),
): Promise<boolean> {
	const windowStart = now - (now % WINDOW_MS);
	const id = `${await hashIp(ip ?? "unknown", await readSalt(kv))}:${windowStart}`;
	const first = await attempts.compareAndSet(id, null, { count: 1, windowStart });
	if (first.applied) return true;
	const next = await attempts.updateIf(id, {
		where: { count: { lt: MAX_ATTEMPTS } },
		delta: { count: { inc: 1 } },
	});
	return next.applied;
}

/** Deletes counters of windows that have ended. */
export async function pruneAttempts(
	attempts: RateLimitContext["attempts"],
	now = Date.now(),
): Promise<void> {
	for (;;) {
		const ended = await attempts.query({
			where: { windowStart: { lte: now - WINDOW_MS } },
			limit: 100,
		});
		if (ended.items.length === 0) return;
		await attempts.deleteMany(ended.items.map((item) => item.id));
	}
}
