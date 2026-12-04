/**
 * Modello Scheda Edizione: assemble title parts, buy CTA, cover, and body
 * from an Edizione + locale. The presentation module consumes it; the route
 * loads and does SEO only. Title "Work – Edition" parsing is shared with
 * Sezione Libro via parseEdizioneTitle.
 */
import type { Libri } from "../../../emdash-env";
import {
	defaultLocale,
	ui,
	type Locale,
	type UiKey,
} from "../../platform/i18n/ui.ts";

/** CMS titles encode work + Edizione as "Work – Edition". */
export const EDIZIONE_TITLE_SEP = " – ";

export type EdizioneTitleParts = {
	work: string;
	/** Empty when the title has no separator. */
	edition: string;
};

/**
 * Split an Edizione CMS title into work + edition label.
 * Shared by Scheda Edizione and Sezione Libro teasers.
 */
export function parseEdizioneTitle(title: string): EdizioneTitleParts {
	const [work = "", ...editionParts] = title.split(EDIZIONE_TITLE_SEP);
	return {
		work,
		edition: editionParts.join(EDIZIONE_TITLE_SEP),
	};
}

function uiTerm(locale: Locale, key: UiKey): string {
	return ui[locale][key] ?? ui[defaultLocale][key];
}

export type SchedaEdizioneCover = NonNullable<Libri["cover"]>;

export type SchedaEdizioneTitle = EdizioneTitleParts & {
	edit: Record<string, unknown>;
};

export type SchedaEdizioneSubtitle = {
	value: string;
	edit: Record<string, unknown>;
};

export type SchedaEdizioneCoverBlock = {
	image: SchedaEdizioneCover;
	edit: Record<string, unknown>;
};

export type SchedaEdizioneBuy = {
	url: string;
	label: string;
	editUrl: Record<string, unknown>;
	editLabel: Record<string, unknown>;
};

export type SchedaEdizioneBody = {
	value: NonNullable<Libri["composed_body"]>;
	edit: Record<string, unknown>;
};

export type SchedaEdizioneBack = {
	href: string;
	label: string;
	ariaLabel: string;
};

export type SchedaEdizioneModel = {
	locale: Locale;
	back: SchedaEdizioneBack;
	title: SchedaEdizioneTitle;
	subtitle: SchedaEdizioneSubtitle | null;
	cover: SchedaEdizioneCoverBlock | null;
	buy: SchedaEdizioneBuy | null;
	body: SchedaEdizioneBody | null;
};

/** Edizione entry fields the Modello Scheda Edizione reads (data + live-edit bags). */
export type SchedaEdizioneSource = {
	data: Pick<
		Libri,
		| "title"
		| "subtitle"
		| "cover"
		| "buy_url"
		| "buy_label"
		| "composed_body"
	>;
	edit: {
		title?: Record<string, unknown>;
		subtitle?: Record<string, unknown>;
		cover?: Record<string, unknown>;
		buy_url?: Record<string, unknown>;
		buy_label?: Record<string, unknown>;
		composed_body?: Record<string, unknown>;
	};
};

function buildBuy(
	edition: SchedaEdizioneSource,
	locale: Locale,
): SchedaEdizioneBuy | null {
	const url = edition.data.buy_url?.trim();
	if (!url) return null;
	const label =
		edition.data.buy_label?.trim() || uiTerm(locale, "libroBuyDefault");
	return {
		url,
		label,
		editUrl: edition.edit.buy_url ?? {},
		editLabel: edition.edit.buy_label ?? {},
	};
}

/**
 * Build the Modello Scheda Edizione from a CMS Edizione + locale + Sezione Libro href.
 * Side-effect-free: callers fetch the entry and render the returned model.
 */
export function buildSchedaEdizione(
	edition: SchedaEdizioneSource,
	locale: Locale,
	libroSectionHref: string,
): SchedaEdizioneModel {
	const titleParts = parseEdizioneTitle(edition.data.title);
	const subtitle = edition.data.subtitle
		? {
				value: edition.data.subtitle,
				edit: edition.edit.subtitle ?? {},
			}
		: null;
	const cover = edition.data.cover
		? {
				image: edition.data.cover,
				edit: edition.edit.cover ?? {},
			}
		: null;
	const body = edition.data.composed_body?.length
		? {
				value: edition.data.composed_body,
				edit: edition.edit.composed_body ?? {},
			}
		: null;

	return {
		locale,
		back: {
			href: libroSectionHref,
			label: uiTerm(locale, "libroHomeLink"),
			ariaLabel: uiTerm(locale, "libroBackHome"),
		},
		title: {
			...titleParts,
			edit: edition.edit.title ?? {},
		},
		subtitle,
		cover,
		buy: buildBuy(edition, locale),
		body,
	};
}
