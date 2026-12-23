import { TURNSTILE_ACTION } from "./form.ts";
import type { PostedForm } from "./parse.ts";

/** Hidden field the Turnstile widget adds to the form around it. */
export const TURNSTILE_RESPONSE_FIELD = "cf-turnstile-response";

const SITEVERIFY_URL =
	"https://challenges.cloudflare.com/turnstile/v0/siteverify";
/** Documented upper bound for a token. */
const TOKEN_MAX = 2048;
const VERIFY_TIMEOUT_MS = 8_000;
/** Cloudflare's published test secrets: their responses carry a dummy hostname and no action. */
const TEST_SECRET_RE = /^[123]x0{31}AA$/;
/** The published pair that always passes. */
export const TURNSTILE_TEST_KEYS = {
	siteKey: "1x00000000000000000000AA",
	secret: "1x0000000000000000000000000000000AA",
} as const;
/** siteverify codes about the visitor's token; any other code means our setup or Cloudflare is at fault. */
const TOKEN_ERROR_CODES = new Set([
	"missing-input-response",
	"invalid-input-response",
	"timeout-or-duplicate",
]);

export function readTurnstileToken(form: PostedForm): string | null {
	const raw = form.get(TURNSTILE_RESPONSE_FIELD);
	if (typeof raw !== "string" || !raw || raw.length > TOKEN_MAX) return null;
	return raw;
}

export type TurnstileCheck =
	| { ok: true }
	/** `fault`: loggable cause when the refusal is not about the visitor's token. */
	| { ok: false; fault: string | null };

export type TurnstileToken = {
	secret: string;
	token: string;
	/** Host the form was posted to; the token must have been solved there. */
	hostname: string;
};

type SiteverifyResponse = {
	success?: boolean;
	hostname?: string;
	action?: string;
	"error-codes"?: string[];
};

export async function verifyTurnstileToken(
	{ secret, token, hostname }: TurnstileToken,
	fetchImpl: (url: string, init?: RequestInit) => Promise<Response>,
): Promise<TurnstileCheck> {
	let result: SiteverifyResponse;
	try {
		const res = await fetchImpl(SITEVERIFY_URL, {
			method: "POST",
			body: new URLSearchParams({ secret, response: token }),
			signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
		});
		result = (await res.json()) as SiteverifyResponse;
	} catch {
		return { ok: false, fault: "unreachable" };
	}
	if (result.success !== true) {
		const codes = result["error-codes"] ?? [];
		const faults = codes.filter((code) => !TOKEN_ERROR_CODES.has(code));
		return { ok: false, fault: faults.join(", ") || null };
	}
	if (TEST_SECRET_RE.test(secret)) return { ok: true };
	if (result.hostname !== hostname) {
		return { ok: false, fault: "hostname-mismatch" };
	}
	if (result.action !== TURNSTILE_ACTION) {
		return { ok: false, fault: "action-mismatch" };
	}
	return { ok: true };
}
