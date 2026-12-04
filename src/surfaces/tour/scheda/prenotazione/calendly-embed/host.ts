/**
 * Resolve which Prenotazione embed host owns a Calendly postMessage.
 * Pure over a host→frameWindow list so the DOM adapter stays host-scoped.
 */

export type CalendlyEmbedHostFrame = {
	host: HTMLElement;
	frameWindow: Window | null;
};

/**
 * Match MessageEvent.source to the iframe that posted it.
 * Returns null when the source is unknown (cross-host fan-out must not happen).
 */
export function resolveCalendlyEmbedHost(
	hosts: readonly CalendlyEmbedHostFrame[],
	source: MessageEventSource | null,
): HTMLElement | null {
	if (source == null) return null;
	for (const { host, frameWindow } of hosts) {
		if (frameWindow != null && frameWindow === source) return host;
	}
	return null;
}
