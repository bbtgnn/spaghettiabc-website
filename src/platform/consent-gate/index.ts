/**
 * Consent Gate — shared first-party grant/withdraw for third-party embeds.
 * Providers (Calendly Prenotazione today) adapt behind this seam; cookie,
 * return-path, and ≤6mo retention stay here so §8/§9 never reinvent them.
 */

/** Known embed purposes — allowlisted so the POST endpoint rejects garbage. */
export const CONSENT_PURPOSES = ["calendly"] as const;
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
export function parseConsentGrants(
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
export function encodeConsentGrants(grants: Iterable<ConsentPurpose>): string {
	return [...new Set(grants)].sort().join(".");
}

export function hasConsentGrant(
	cookieValue: string | null | undefined,
	purpose: ConsentPurpose,
): boolean {
	return parseConsentGrants(cookieValue).has(purpose);
}

/** Parse a raw `Cookie` header for embed grants. */
export function consentGrantsFromCookieHeader(
	cookieHeader: string | null | undefined,
): Set<ConsentPurpose> {
	if (!cookieHeader) return new Set();
	for (const part of cookieHeader.split(";")) {
		const eq = part.indexOf("=");
		if (eq < 0) continue;
		const name = part.slice(0, eq).trim();
		if (name !== CONSENT_COOKIE) continue;
		return parseConsentGrants(part.slice(eq + 1).trim());
	}
	return new Set();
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

/**
 * Same-origin relative return path for the consent POST.
 * Rejects protocol-relative and absolute URLs (open-redirect).
 */
export function safeConsentReturnPath(
	raw: string | null | undefined,
	fallback = "/",
): string {
	if (raw == null) return fallback;
	const trimmed = raw.trim();
	if (!trimmed.startsWith("/")) return fallback;
	if (trimmed.startsWith("//")) return fallback;
	if (trimmed.includes("://") || trimmed.includes("\\")) return fallback;
	if (/[\r\n\0]/.test(trimmed)) return fallback;
	return trimmed;
}

export type ConsentCookieSetOptions = {
	path: string;
	maxAge: number;
	sameSite: "lax";
	httpOnly: true;
	secure: boolean;
};

export type ConsentCookieClearOptions = {
	path: string;
	maxAge: 0;
	sameSite: "lax";
	httpOnly: true;
	secure: boolean;
};

/** Options for Astro.cookies.set — httpOnly; SSR stamps provider hosts. */
export function consentCookieSetOptions(secure: boolean): ConsentCookieSetOptions {
	return {
		path: "/",
		maxAge: CONSENT_MAX_AGE_SEC,
		sameSite: "lax",
		httpOnly: true,
		secure,
	};
}

/** Clear the shared cookie (footer Cookie settings / withdraw). */
export function consentCookieClearOptions(
	secure: boolean,
): ConsentCookieClearOptions {
	return {
		path: "/",
		maxAge: 0,
		sameSite: "lax",
		httpOnly: true,
		secure,
	};
}
