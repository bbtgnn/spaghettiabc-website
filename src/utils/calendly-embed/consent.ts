/**
 * Boot consent for Prenotazione Calendly enhancement.
 * Phase/height stay pure; whether widget boot may run is an adapter at this seam.
 *
 * Production uses the cookie-gated adapter (backlog §7 / D1–D2). always-allow
 * remains for tests and as the pre-gate baseline. Cookie + return-path helpers
 * are pure so the POST endpoint and SSR placeholder share one grant check.
 */

/** First-party technical cookie — grant to load the Calendly (+ Stripe) bundle. */
export const CALENDLY_EMBED_CONSENT_COOKIE = "calendly_embed_consent";
export const CALENDLY_EMBED_CONSENT_VALUE = "1";
/** Garante FAQ Q10: ask again after at most 6 months. */
export const CALENDLY_EMBED_CONSENT_MAX_AGE_SEC = 60 * 60 * 24 * 182;

export const CALENDLY_EMBED_CONSENT_ENDPOINT = "/api/consent/calendly";

/** SSR / client marker: host may enhance only when this dataset is `"1"`. */
export const CALENDLY_EMBED_CONSENT_DATASET = "calendlyConsent";

export type CalendlyEmbedBootConsent = {
	/** True → DOM adapter may enhance this host (widget + phase). */
	mayEnhance(host: HTMLElement): boolean;
};

/** Pre-gate / test baseline: enhance every host immediately. */
export const alwaysAllowCalendlyEmbedBoot: CalendlyEmbedBootConsent = {
	mayEnhance: () => true,
};

/**
 * Production adapter: enhance only hosts SSR marked after a grant
 * (`data-calendly-consent="1"`). Keeps cookie parsing off the client path.
 */
export const cookieGatedCalendlyEmbedBoot: CalendlyEmbedBootConsent = {
	mayEnhance: (host) => host.dataset[CALENDLY_EMBED_CONSENT_DATASET] === "1",
};

export function hasCalendlyEmbedConsent(
	cookieValue: string | null | undefined,
): boolean {
	return cookieValue === CALENDLY_EMBED_CONSENT_VALUE;
}

/** Parse a raw `Cookie` header for the Calendly embed grant. */
export function calendlyEmbedConsentFromCookieHeader(
	cookieHeader: string | null | undefined,
): boolean {
	if (!cookieHeader) return false;
	for (const part of cookieHeader.split(";")) {
		const eq = part.indexOf("=");
		if (eq < 0) continue;
		const name = part.slice(0, eq).trim();
		if (name !== CALENDLY_EMBED_CONSENT_COOKIE) continue;
		return hasCalendlyEmbedConsent(part.slice(eq + 1).trim());
	}
	return false;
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

export type CalendlyEmbedConsentCookieSetOptions = {
	path: string;
	maxAge: number;
	sameSite: "lax";
	httpOnly: true;
	secure: boolean;
};

/** Options for Astro.cookies.set — httpOnly; SSR stamps the host dataset. */
export function calendlyEmbedConsentCookieSetOptions(
	secure: boolean,
): CalendlyEmbedConsentCookieSetOptions {
	return {
		path: "/",
		maxAge: CALENDLY_EMBED_CONSENT_MAX_AGE_SEC,
		sameSite: "lax",
		httpOnly: true,
		secure,
	};
}
