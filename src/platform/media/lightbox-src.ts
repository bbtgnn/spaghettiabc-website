/**
 * Resolve a full-size URL for lightbox from EmDash image / PT shapes.
 * Seed $media rows and resolved field values typically expose `url` or `src`.
 */
type UrlCarrier = {
	url?: string | null;
	src?: string | null;
	id?: string | null;
};

function readUrl(value: unknown): string {
	if (!value || typeof value !== "object") return "";
	const record = value as Record<string, unknown>;
	const direct = record.url ?? record.src;
	if (typeof direct === "string" && direct.trim()) return direct.trim();
	const asset = record.asset;
	if (asset && typeof asset === "object") {
		const fromAsset = (asset as UrlCarrier).url ?? (asset as UrlCarrier).src;
		if (typeof fromAsset === "string" && fromAsset.trim()) return fromAsset.trim();
	}
	return "";
}

export function lightboxSrcFromPtImage(node: unknown): string {
	if (!node || typeof node !== "object") return "";
	const record = node as Record<string, unknown>;
	if (record.asset) {
		const fromAsset = readUrl(record.asset);
		if (fromAsset) return fromAsset;
	}
	return readUrl(record);
}

export function lightboxAltFromPtImage(node: unknown): string {
	if (!node || typeof node !== "object") return "";
	const record = node as Record<string, unknown>;
	if (typeof record.alt === "string" && record.alt.trim()) return record.alt.trim();
	const asset = record.asset;
	if (asset && typeof asset === "object") {
		const alt = (asset as { alt?: string }).alt;
		if (typeof alt === "string" && alt.trim()) return alt.trim();
	}
	return "";
}

export function lightboxSrcFromImageValue(image: unknown): string {
	return readUrl(image);
}

export function lightboxAltFromImageValue(image: unknown): string {
	if (!image || typeof image !== "object") return "";
	const alt = (image as { alt?: string | null }).alt;
	return typeof alt === "string" && alt.trim() ? alt.trim() : "";
}