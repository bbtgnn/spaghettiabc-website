import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildHomepage,
	type HomepageIdentitySource,
	type HomepageSource,
} from "./homepage.ts";

const identity: HomepageIdentitySource = {
	siteTitle: "Spaghetti ABC",
	siteTagline: "Food tours in Puglia",
};

function homeSource(
	overrides: Partial<HomepageSource["data"]> = {},
	edit: HomepageSource["edit"] = {},
): HomepageSource {
	return {
		data: {
			hero_title: "Welcome",
			tour_title: "Tours",
			...overrides,
		},
		edit,
	};
}

const noGoogle = { reviews: [] };

describe("buildHomepage", () => {
	it("maps sections, SEO, and pass-through featured refs", () => {
		const tours = [{ id: "t1" }];
		const books = [{ id: "b1" }];
		const logos = [{ logo: { id: "logo-1" }, name: "Partner" }];
		const model = buildHomepage(
			homeSource(
				{
					hero_subtitle: "Lede",
					tour_subtitle: "Tour lede",
					tour_cta_label: "See tours",
					book_title: "The book",
					book_subtitle: "Editions",
					book_cta_label: "Browse",
					training_title: "Training",
					dicono_title: "They say",
					partner_logos: logos,
					newsletter_title: "The story continues",
					newsletter_instagram_label: "Follow on Instagram",
					newsletter_instagram_subtitle: "Kitchens, markets, and daily life",
					newsletter_instagram_url: "https://www.instagram.com/spaghettiabc/",
					newsletter_substack_label: "Letters",
					newsletter_substack_subtitle: "Seasonal recipes in your inbox",
					newsletter_substack_url: "https://spaghettiabc.substack.com/",
					newsletter_blog_label: "Journal",
					newsletter_blog_subtitle: "Stories from Puglia",
				},
				{
					hero_title: { "data-edit": "hero_title" },
					book_cta_label: { "data-edit": "book_cta_label" },
					partner_logos: { "data-edit": "partner_logos" },
					newsletter_instagram_label: {
						"data-edit": "newsletter_instagram_label",
					},
				},
			),
			tours,
			books,
			noGoogle,
			"en",
			identity,
		);

		assert.deepEqual(model.seo, {
			title: "Welcome",
			description: "Lede",
		});
		assert.equal(model.hero.title, "Welcome");
		assert.equal(model.hero.subtitle, "Lede");
		assert.deepEqual(model.hero.edit.hero_title, {
			"data-edit": "hero_title",
		});
		assert.deepEqual(model.tour.tours, tours);
		assert.equal(model.tour.ctaLabel, "See tours");
		assert.deepEqual(model.libro.books, books);
		assert.equal(model.libro.ctaLabel, "Browse");
		assert.deepEqual(model.libro.edit.book_cta_label, {
			"data-edit": "book_cta_label",
		});
		assert.equal(model.formazione.title, "Training");
		assert.deepEqual(model.dicono.logos, logos);
		assert.deepEqual(model.dicono.edit.partner_logos, {
			"data-edit": "partner_logos",
		});
		assert.deepEqual(
			model.newsletter.cards.map(({ kind, label, subtitle, href }) => ({
				kind,
				label,
				subtitle,
				href,
			})),
			[
				{
					kind: "instagram",
					label: "Follow on Instagram",
					subtitle: "Kitchens, markets, and daily life",
					href: "https://www.instagram.com/spaghettiabc/",
				},
				{
					kind: "newsletter",
					label: "Letters",
					subtitle: "Seasonal recipes in your inbox",
					href: "https://spaghettiabc.substack.com/",
				},
				{
					kind: "blog",
					label: "Journal",
					subtitle: "Stories from Puglia",
					href: "blog",
				},
			],
		);
		assert.deepEqual(model.newsletter.cards[0]?.edit.label, {
			"data-edit": "newsletter_instagram_label",
		});
		assert.equal(model.newsletter.locale, "en");
	});

	it("shows Recensioni Google in Sezione Tour, in the order given", () => {
		const review = (author_name: string, rating: number) => ({
			data: {
				author_name,
				text: `Quote by ${author_name}`,
				rating,
				review_url: `https://maps.app.goo.gl/${author_name}`,
			},
			edit: { text: { "data-edit": author_name } },
		});
		const { tour } = buildHomepage(
			homeSource(),
			[],
			[],
			{
				reviews: [review("Ada", 5), review("Bo", 4)],
				profileUrl: " https://maps.app.goo.gl/profile ",
			},
			"en",
			identity,
		);
		assert.deepEqual(
			tour.reviews.map(({ author, quote, rating, url }) => ({
				author,
				quote,
				rating,
				url,
			})),
			[
				{
					author: "Ada",
					quote: "Quote by Ada",
					rating: 5,
					url: "https://maps.app.goo.gl/Ada",
				},
				{
					author: "Bo",
					quote: "Quote by Bo",
					rating: 4,
					url: "https://maps.app.goo.gl/Bo",
				},
			],
		);
		assert.deepEqual(tour.reviews[0]?.edit.text, { "data-edit": "Ada" });
		assert.deepEqual(tour.reviewScore, {
			average: 4.5,
			count: 2,
			profileUrl: "https://maps.app.goo.gl/profile",
		});
	});

	it("keeps Punteggio Google without a link when the setting is empty", () => {
		const source = {
			data: {
				author_name: "Ada",
				text: "Quote",
				rating: 5,
				review_url: "https://maps.app.goo.gl/ada",
			},
			edit: {},
		};
		const { tour } = buildHomepage(
			homeSource(),
			[],
			[],
			{ reviews: [source], profileUrl: "  " },
			"en",
			identity,
		);
		assert.deepEqual(tour.reviewScore, {
			average: 5,
			count: 1,
			profileUrl: null,
		});
	});

	it("has no Punteggio Google without Recensioni Google", () => {
		const { tour } = buildHomepage(homeSource(), [], [], noGoogle, "en", identity);
		assert.equal(tour.reviewScore, null);
	});

	it("defaults book CTA and SEO fallbacks; empty logos become []", () => {
		const en = buildHomepage(homeSource(), [], [], noGoogle, "en", identity);
		assert.equal(en.libro.ctaLabel, "Discover");
		assert.deepEqual(en.seo, {
			title: "Welcome",
			description: "Food tours in Puglia",
		});
		assert.deepEqual(en.dicono.logos, []);

		const it = buildHomepage(
			homeSource({ book_cta_label: "   " }),
			[],
			[],
			noGoogle,
			"it",
			identity,
		);
		assert.equal(it.libro.ctaLabel, "Scopri");
	});

	it("keeps only the Blog card while the follow fields are empty", () => {
		const { cards } = buildHomepage(homeSource(), [], [], noGoogle, "en", identity)
			.newsletter;
		assert.deepEqual(
			cards.map(({ kind, label, href }) => ({ kind, label, href })),
			[{ kind: "blog", label: "Blog", href: "blog" }],
		);
	});

	it("falls back to UI labels when only the URLs are set", () => {
		const { cards } = buildHomepage(
			homeSource({
				newsletter_instagram_label: "  ",
				newsletter_instagram_url: "https://www.instagram.com/spaghettiabc/",
				newsletter_substack_url: "https://spaghettiabc.substack.com/",
			}),
			[],
			[],
			noGoogle,
			"en",
			identity,
		).newsletter;
		assert.deepEqual(
			cards.map((card) => card.label),
			["Instagram", "Newsletter", "Blog"],
		);
	});

	it("falls back SEO title to site identity when hero_title is empty", () => {
		const model = buildHomepage(
			homeSource({ hero_title: "" }),
			[],
			[],
			noGoogle,
			"en",
			identity,
		);
		assert.equal(model.seo.title, "Spaghetti ABC");
		assert.equal(model.hero.title, "");
	});
});
