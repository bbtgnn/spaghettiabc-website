/**
 * Modello Scheda Tour: assemble gallery, specs, Prenotazione URL, body, and FAQ
 * from a Tour + Impostazioni sito + locale. The presentation module consumes it;
 * the route loads and does SEO only.
 */
import type { SiteGlobal, Tour } from "../../../../emdash-env";
import {
	uiTerm,
	type Locale,
	type UiKey,
} from "../../../platform/i18n/ui.ts";
import type { ContactGlobalsSource } from "../../contact/index.ts";
import {
	resolveExperienceKind,
	type ExperienceKind,
} from "../experience-kind.ts";

export type { ExperienceKind } from "../experience-kind.ts";

export type SchedaTourSpecKey =
	| "place"
	| "duration"
	| "group"
	| "language"
	| "included"
	| "price";

export type SchedaTourImage = NonNullable<Tour["featured_image"]>;

export type SchedaTourSpec = {
	key: SchedaTourSpecKey;
	term: string;
	value: string;
	edit?: Record<string, unknown>;
};

export type SchedaTourHeroEdit = {
	title?: Record<string, unknown>;
	excerpt?: Record<string, unknown>;
	featured_image?: Record<string, unknown>;
	calendly_url?: Record<string, unknown>;
};

/** Props bag for the Scheda Tour hero | Prenotazione split. Specs own place/price. */
export type SchedaTourHero = {
	title: string;
	slug: string;
	kind: ExperienceKind;
	excerpt?: string;
	galleryImages: SchedaTourImage[];
	specs: SchedaTourSpec[];
	/** Tour kind only; empty = muted empty state (no embed). Ignored when kind is other. */
	calendlyUrl: string;
	locale: Locale;
	edit: SchedaTourHeroEdit;
};

export type SchedaTourContent = {
	value: NonNullable<Tour["content"]>;
	edit: Record<string, unknown>;
};

export type SchedaTourFaqItem = {
	question: string;
	answer: string;
};

export type SchedaTourFaq = {
	items: SchedaTourFaqItem[];
	edit: Record<string, unknown>;
};

export type SchedaTourModel = {
	hero: SchedaTourHero;
	content: SchedaTourContent | null;
	faq: SchedaTourFaq | null;
};

/** Tour entry fields the Modello Scheda Tour reads (data + live-edit bags). */
export type SchedaTourSource = {
	data: Pick<
		Tour,
		| "title"
		| "featured_image"
		| "gallery"
		| "excerpt"
		| "destination"
		| "duration"
		| "group_size"
		| "language"
		| "included"
		| "price"
		| "kind"
		| "calendly_url"
		| "content"
		| "slug"
	>;
	edit: {
		title?: Record<string, unknown>;
		destination?: Record<string, unknown>;
		price?: Record<string, unknown>;
		excerpt?: Record<string, unknown>;
		featured_image?: Record<string, unknown>;
		calendly_url?: Record<string, unknown>;
		duration?: Record<string, unknown>;
		group_size?: Record<string, unknown>;
		language?: Record<string, unknown>;
		included?: Record<string, unknown>;
		content?: Record<string, unknown>;
	};
};

export type SchedaTourGlobalsSource =
	| (NonNullable<ContactGlobalsSource> & {
			data: Pick<SiteGlobal, "calendly_url" | "faq">;
			edit: {
				faq?: Record<string, unknown>;
			};
	  })
	| null
	| undefined;

const SPEC_FIELDS: ReadonlyArray<{
	key: SchedaTourSpecKey;
	dataKey:
		| "destination"
		| "duration"
		| "group_size"
		| "language"
		| "included"
		| "price";
	termKey: UiKey;
}> = [
	{ key: "place", dataKey: "destination", termKey: "specPlace" },
	{ key: "duration", dataKey: "duration", termKey: "specDuration" },
	{ key: "group", dataKey: "group_size", termKey: "specGroup" },
	{ key: "language", dataKey: "language", termKey: "specLanguage" },
	{ key: "included", dataKey: "included", termKey: "specIncluded" },
	{ key: "price", dataKey: "price", termKey: "specPrice" },
];

function buildGalleryImages(tour: SchedaTourSource["data"]): SchedaTourImage[] {
	return [
		...(tour.featured_image ? [tour.featured_image] : []),
		...(tour.gallery ?? [])
			.map((row) => row.image)
			.filter((image): image is SchedaTourImage => Boolean(image)),
	];
}

function buildSpecs(
	tour: SchedaTourSource,
	locale: Locale,
): SchedaTourSpec[] {
	const specs: SchedaTourSpec[] = [];
	for (const field of SPEC_FIELDS) {
		const value = tour.data[field.dataKey];
		if (!value) continue;
		specs.push({
			key: field.key,
			term: uiTerm(locale, field.termKey),
			value,
			edit: tour.edit[field.dataKey],
		});
	}
	return specs;
}

function buildFaq(
	globals: SchedaTourGlobalsSource,
): SchedaTourFaq | null {
	const items = (globals?.data.faq ?? []).filter(
		(row): row is SchedaTourFaqItem =>
			Boolean(row?.question && row?.answer),
	);
	if (items.length === 0) return null;
	return {
		items,
		edit: globals?.edit.faq ?? {},
	};
}

/**
 * Build the Modello Scheda Tour presentation from CMS entries + locale.
 * Side-effect-free: callers fetch entries and render the returned model.
 */
export function buildSchedaTour(
	tour: SchedaTourSource,
	globals: SchedaTourGlobalsSource,
	locale: Locale,
): SchedaTourModel {
	const content = tour.data.content
		? {
				value: tour.data.content,
				edit: tour.edit.content ?? {},
			}
		: null;

	const kind = resolveExperienceKind(tour.data.kind);
	const fromTour =
		typeof tour.data.calendly_url === "string"
			? tour.data.calendly_url.trim()
			: "";
	const fromGlobal =
		typeof globals?.data.calendly_url === "string"
			? globals.data.calendly_url.trim()
			: "";
	const calendlyUrl =
		kind === "tour" ? fromTour || fromGlobal : "";
	const slug =
		typeof tour.data.slug === "string" && tour.data.slug.trim()
			? tour.data.slug.trim()
			: "";

	return {
		hero: {
			title: tour.data.title,
			slug,
			kind,
			excerpt: tour.data.excerpt ?? undefined,
			galleryImages: buildGalleryImages(tour.data),
			specs: buildSpecs(tour, locale),
			calendlyUrl,
			locale,
			edit: {
				title: tour.edit.title,
				excerpt: tour.edit.excerpt,
				featured_image: tour.edit.featured_image,
				calendly_url: tour.edit.calendly_url,
			},
		},
		content,
		faq: buildFaq(globals),
	};
}
