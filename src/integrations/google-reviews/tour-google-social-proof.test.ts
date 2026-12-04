import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
	FeaturedResponse,
	StoredReview,
} from "@spaghettiabc/google-reviews/types";
import { fromPlugin } from "./tour-google-social-proof.ts";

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

describe("fromPlugin", () => {
	it("maps reviews without forwarding authorPhotoUri", () => {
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
		assert.equal(proof.reviews[0]!.author, "Maria Rossi");
		assert.equal("avatarSrc" in proof.reviews[0]!, false);
		assert.equal(
			JSON.stringify(proof).includes("googleusercontent"),
			false,
		);
		assert.equal(proof.score, 4.9);
		assert.equal(proof.reviewCount, 120);
	});
});
