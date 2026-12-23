/**
 * Consent Gate — shared first-party grant/withdraw for third-party embeds.
 * Providers (Calendly, Turnstile) adapt behind this seam; cookie,
 * return-path, and ≤6mo retention stay here so §8/§9 never reinvent them.
 */

/** Known embed purposes — allowlisted so the POST endpoint rejects garbage. */
const CONSENT_PURPOSES = ["calendly", "turnstile"] as const;
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];

/** One first-party technical cookie (D1); value = sorted purpose ids. */
export const CONSENT_COOKIE = "embed_consent";
/** Garante FAQ Q10: ask again after at most 6 months. */
export const CONSENT_MAX_AGE_SEC = 60 * 60 * 24 * 182;
export const CONSENT_ENDPOINT = "/api/consent";

const PURPOSE_SET = new Set<string>(CONSENT_PURPOSES);

export function isConsentPurpose(raw: string | null | undefined): raw is ConsentPurpose {
	return typeof raw === "string" && PURPOSE_SET.has(raw);
}

/** Decode cookie value → granted purposes (unknown tokens dropped). */
function parseConsentGrants(
	cookieValue: string | null | undefined,
): Set<ConsentPurpose> {
	const grants = new Set<ConsentPurpose>();
	if (!cookieValue) return grants;
	for (const part of cookieValue.split(".")) {
		const token = part.trim();
		if (isConsentPurpose(token)) grants.add(token);
	}
	return grants;
}

/** Encode grants for Set-Cookie (stable order). */
function encodeConsentGrants(grants: Iterable<ConsentPurpose>): string {
	return [...new Set(grants)].sort().join(".");
}

/** The parts of `Astro` the gate needs. */
type ConsentContext = {
	cookies: { get(name: string): { value: string } | undefined };
	response: { headers: Pick<Headers, "set"> };
};

/**
 * Whether this visitor granted `purpose`. Either answer depends on the cookie,
 * so asking also keeps the response out of shared caches: ask only from a server
 * island, never while rendering the cacheable page (its fallback included).
 */
export function readConsentGrant(
	{ cookies, response }: ConsentContext,
	purpose: ConsentPurpose,
): boolean {
	response.headers.set("Cache-Control", "private, no-store");
	return parseConsentGrants(cookies.get(CONSENT_COOKIE)?.value).has(purpose);
}

/** Add a purpose to an existing cookie value (idempotent). */
export function grantConsentPurpose(
	cookieValue: string | null | undefined,
	purpose: ConsentPurpose,
): string {
	const grants = parseConsentGrants(cookieValue);
	grants.add(purpose);
	return encodeConsentGrants(grants);
}

const RETURN_PATH_ORIGIN = "https://return.invalid";

/**
 * Same-origin relative return path for the consent POST.
 * Checks the parsed URL, not the raw string: browsers drop tabs and resolve dot
 * segments, so `/\t/evil.test` and `/.//evil.test` only turn protocol-relative
 * after normalization.
 */
export function safeConsentReturnPath(raw: string | null | undefined): string {
	const fallback = "/";
	if (raw == null) return fallback;
	const trimmed = raw.trim();
	if (!trimmed.startsWith("/")) return fallback;
	if (/[\u0000-\u001f\\]/.test(trimmed)) return fallback;
	if (!URL.canParse(trimmed, RETURN_PATH_ORIGIN)) return fallback;
	const url = new URL(trimmed, RETURN_PATH_ORIGIN);
	if (url.origin !== RETURN_PATH_ORIGIN) return fallback;
	if (url.pathname.startsWith("//")) return fallback;
	return `${url.pathname}${url.search}${url.hash}`;
}

export type ConsentCookieOptions = {
	path: string;
	maxAge: number;
	sameSite: "lax";
	httpOnly: true;
	secure: boolean;
};

/** Options for Astro.cookies.set — httpOnly; grant uses CONSENT_MAX_AGE_SEC, clear uses 0. */
export function consentCookieOptions(
	secure: boolean,
	maxAge: number,
): ConsentCookieOptions {
	return {
		path: "/",
		maxAge,
		sameSite: "lax",
		httpOnly: true,
		secure,
	};
}
