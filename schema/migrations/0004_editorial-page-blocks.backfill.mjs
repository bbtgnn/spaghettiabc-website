// Backfill for 0004_editorial-page-blocks: libri.content -> libri.composed_body
// Formazione cutover (training → pages) runs from beforeDeleteCollection below.

import { listEntries } from "../../scripts/schema/lib/backfill.mjs";

const enc = encodeURIComponent;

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

function trainingToBlocks(data, locale) {
	const heading = typeof data?.title === "string" ? data.title : "Formazione";
	const bodyParts = [];
	if (typeof data?.subtitle === "string" && data.subtitle.trim()) {
		bodyParts.push({
			_type: "block",
			_key: `training-${locale}-sub`,
			style: "normal",
			children: [{ _type: "span", _key: `training-${locale}-sub-t`, text: data.subtitle, marks: [] }],
			markDefs: [],
		});
	}
	if (typeof data?.excerpt === "string" && data.excerpt.trim()) {
		bodyParts.push({
			_type: "block",
			_key: `training-${locale}-ex`,
			style: "normal",
			children: [{ _type: "span", _key: `training-${locale}-ex-t`, text: data.excerpt, marks: [] }],
			markDefs: [],
		});
	}
	if (Array.isArray(data?.content)) bodyParts.push(...data.content);

	// Prefer prose-only cutover: cover media refs can fail validation on create.
	return [
		{
			_type: "editorial_prose",
			_version: 1,
			_key: `training-${locale}-prose`,
			heading,
			body: bodyParts,
		},
	];
}

/**
 * Copy Formazione (`training`) entries onto `pages` (slug `training`) before empty/delete.
 * Idempotent: skips locales that already have a pages entry with that slug.
 */
export async function beforeDeleteCollection(server, collection, { log = () => {} } = {}) {
	if (collection !== "training") return;
	const training = await listEntries(server, "training", { locales: "all" });
	const pages = await listEntries(server, "pages", { locales: "all" });
	const pageByLocale = new Map(pages.filter((p) => p.slug === "training").map((p) => [p.locale ?? "en", p]));

	for (const e of training) {
		if (e.trashed) continue;
		const locale = e.locale ?? "en";
		if (pageByLocale.has(locale)) {
			log(`pages/training (${locale}): already exists, skip cutover`);
			continue;
		}
		const data = e.data ?? {};
		const created = await server.request("POST", `/content/${enc("pages")}`, {
			slug: "training",
			status: "draft",
			locale,
			data: {
				title: typeof data.title === "string" ? data.title : "Formazione",
				content: trainingToBlocks(data, locale),
			},
		});
		const id = created.item?.id;
		const rev = created._rev ?? created.item?._rev;
		if (e.status === "published" && id) {
			await server.request("POST", `/content/${enc("pages")}/${enc(id)}/publish`, rev ? { _rev: rev } : {});
		}
		log(`pages/training (${locale}): created from training/${e.slug ?? e.id}`);
	}
}
