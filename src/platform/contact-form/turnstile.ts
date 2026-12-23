import type { ConsentPurpose } from "../consent-gate/index.ts";
import type { ContactWorkerEnv } from "./env.ts";

export const TURNSTILE_CONSENT_PURPOSE: ConsentPurpose = "turnstile";

/** Hidden field the Turnstile widget adds to the form around it. */
export const TURNSTILE_RESPONSE_FIELD = "cf-turnstile-response";

const SITEVERIFY_URL =
	"https://challenges.cloudflare.com/turnstile/v0/siteverify";
/** Documented upper bound for a token. */
const TOKEN_MAX = 2048;
const VERIFY_TIMEOUT_MS = 8_000;

export type TurnstileConfig = {
	siteKey: string;
	/** Null when only half configured: submissions must then fail, not skip the check. */
	secret: string | null;
};

/**
 * The site key alone switches Turnstile on, for the form and the POST alike, so a
 * visitor is never asked for a check the server ignores or the page cannot show.
 */
export function turnstileConfig(
	workerEnv: ContactWorkerEnv | null,
): TurnstileConfig | null {
	const source: ContactWorkerEnv = workerEnv ?? process.env;
	const siteKey = source.TURNSTILE_SITE_KEY?.trim();
	if (!siteKey) return null;
	return { siteKey, secret: source.TURNSTILE_SECRET_KEY?.trim() || null };
}

export function readTurnstileToken(form: FormData): string | null {
	const raw = form.get(TURNSTILE_RESPONSE_FIELD);
	if (typeof raw !== "string" || !raw || raw.length > TOKEN_MAX) return null;
	return raw;
}

export type VerifyTurnstile = (options: {
	secret: string;
	token: string;
}) => Promise<boolean>;

export async function verifyTurnstileToken(
	{ secret, token }: Parameters<VerifyTurnstile>[0],
	fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
	try {
		const res = await fetchImpl(SITEVERIFY_URL, {
			method: "POST",
			body: new URLSearchParams({ secret, response: token }),
			signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
		});
		const result = (await res.json()) as { success?: boolean };
		return result.success === true;
	} catch {
		return false;
	}
}
