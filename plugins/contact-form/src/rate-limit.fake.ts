/** In-memory stand-ins for the EmDash plugin context, for tests only. */
import type { Attempts, RateLimitContext } from "./rate-limit.ts";

export function fakeRateLimit() {
	const rows = new Map<string, Attempts>();
	const kv = new Map<string, unknown>();
	const written = { applied: true, revision: "1" } as const;
	const conflict = { applied: false } as const;
	const context = {
		kv: {
			get: async (key: string) => kv.get(key) ?? null,
			compareAndSet: async (key: string, _revision: null, value: unknown) => {
				if (kv.has(key)) return conflict;
				kv.set(key, value);
				return written;
			},
		},
		attempts: {
			compareAndSet: async (id: string, _revision: null, data: Attempts) => {
				if (rows.has(id)) return conflict;
				rows.set(id, data);
				return written;
			},
			updateIf: async (
				id: string,
				{ where }: { where: { count: { lt: number } } },
			) => {
				const row = rows.get(id);
				if (!row || row.count >= where.count.lt) return conflict;
				const data = { ...row, count: row.count + 1 };
				rows.set(id, data);
				return { applied: true, data };
			},
			query: async ({
				where,
				limit,
			}: {
				where: { windowStart: { lte: number } };
				limit: number;
			}) => {
				const items = [...rows]
					.filter(([, row]) => row.windowStart <= where.windowStart.lte)
					.slice(0, limit)
					.map(([id, data]) => ({ id, data }));
				return { items, hasMore: false };
			},
			deleteMany: async (ids: string[]) =>
				ids.filter((id) => rows.delete(id)).length,
		},
	} as unknown as RateLimitContext;
	return { context, rows, kv };
}
