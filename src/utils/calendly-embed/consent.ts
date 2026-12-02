/**
 * Boot consent for Prenotazione Calendly enhancement.
 * Phase/height stay pure; whether widget boot may run is an adapter at this seam.
 *
 * ADR-0005 still loads the embed until the consent-gated rewrite ships
 * (docs/compliance/website-backlog.md §7). Production uses always-allow;
 * a gated adapter plugs in here without reopening the phase machine.
 */

export type CalendlyEmbedBootConsent = {
	/** True → DOM adapter may enhance this host (widget + phase). */
	mayEnhance(host: HTMLElement): boolean;
};

/** Current ADR-0005 behaviour: enhance every host immediately. */
export const alwaysAllowCalendlyEmbedBoot: CalendlyEmbedBootConsent = {
	mayEnhance: () => true,
};
