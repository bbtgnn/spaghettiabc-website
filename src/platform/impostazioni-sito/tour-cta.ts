/**
 * Tailored-experience CTA card from Impostazioni sito (site_globals).
 * Title and button label are CMS-editable; illustration is a fixed asset (ragazza-pomodori).
 */
import type { SiteGlobal } from "../../../emdash-env";

export type TourCtaCard = {
	title: string;
	buttonLabel?: string;
	edit?: {
		tour_cta_title?: Record<string, unknown>;
		tour_cta_button_label?: Record<string, unknown>;
	};
};

export type TourCtaSource = {
	data: Pick<SiteGlobal, "tour_cta_title" | "tour_cta_button_label">;
	edit?: {
		tour_cta_title?: Record<string, unknown>;
		tour_cta_button_label?: Record<string, unknown>;
	};
};

/** Omit when title is blank — teaser then shows no CTA card. */
export function resolveTourCtaCard(
	source: TourCtaSource | null | undefined,
): TourCtaCard | undefined {
	if (!source) return undefined;
	const title = source.data.tour_cta_title?.trim();
	if (!title) return undefined;
	const buttonLabel = source.data.tour_cta_button_label?.trim();
	return {
		title,
		...(buttonLabel ? { buttonLabel } : {}),
		edit: {
			tour_cta_title: source.edit?.tour_cta_title,
			tour_cta_button_label: source.edit?.tour_cta_button_label,
		},
	};
}
