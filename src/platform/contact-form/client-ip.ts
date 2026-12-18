type ResolvedClientIp =
	| { source: "cf"; ip: string }
	| { source: "xff"; ip: string };

function resolveClientIp(request: Request): ResolvedClientIp | null {
	const cf = request.headers.get("cf-connecting-ip")?.trim();
	if (cf) return { source: "cf", ip: cf };
	const first = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
	if (first) return { source: "xff", ip: first };
	return null;
}

/**
 * Prefer CF-Connecting-IP, else the first X-Forwarded-For hop.
 * Empty / whitespace-only values are skipped.
 */
export function clientIpFromRequest(request: Request): string | null {
	return resolveClientIp(request)?.ip ?? null;
}

/**
 * Rate-limit key for a contact POST: `cf:` / `xff:` when an IP is present,
 * otherwise `unknown`. Same header preference as {@link clientIpFromRequest}.
 */
export function contactRateLimitKey(request: Request): string {
	const resolved = resolveClientIp(request);
	if (!resolved) return "unknown";
	return `${resolved.source}:${resolved.ip}`;
}
