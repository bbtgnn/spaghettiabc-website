// Backfill for 0014_tours-admin-labels-and-kind-backfill: fill empty tours.kind with "tour".
// Entries that already have "tour" or "other" are left alone (idempotent skip when target is set).

/** @param {unknown} value the entry's `kind` value  @param {Record<string, unknown>} _entry the entry's data  @returns {unknown} the new `kind` value */
export function transform(value, _entry) {
	if (value === "other" || value === "tour") return value;
	return "tour";
}
