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
					newsletter_instagram_label: "Instagram",
					newsletter_instagram_subtitle: "Kitchens, markets, and daily life",
					newsletter_instagram_url: "https://www.instagram.com/spaghettiabc/",
					newsletter_substack_label: "Newsletter",
					newsletter_substack_subtitle: "Seasonal recipes in your inbox",
					newsletter_substack_url: "https://spaghettiabc.substack.com/",
					newsletter_blog_label: "Blog",
					newsletter_blog_subtitle: "Stories from Puglia",
				},
				{
					hero_title: { "data-edit": "hero_title" },
					book_cta_label: { "data-edit": "book_cta_label" },
					partner_logos: { "data-edit": "partner_logos" },
				},
			),
			tours,
			books,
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
		assert.equal(model.newsletter.instagramLabel, "Instagram");
		assert.equal(
			model.newsletter.instagramSubtitle,
			"Kitchens, markets, and daily life",
		);
		assert.equal(
			model.newsletter.substackUrl,
			"https://spaghettiabc.substack.com/",
		);
		assert.equal(model.newsletter.blogLabel, "Blog");
		assert.equal(model.newsletter.blogSubtitle, "Stories from Puglia");
		assert.equal(model.newsletter.locale, "en");
	});

	it("defaults book CTA and SEO fallbacks; empty logos become []", () => {
		const en = buildHomepage(homeSource(), [], [], "en", identity);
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
			"it",
			identity,
		);
		assert.equal(it.libro.ctaLabel, "Scopri");
	});

	it("falls back SEO title to site identity when hero_title is empty", () => {
		const model = buildHomepage(
			homeSource({ hero_title: "" }),
			[],
			[],
			"en",
			identity,
		);
		assert.equal(model.seo.title, "Spaghetti ABC");
		assert.equal(model.hero.title, "");
	});
});
