import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { withoutAuthorPhotoUri, type StoredReview } from "./types.ts";

function review(overrides: Partial<StoredReview> = {}): StoredReview {
	return {
		name: "accounts/1/locations/2/reviews/3",
		reviewId: "3",
		accountId: "1",
		locationId: "2",
		rating: 5,
		text: "Ottimo",
		originalText: "Ottimo",
		authorName: "Maria Rossi",
		authorPhotoUri: "https://lh3.googleusercontent.com/a/leak",
		featured: true,
		syncedAt: "2026-01-01T00:00:00.000Z",
		...overrides,
	};
}

describe("withoutAuthorPhotoUri", () => {
	it("strips authorPhotoUri for public featured payloads", () => {
		const publicReview = withoutAuthorPhotoUri(review());
		assert.equal("authorPhotoUri" in publicReview, false);
		assert.equal(publicReview.authorName, "Maria Rossi");
	});

	it("returns the same object when no photo URI is present", () => {
		const input = review({ authorPhotoUri: undefined });
		assert.equal(withoutAuthorPhotoUri(input), input);
	});
});
