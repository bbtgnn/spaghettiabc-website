import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { FeaturedResponse, StoredReview } from "@spaghettiabc/google-reviews/types";
import { authorInitials, fromPlugin } from "./tour-google-social-proof.ts";

function review(overrides: Partial<StoredReview> = {}): StoredReview {
	return {
		name: "accounts/1/locations/2/reviews/3",
		reviewId: "3",
		accountId: "1",
		locationId: "2",
		rating: 5,
		text: "Ottimo tour",
		originalText: "Ottimo tour",
		authorName: "Maria Rossi",
		authorPhotoUri: "https://lh3.googleusercontent.com/a/leak",
		featured: true,
		syncedAt: "2026-01-01T00:00:00.000Z",
		...overrides,
	};
}

describe("authorInitials", () => {
	it("uses first and last name letters", () => {
		assert.equal(authorInitials("Maria Rossi"), "MR");
	});

	it("uses one letter for a single token", () => {
		assert.equal(authorInitials("Maria"), "M");
	});

	it("falls back when empty", () => {
		assert.equal(authorInitials("   "), "?");
	});
});

describe("fromPlugin", () => {
	it("never forwards Google authorPhotoUri as avatarSrc; supplies initials", () => {
		const payload: FeaturedResponse = {
			place: {
				accountId: "1",
				locationId: "2",
				rating: 4.9,
				userRatingCount: 120,
				googleMapsUri: "https://maps.google.com/?cid=1",
			},
			reviews: [review()],
		};

		const proof = fromPlugin(payload);
		assert.equal(proof.reviews.length, 1);
		assert.equal(proof.reviews[0]!.avatarSrc, null);
		assert.equal(proof.reviews[0]!.avatarInitials, "MR");
		assert.equal(proof.reviews[0]!.author, "Maria Rossi");
		assert.equal(proof.score, 4.9);
		assert.equal(proof.reviewCount, 120);
	});
});
