/**
 * Boot consent adapter for Prenotazione Calendly enhancement.
 * Grant/cookie/return-path live in the Consent Gate; this seam only decides
 * whether the DOM adapter may enhance a host stamped after SSR grant.
 */

import { hasConsentGrant } from "../../../../../platform/consent-gate/index.ts";

/** SSR / client marker: host may enhance only when this dataset is `"1"`. */
export const CALENDLY_EMBED_CONSENT_DATASET = "calendlyConsent";

/** Consent Gate purpose for Prenotazione Calendly (+ Stripe bundle). */
export const CALENDLY_CONSENT_PURPOSE = "calendly" as const;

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

/** True when the shared Consent Gate cookie includes the Calendly purpose. */
export function hasCalendlyEmbedConsent(
	cookieValue: string | null | undefined,
): boolean {
	return hasConsentGrant(cookieValue, CALENDLY_CONSENT_PURPOSE);
}
