/** Which Schede Ricetta to suggest. Free of `emdash` so node:test can run it. */

export const RELATED_RICETTE_COUNT = 3;

type RankableRicetta = { id: string; data: { id: string } };

/**
 * Up to {@link RELATED_RICETTE_COUNT} recipes other than the current one: those
 * sharing the most categories first (ties by slug), then `recent` in its own order.
 *
 * @param byTerm one list of recipes per category of the current recipe
 */
export function rankRelatedRicette<Entry extends RankableRicetta>(
	currentId: string,
	byTerm: readonly (readonly Entry[])[],
	recent: readonly Entry[] = [],
): Entry[] {
	const scores = new Map<string, { entry: Entry; score: number }>();
	for (const entry of byTerm.flat()) {
		const score = (scores.get(entry.data.id)?.score ?? 0) + 1;
		scores.set(entry.data.id, { entry, score });
	}

	const ranked = [...scores.values()]
		.sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id))
		.map(({ entry }) => entry);
	const fill = recent.filter((entry) => !scores.has(entry.data.id));

	return [...ranked, ...fill]
		.filter((entry) => entry.data.id !== currentId)
		.slice(0, RELATED_RICETTE_COUNT);
}
