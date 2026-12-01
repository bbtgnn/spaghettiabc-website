// Backfill for 0004_editorial-page-blocks: libri.content -> libri.composed_body
// Pure and deterministic: no I/O, no Date.now(), no Math.random().
/** @param {unknown} value the entry's `content` value  @param {Record<string, unknown>} entry the entry's data  @returns {unknown} the new `composed_body` value */
export function transform(value, entry) {
	if (value == null) return [];
	if (!Array.isArray(value) || value.length === 0) return [];
	const slug = typeof entry?.slug === "string" ? entry.slug : "libro";
	const locale = typeof entry?.locale === "string" ? entry.locale : "en";
	return [
		{
			_type: "editorial_prose",
			_version: 1,
			_key: `${slug}-${locale}-prose`,
			body: value,
		},
	];
}