/** Cloudflare Turnstile siteverify — mirrored from emdash-cloudflare-form. */

export const TURNSTILE_VERIFY_URL =
	"https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** Hidden field name Turnstile injects into the form. */
export const TURNSTILE_RESPONSE_FIELD = "cf-turnstile-response";

const TOKEN_MAX = 4000;

export function readTurnstileToken(form: FormData): string {
	const raw = form.get(TURNSTILE_RESPONSE_FIELD)?.toString().trim() ?? "";
	return raw.slice(0, TOKEN_MAX);
}

export async function verifyTurnstileToken(options: {
	secret: string;
	token: string;
	remoteIp?: string | null;
	fetchImpl?: typeof fetch;
}): Promise<boolean> {
	const secret = options.secret.trim();
	const token = options.token.trim();
	if (!secret || !token) return false;

	const body = new URLSearchParams();
	body.set("secret", secret);
	body.set("response", token);
	const ip = options.remoteIp?.trim();
	if (ip) body.set("remoteip", ip);

	const fetchImpl = options.fetchImpl ?? fetch;
	try {
		const res = await fetchImpl(TURNSTILE_VERIFY_URL, {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: body.toString(),
		});
		if (!res.ok) return false;
		const data = (await res.json()) as { success?: boolean };
		return data.success === true;
	} catch {
		return false;
	}
}
