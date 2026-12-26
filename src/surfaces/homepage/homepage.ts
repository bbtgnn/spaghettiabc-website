/**
 * Modello Homepage: map homepage entry + featured refs + site identity into
 * Sezione inputs and SEO. The route loads and does SEO only; Sezioni render.
 */
import type { Homepage, Review } from "../../../emdash-env";
import { uiTerm, type Locale } from "../../platform/i18n/ui.ts";
import { blogCatalogPath } from "../../platform/public-routes.ts";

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
		| "tour_title"
		| "tour_subtitle"
		| "tour_cta_label"
		| "book_title"
		| "book_subtitle"
		| "book_cta_label"
		| "training_title"
		| "training_subtitle"
		| "training_cta_label"
		| "dicono_title"
		| "dicono_subtitle"
		| "partner_logos"
		| "newsletter_title"
		| "newsletter_subtitle"
		| "newsletter_instagram_label"
		| "newsletter_instagram_subtitle"
		| "newsletter_instagram_url"
		| "newsletter_substack_label"
		| "newsletter_substack_subtitle"
		| "newsletter_substack_url"
		| "newsletter_blog_label"
		| "newsletter_blog_subtitle"
	>;
	edit: {
		hero_title?: Record<string, unknown>;
		hero_subtitle?: Record<string, unknown>;
		tour_title?: Record<string, unknown>;
		tour_subtitle?: Record<string, unknown>;
		tour_cta_label?: Record<string, unknown>;
		book_title?: Record<string, unknown>;
		book_subtitle?: Record<string, unknown>;
		book_cta_label?: Record<string, unknown>;
		training_title?: Record<string, unknown>;
		training_subtitle?: Record<string, unknown>;
		training_cta_label?: Record<string, unknown>;
		dicono_title?: Record<string, unknown>;
		dicono_subtitle?: Record<string, unknown>;
		partner_logos?: Record<string, unknown>;
		newsletter_title?: Record<string, unknown>;
		newsletter_subtitle?: Record<string, unknown>;
		newsletter_instagram_label?: Record<string, unknown>;
		newsletter_instagram_subtitle?: Record<string, unknown>;
		newsletter_substack_label?: Record<string, unknown>;
		newsletter_substack_subtitle?: Record<string, unknown>;
		newsletter_blog_label?: Record<string, unknown>;
		newsletter_blog_subtitle?: Record<string, unknown>;
	};
};

/** Recensione Google entry fields the Modello Homepage reads. */
export type ReviewSource = {
	data: Pick<Review, "author_name" | "text" | "rating" | "review_url">;
	edit: {
		author_name?: Record<string, unknown>;
		text?: Record<string, unknown>;
	};
};

/** Recensioni Google, newest first, and the profile link from Impostazioni sito. */
export type HomepageGoogleSource = {
	reviews: readonly ReviewSource[];
	profileUrl?: string | null;
};

export type HomepageSeo = {
	title: string;
	description: string;
};

export type HomepageHero = {
	title: string;
	subtitle?: string;
	edit: {
		hero_title?: Record<string, unknown>;
		hero_subtitle?: Record<string, unknown>;
	};
};

export type HomepageReview = {
	author: string;
	quote: string;
	rating: number;
	url: string;
	edit: ReviewSource["edit"];
};

/** Punteggio Google, computed from the published Recensioni Google. */
export type HomepageReviewScore = {
	average: number;
	count: number;
	profileUrl: string | null;
};

export type HomepageTourSection<TTour> = {
	title: string;
	subtitle?: string;
	ctaLabel?: string;
	tours: TTour[];
	reviews: HomepageReview[];
	reviewScore: HomepageReviewScore | null;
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
	locale: Locale;
	edit: {
		training_title?: Record<string, unknown>;
		training_subtitle?: Record<string, unknown>;
		training_cta_label?: Record<string, unknown>;
	};
};

export type HomepagePartnerLogo = NonNullable<Homepage["partner_logos"]>[number];

export type HomepageDicono = {
	title?: string;
	subtitle?: string;
	logos: HomepagePartnerLogo[];
	edit: {
		dicono_title?: Record<string, unknown>;
		dicono_subtitle?: Record<string, unknown>;
		partner_logos?: Record<string, unknown>;
	};
};

export type HomepageFollowCard = {
	kind: "instagram" | "newsletter" | "blog";
	label: string;
	subtitle?: string;
	/** External URL, or a site path without its locale prefix. */
	href: string;
	edit: {
		label?: Record<string, unknown>;
		subtitle?: Record<string, unknown>;
	};
};

export type HomepageNewsletter = {
	title?: string;
	subtitle?: string;
	cards: HomepageFollowCard[];
	locale: Locale;
	edit: {
		newsletter_title?: Record<string, unknown>;
		newsletter_subtitle?: Record<string, unknown>;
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
 * Labels fall back to UI copy so a card never disappears over an empty label:
 * new CMS fields start empty on a database that already has content. A card
 * without a URL has nowhere to go, so it is left out.
 */
function buildFollowCards(
	{ data, edit }: HomepageSource,
	locale: Locale,
): HomepageFollowCard[] {
	const cards: HomepageFollowCard[] = [
		{
			kind: "instagram",
			label:
				data.newsletter_instagram_label?.trim() ||
				uiTerm(locale, "followInstagram"),
			subtitle: data.newsletter_instagram_subtitle?.trim(),
			href: data.newsletter_instagram_url?.trim() ?? "",
			edit: {
				label: edit.newsletter_instagram_label,
				subtitle: edit.newsletter_instagram_subtitle,
			},
		},
		{
			kind: "newsletter",
			label:
				data.newsletter_substack_label?.trim() ||
				uiTerm(locale, "followNewsletter"),
			subtitle: data.newsletter_substack_subtitle?.trim(),
			href: data.newsletter_substack_url?.trim() ?? "",
			edit: {
				label: edit.newsletter_substack_label,
				subtitle: edit.newsletter_substack_subtitle,
			},
		},
		{
			kind: "blog",
			label:
				data.newsletter_blog_label?.trim() ||
				uiTerm(locale, "blogCatalogTitle"),
			subtitle: data.newsletter_blog_subtitle?.trim(),
			href: blogCatalogPath(),
			edit: {
				label: edit.newsletter_blog_label,
				subtitle: edit.newsletter_blog_subtitle,
			},
		},
	];
	return cards.filter((card) => card.href);
}

function buildReviewScore({
	reviews,
	profileUrl,
}: HomepageGoogleSource): HomepageReviewScore | null {
	if (reviews.length === 0) return null;
	const total = reviews.reduce((sum, { data }) => sum + data.rating, 0);
	return {
		average: total / reviews.length,
		count: reviews.length,
		profileUrl: profileUrl?.trim() || null,
	};
}

/**
 * Build the Modello Homepage from a CMS entry + featured refs + Recensioni
 * Google + site identity.
 * Side-effect-free: callers fetch entries and render the returned model.
 */
export function buildHomepage<TTour, TBook>(
	home: HomepageSource,
	featuredTours: readonly TTour[],
	featuredBooks: readonly TBook[],
	google: HomepageGoogleSource,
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
			edit: {
				hero_title: home.edit.hero_title,
				hero_subtitle: home.edit.hero_subtitle,
			},
		},
		tour: {
			title: home.data.tour_title,
			subtitle: home.data.tour_subtitle,
			ctaLabel: home.data.tour_cta_label,
			tours: [...featuredTours],
			reviews: google.reviews.map(({ data, edit }) => ({
				author: data.author_name,
				quote: data.text,
				rating: data.rating,
				url: data.review_url,
				edit: { author_name: edit.author_name, text: edit.text },
			})),
			reviewScore: buildReviewScore(google),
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
			locale,
			edit: {
				training_title: home.edit.training_title,
				training_subtitle: home.edit.training_subtitle,
				training_cta_label: home.edit.training_cta_label,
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
			cards: buildFollowCards(home, locale),
			locale,
			edit: {
				newsletter_title: home.edit.newsletter_title,
				newsletter_subtitle: home.edit.newsletter_subtitle,
			},
		},
	};
}
