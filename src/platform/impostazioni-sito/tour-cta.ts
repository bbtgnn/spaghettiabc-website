/**
 * Tailored-experience CTA card from Impostazioni sito (site_globals).
 * Title is CMS-editable; illustration is a fixed asset (ragazza-pomodori).
 */
import type { SiteGlobal } from "../../../emdash-env";

export type TourCtaCard = {
	title: string;
	edit?: {
		tour_cta_title?: Record<string, unknown>;
	};
};

export type TourCtaSource = {
	data: Pick<SiteGlobal, "tour_cta_title">;
	edit?: {
		tour_cta_title?: Record<string, unknown>;
	};
};

/** Omit when title is blank — teaser then shows no CTA card. */
export function resolveTourCtaCard(
	source: TourCtaSource | null | undefined,
): TourCtaCard | undefined {
	if (!source) return undefined;
	const title = source.data.tour_cta_title?.trim();
	if (!title) return undefined;
	return {
		title,
		edit: {
			tour_cta_title: source.edit?.tour_cta_title,
		},
	};
}
