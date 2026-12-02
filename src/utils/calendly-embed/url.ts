/**
 * Pure Calendly embed URL decoration for Prenotazione.
 * Callers supply colors/label; DOM/CSS reading stays in adapters.
 */

/** SSR / no-live-token fallbacks — hex without #. */
export const CALENDLY_FALLBACK_TEXT_COLOR = "101010";
export const CALENDLY_FALLBACK_PRIMARY_COLOR = "c43c2c";

export type CalendlyEmbedUrlOptions = {
	primaryColor: string;
	textColor: string;
	/** When set, writes `button_text` (SSR). Live color refresh omits it. */
	buttonText?: string;
};

/**
 * Apply hide-chrome flags and theme params Calendly’s embed docs accept.
 * Invalid `raw` is returned unchanged.
 */
export function buildCalendlyEmbedUrl(
	raw: string,
	options: CalendlyEmbedUrlOptions,
): string {
	try {
		const parsed = new URL(raw);
		parsed.searchParams.set("hide_event_type_details", "1");
		parsed.searchParams.set("hide_landing_page_details", "1");
		parsed.searchParams.set("hide_gdpr_banner", "1");
		parsed.searchParams.set("text_color", options.textColor);
		parsed.searchParams.set("primary_color", options.primaryColor);
		if (options.buttonText != null) {
			parsed.searchParams.set("button_text", options.buttonText);
		}
		return parsed.toString();
	} catch {
		return raw;
	}
}

/** CSS color → Calendly hex (no #). Supports #rgb / #rrggbb / rgb[a](). */
export function cssColorToCalendlyHex(raw: string, fallback: string): string {
	const value = raw.trim();
	if (!value) return fallback;

	const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
	if (hex) {
		const body = hex[1];
		if (body.length === 3) {
			return body
				.split("")
				.map((ch) => `${ch}${ch}`)
				.join("")
				.toLowerCase();
		}
		return body.toLowerCase();
	}

	const rgb = value.match(
		/^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)/i,
	);
	if (rgb) {
		const toHex = (n: string) =>
			Math.max(0, Math.min(255, Math.round(Number(n))))
				.toString(16)
				.padStart(2, "0");
		return `${toHex(rgb[1])}${toHex(rgb[2])}${toHex(rgb[3])}`;
	}

	return fallback;
}
