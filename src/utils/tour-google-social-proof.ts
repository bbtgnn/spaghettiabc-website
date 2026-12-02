import type { FeaturedResponse } from "@spaghettiabc/google-reviews/types";
import {
	getPublicPluginApiRouteHandler,
	type PublicPluginRuntimeLocals,
} from "emdash/plugin-utils";

export type TourGoogleReview = {
	author: string;
	quote: string;
	rating: number;
	reviewUrl?: string | null;
	/**
	 * First-party avatar URL only. Never a Google CDN / remote `authorPhotoUri`
	 * (visitor IP must not hit Google — compliance backlog §13 / ADR-0008).
	 */
	avatarSrc?: string | null;
	/** Initials when there is no first-party avatar. */
	avatarInitials?: string | null;
};

/**
 * Everything Sezione Tour needs for Recensioni Google + Punteggio Google.
 * Plugin `featured` only — empty proof when the route fails or is unavailable.
 */
export type TourGoogleSocialProof = {
	score: number;
	reviewCount: number;
	profileUrl: string | null;
	reviews: TourGoogleReview[];
};

export const EMPTY_TOUR_GOOGLE_SOCIAL_PROOF: TourGoogleSocialProof = {
	score: 0,
	reviewCount: 0,
	profileUrl: null,
	reviews: [],
};

/** Initials for the review rail when no first-party photo is available. */
export function authorInitials(author: string): string {
	const parts = author.trim().split(/\s+/).filter(Boolean);
	if (parts.length === 0) return "?";
	const first = parts[0]!;
	const firstLetter = Array.from(first)[0];
	if (!firstLetter) return "?";
	if (parts.length === 1) return firstLetter.toUpperCase();
	const lastLetter = Array.from(parts[parts.length - 1]!)[0];
	if (!lastLetter) return firstLetter.toUpperCase();
	return (firstLetter + lastLetter).toUpperCase();
}

function isFeaturedResponse(data: unknown): data is FeaturedResponse {
	if (!data || typeof data !== "object") return false;
	return "place" in data && Array.isArray((data as FeaturedResponse).reviews);
}

export function fromPlugin(payload: FeaturedResponse): TourGoogleSocialProof {
	const place = payload.place ?? null;
	const profileUrl = place?.googleMapsUri ?? null;

	return {
		score: typeof place?.rating === "number" ? place.rating : 0,
		reviewCount:
			typeof place?.userRatingCount === "number" ? place.userRatingCount : 0,
		profileUrl,
		reviews: payload.reviews.map((review) => {
			const author = review.authorName;
			return {
				author,
				quote: review.text?.trim() || "",
				rating: Number(review.rating) || 5,
				reviewUrl: review.mapsUri ?? profileUrl,
				// Media-copy into site storage is deferred (GBP ≤30-day cache).
				// Never forward authorPhotoUri even if a caller forgot to strip it.
				avatarSrc: null,
				avatarInitials: authorInitials(author),
			};
		}),
	};
}

/**
 * Resolve Tour Google social proof for the current request from the plugin
 * `featured` route only (ADR-0008).
 */
export async function getTourGoogleSocialProof(
	locals: PublicPluginRuntimeLocals | null | undefined,
	request: Request,
): Promise<TourGoogleSocialProof> {
	const pluginApi = getPublicPluginApiRouteHandler(locals);
	if (!pluginApi) return EMPTY_TOUR_GOOGLE_SOCIAL_PROOF;

	const featured = await pluginApi("google-reviews", "GET", "featured", request);
	if (!featured.success || !isFeaturedResponse(featured.data)) {
		return EMPTY_TOUR_GOOGLE_SOCIAL_PROOF;
	}

	return fromPlugin(featured.data);
}
