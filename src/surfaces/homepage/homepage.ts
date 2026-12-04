/**
 * Modello Homepage: map homepage entry + featured refs + site identity into
 * Sezione inputs and SEO. The route loads and does SEO only; Sezioni render.
 */
import type { Homepage } from "../../../emdash-env";
import {
	defaultLocale,
	ui,
	type Locale,
	type UiKey,
} from "../../platform/i18n/ui.ts";

function uiTerm(locale: Locale, key: UiKey): string {
	return ui[locale][key] ?? ui[defaultLocale][key];
}

export type HomepageIdentitySource = {
	siteTitle: string;
	siteTagline: string;
};

/** Homepage entry fields the Modello Homepage reads (data + live-edit bags). */
export type HomepageSource = {
	data: Pick<
		Homepage,
		| "hero_title"
		| "hero_subtitle"
		| "hero_image"
		| "tour_title"
		| "tour_subtitle"
		| "tour_cta_label"
		| "book_title"
		| "book_subtitle"
		| "book_cta_label"
		| "training_title"
		| "training_subtitle"
		| "training_cta_label"
		| "training_image"
		| "dicono_title"
		| "dicono_subtitle"
		| "partner_logos"
		| "newsletter_title"
		| "newsletter_subtitle"
		| "newsletter_email_placeholder"
		| "newsletter_button_label"
	>;
	edit: {
		hero_title?: Record<string, unknown>;
		hero_subtitle?: Record<string, unknown>;
		hero_image?: Record<string, unknown>;
		tour_title?: Record<string, unknown>;
		tour_subtitle?: Record<string, unknown>;
		tour_cta_label?: Record<string, unknown>;
		book_title?: Record<string, unknown>;
		book_subtitle?: Record<string, unknown>;
		book_cta_label?: Record<string, unknown>;
		training_title?: Record<string, unknown>;
		training_subtitle?: Record<string, unknown>;
		training_cta_label?: Record<string, unknown>;
		training_image?: Record<string, unknown>;
		dicono_title?: Record<string, unknown>;
		dicono_subtitle?: Record<string, unknown>;
		partner_logos?: Record<string, unknown>;
		newsletter_title?: Record<string, unknown>;
		newsletter_subtitle?: Record<string, unknown>;
		newsletter_email_placeholder?: Record<string, unknown>;
		newsletter_button_label?: Record<string, unknown>;
	};
};

export type HomepageSeo = {
	title: string;
	description: string;
};

export type HomepageHero = {
	title: string;
	subtitle?: string;
	image?: Homepage["hero_image"];
	tourCtaLabel?: string;
	siteTitle: string;
	locale: Locale;
	edit: {
		hero_title?: Record<string, unknown>;
		hero_subtitle?: Record<string, unknown>;
		hero_image?: Record<string, unknown>;
		tour_cta_label?: Record<string, unknown>;
	};
};

export type HomepageTourSection<TTour> = {
	title: string;
	subtitle?: string;
	ctaLabel?: string;
	tours: TTour[];
	locale: Locale;
	edit: {
		tour_title?: Record<string, unknown>;
		tour_subtitle?: Record<string, unknown>;
		tour_cta_label?: Record<string, unknown>;
	};
};

export type HomepageLibroSection<TBook> = {
	title?: string;
	subtitle?: string;
	ctaLabel: string;
	books: TBook[];
	locale: Locale;
	edit: {
		book_title?: Record<string, unknown>;
		book_subtitle?: Record<string, unknown>;
		book_cta_label?: Record<string, unknown>;
	};
};

export type HomepageFormazione = {
	title?: string;
	subtitle?: string;
	ctaLabel?: string;
	image?: Homepage["training_image"];
	locale: Locale;
	edit: {
		training_title?: Record<string, unknown>;
		training_subtitle?: Record<string, unknown>;
		training_cta_label?: Record<string, unknown>;
		training_image?: Record<string, unknown>;
	};
};

export type HomepageDicono = {
	title?: string;
	subtitle?: string;
	logos: NonNullable<Homepage["partner_logos"]>;
	edit: {
		dicono_title?: Record<string, unknown>;
		dicono_subtitle?: Record<string, unknown>;
		partner_logos?: Record<string, unknown>;
	};
};

export type HomepageNewsletter = {
	title?: string;
	subtitle?: string;
	emailPlaceholder?: string;
	buttonLabel?: string;
	locale: Locale;
	edit: {
		newsletter_title?: Record<string, unknown>;
		newsletter_subtitle?: Record<string, unknown>;
		newsletter_email_placeholder?: Record<string, unknown>;
		newsletter_button_label?: Record<string, unknown>;
	};
};

export type HomepageModel<TTour = unknown, TBook = unknown> = {
	seo: HomepageSeo;
	hero: HomepageHero;
	tour: HomepageTourSection<TTour>;
	libro: HomepageLibroSection<TBook>;
	formazione: HomepageFormazione;
	dicono: HomepageDicono;
	newsletter: HomepageNewsletter;
};

/**
 * Build the Modello Homepage from a CMS entry + featured refs + site identity.
 * Side-effect-free: callers fetch entries and render the returned model.
 */
export function buildHomepage<TTour, TBook>(
	home: HomepageSource,
	featuredTours: readonly TTour[],
	featuredBooks: readonly TBook[],
	locale: Locale,
	identity: HomepageIdentitySource,
): HomepageModel<TTour, TBook> {
	const bookCtaLabel =
		home.data.book_cta_label?.trim() || uiTerm(locale, "tourDiscover");

	return {
		seo: {
			title: home.data.hero_title || identity.siteTitle,
			description: home.data.hero_subtitle || identity.siteTagline,
		},
		hero: {
			title: home.data.hero_title,
			subtitle: home.data.hero_subtitle,
			image: home.data.hero_image,
			tourCtaLabel: home.data.tour_cta_label,
			siteTitle: identity.siteTitle,
			locale,
			edit: {
				hero_title: home.edit.hero_title,
				hero_subtitle: home.edit.hero_subtitle,
				hero_image: home.edit.hero_image,
				tour_cta_label: home.edit.tour_cta_label,
			},
		},
		tour: {
			title: home.data.tour_title,
			subtitle: home.data.tour_subtitle,
			ctaLabel: home.data.tour_cta_label,
			tours: [...featuredTours],
			locale,
			edit: {
				tour_title: home.edit.tour_title,
				tour_subtitle: home.edit.tour_subtitle,
				tour_cta_label: home.edit.tour_cta_label,
			},
		},
		libro: {
			title: home.data.book_title,
			subtitle: home.data.book_subtitle,
			ctaLabel: bookCtaLabel,
			books: [...featuredBooks],
			locale,
			edit: {
				book_title: home.edit.book_title,
				book_subtitle: home.edit.book_subtitle,
				book_cta_label: home.edit.book_cta_label,
			},
		},
		formazione: {
			title: home.data.training_title,
			subtitle: home.data.training_subtitle,
			ctaLabel: home.data.training_cta_label,
			image: home.data.training_image,
			locale,
			edit: {
				training_title: home.edit.training_title,
				training_subtitle: home.edit.training_subtitle,
				training_cta_label: home.edit.training_cta_label,
				training_image: home.edit.training_image,
			},
		},
		dicono: {
			title: home.data.dicono_title,
			subtitle: home.data.dicono_subtitle,
			logos: home.data.partner_logos ?? [],
			edit: {
				dicono_title: home.edit.dicono_title,
				dicono_subtitle: home.edit.dicono_subtitle,
				partner_logos: home.edit.partner_logos,
			},
		},
		newsletter: {
			title: home.data.newsletter_title,
			subtitle: home.data.newsletter_subtitle,
			emailPlaceholder: home.data.newsletter_email_placeholder,
			buttonLabel: home.data.newsletter_button_label,
			locale,
			edit: {
				newsletter_title: home.edit.newsletter_title,
				newsletter_subtitle: home.edit.newsletter_subtitle,
				newsletter_email_placeholder:
					home.edit.newsletter_email_placeholder,
				newsletter_button_label: home.edit.newsletter_button_label,
			},
		},
	};
}
