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
		const image = { id: "hero-1" };
		const logos = [{ logo: { id: "logo-1" }, name: "Partner" }];
		const model = buildHomepage(
			homeSource(
				{
					hero_subtitle: "Lede",
					hero_image: image,
					tour_subtitle: "Tour lede",
					tour_cta_label: "See tours",
					book_title: "The book",
					book_subtitle: "Editions",
					book_cta_label: "Browse",
					training_title: "Training",
					dicono_title: "They say",
					partner_logos: logos,
					newsletter_title: "Newsletter",
					newsletter_email_placeholder: "you@example.com",
					newsletter_button_label: "Join",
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
		assert.equal(model.hero.siteTitle, "Spaghetti ABC");
		assert.equal(model.hero.image, image);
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
		assert.equal(model.newsletter.emailPlaceholder, "you@example.com");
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
