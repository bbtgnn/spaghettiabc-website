export type StoredReview = {
	/** GBP resource name: accounts/.../locations/.../reviews/... */
	name: string;
	reviewId: string;
	accountId: string;
	locationId: string;
	rating: number;
	/** Display / edited text used on homepage and featured. */
	text: string;
	/** Last-synced Google/mock comment; never overwritten by admin edits. */
	originalText: string;
	/** True when `text` differs from `originalText`. */
	textEdited?: boolean;
	createTime?: string;
	updateTime?: string;
	authorName: string;
	authorPhotoUri?: string;
	/** Optional public Maps / profile URL for the business (not per-review). */
	mapsUri?: string;
	featured: boolean;
	syncedAt: string;
};

export type LocationSummary = {
	accountId: string;
	locationId: string;
	rating?: number;
	userRatingCount?: number;
	googleMapsUri?: string;
};

export type SyncMeta = {
	lastSyncAt?: string;
	lastSyncError?: string | null;
	place?: LocationSummary | null;
	reviewCount?: number;
	/** `mock` when Dev mock sync was used; `live` for Business Profile API. */
	source?: "live" | "mock";
};

export type FeaturedResponse = {
	place: LocationSummary | null;
	reviews: StoredReview[];
};

/**
 * Public `featured` must not expose Google CDN `authorPhotoUri` — the visitor's
 * browser would fetch it and leak their IP (compliance backlog §13 / ADR-0008).
 * Admin `list` keeps the URI for Flavia; media-copy into site storage is deferred
 * until the GBP ≤30-day cache rule is decided.
 */
export function withoutAuthorPhotoUri(review: StoredReview): StoredReview {
	if (review.authorPhotoUri === undefined) return review;
	const { authorPhotoUri: _omit, ...rest } = review;
	return rest;
}

export type ListResponse = {
	place: LocationSummary | null;
	meta: SyncMeta;
	reviews: StoredReview[];
	configured: {
		devMockSync: boolean;
		hasClientId: boolean;
		hasClientSecret: boolean;
		hasRefreshToken: boolean;
		accountId: string | null;
		locationId: string | null;
		mapsUri: string | null;
	};
};

export function reviewStorageId(googleName: string): string {
	return googleName.replace(/\//g, "__");
}

/** Last-synced Google/mock comment; falls back to display text for legacy rows. */
export function originalDisplayText(
	review: Pick<StoredReview, "originalText" | "text">,
): string {
	return review.originalText ?? review.text ?? "";
}

/** Whether display text differs from the synced original (string compare). */
export function isDisplayTextEdited(
	review: Pick<StoredReview, "originalText" | "text">,
): boolean {
	return review.text !== originalDisplayText(review);
}

/** Persist `textEdited` only when true so storage omits the false flag. */
export function textEditedFlag(edited: boolean): true | undefined {
	return edited || undefined;
}

/** Apply admin/display text while preserving original and the edited flag. */
export function withDisplayText(
	existing: StoredReview,
	text: string,
): StoredReview {
	const originalText = originalDisplayText(existing);
	return {
		...existing,
		originalText,
		text,
		textEdited: textEditedFlag(text !== originalText),
	};
}

export function normalizeAccountId(raw: string): string {
	return raw.trim().replace(/^accounts\//, "");
}

export function normalizeLocationId(raw: string): string {
	const trimmed = raw.trim();
	const match = trimmed.match(/locations\/([^/]+)$/);
	if (match) return match[1]!;
	return trimmed.replace(/^locations\//, "");
}

export function locationParent(accountId: string, locationId: string): string {
	return `accounts/${normalizeAccountId(accountId)}/locations/${normalizeLocationId(locationId)}`;
}

const STAR_RATING: Record<string, number> = {
	ONE: 1,
	TWO: 2,
	THREE: 3,
	FOUR: 4,
	FIVE: 5,
};

export function starRatingToNumber(starRating: string | undefined): number {
	if (!starRating) return 0;
	return STAR_RATING[starRating] ?? 0;
}

/** Settings forms may persist booleans as strings/numbers. */
export function isTruthySetting(value: unknown): boolean {
	return value === true || value === "true" || value === 1 || value === "1";
}
