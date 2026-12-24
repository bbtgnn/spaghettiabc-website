import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { rankRelatedRicette } from "./rank-related.ts";

const recipe = (slug: string) => ({ id: slug, data: { id: `db-${slug}` } });
const slugs = (entries: { id: string }[]) => entries.map(({ id }) => id);

const [current, agnolotti, bagna, carbonara, dolce] = [
	"current",
	"agnolotti",
	"bagna",
	"carbonara",
	"dolce",
].map(recipe);

describe("rankRelatedRicette", () => {
	it("puts recipes sharing more categories first", () => {
		const related = rankRelatedRicette("db-current", [
			[agnolotti, dolce],
			[carbonara, dolce],
			[carbonara, dolce],
		]);
		assert.deepEqual(slugs(related), ["dolce", "carbonara", "agnolotti"]);
	});

	it("breaks ties by slug, whatever order the queries return", () => {
		const related = rankRelatedRicette("db-current", [
			[dolce, carbonara],
			[bagna, agnolotti],
		]);
		assert.deepEqual(slugs(related), ["agnolotti", "bagna", "carbonara"]);
	});

	it("never suggests the current recipe", () => {
		const related = rankRelatedRicette(
			"db-current",
			[[current, agnolotti], [current]],
			[current, bagna],
		);
		assert.deepEqual(slugs(related), ["agnolotti", "bagna"]);
	});

	it("fills from recent recipes in their order, without repeats", () => {
		const related = rankRelatedRicette(
			"db-current",
			[[carbonara]],
			[dolce, carbonara, bagna, agnolotti],
		);
		assert.deepEqual(slugs(related), ["carbonara", "dolce", "bagna"]);
	});

	it("uses recent recipes alone when the recipe has no category", () => {
		const related = rankRelatedRicette(
			"db-current",
			[],
			[dolce, current, bagna, agnolotti],
		);
		assert.deepEqual(slugs(related), ["dolce", "bagna", "agnolotti"]);
	});

	it("returns fewer when the catalog is too small", () => {
		assert.deepEqual(rankRelatedRicette("db-current", [[current]], [current]), []);
	});
});
