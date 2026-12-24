import { readFileSync } from "node:fs";
import { canonicalFromSeed } from "./canonical.mjs";
import { hashSchema } from "./hash.mjs";
import {
	SEED_BLOCK_FIELD_KEYS, SEED_BLOCK_TYPE_KEYS, SEED_BLOCK_TYPE_VERSION_KEYS,
	SEED_COLLECTION_KEYS, SEED_FIELD_KEYS,
} from "./model.mjs";
import { repoRoot, seedPath } from "./paths.mjs";

const SCHEMA_ONLY_KEYS = ["$schema", "version", "meta", "defaultLocale", "blockTypes", "collections", "taxonomies"];

/** `seed.json` is embedded in the Worker and applied by the setup wizard, so content left in it would reach every new site. */
export function lintSchemaOnly(seed) {
	const errors = [];
	const err = (message) => errors.push({ code: "SEED_NOT_SCHEMA", message });
	for (const k of Object.keys(seed))
		if (!SCHEMA_ONLY_KEYS.includes(k)) err(`seed/seed.json is schema only: move "${k}" to seed/content (real) or seed/demo (test data)`);
	for (const t of seed.taxonomies ?? [])
		if (t.terms) err(`seed/seed.json is schema only: move the terms of taxonomy "${t.name}" to seed/content/terms/${t.name}.json`);
	return errors;
}

/** Structural lint beyond `validateSeed`: keys the model does not know would silently not be hashed. */
export function lintSeedCollections(collections) {
	const errors = [];
	const err = (message) => errors.push({ code: "SEED_INVALID", message });
	const slugs = new Set();
	for (const c of collections) {
		if (slugs.has(c.slug)) err(`duplicate collection slug "${c.slug}"`);
		slugs.add(c.slug);
		for (const k of Object.keys(c))
			if (k !== "fields" && !SEED_COLLECTION_KEYS.includes(k)) err(`collection "${c.slug}": key "${k}" is not part of the schema loop`);
		const fields = new Set();
		for (const f of c.fields ?? []) {
			if (fields.has(f.slug)) err(`collection "${c.slug}": duplicate field slug "${f.slug}"`);
			fields.add(f.slug);
			for (const k of Object.keys(f))
				if (!SEED_FIELD_KEYS.includes(k)) err(`field "${c.slug}.${f.slug}": key "${k}" is not part of the schema loop`);
		}
	}
	return errors;
}

function lintBlockFields(fields, where, errors) {
	const err = (message) => errors.push({ code: "SEED_INVALID", message });
	const seen = new Set();
	for (const [i, f] of (fields ?? []).entries()) {
		const at = `${where}[${i}]`;
		if (!f || typeof f !== "object") {
			err(`${at}: expected an object`);
			continue;
		}
		if (seen.has(f.slug)) err(`${where}: duplicate field slug "${f.slug}"`);
		seen.add(f.slug);
		for (const k of Object.keys(f))
			if (!SEED_BLOCK_FIELD_KEYS.includes(k)) err(`${at}: key "${k}" is not part of the schema loop`);
		if (Array.isArray(f.validation?.subFields)) lintBlockFields(f.validation.subFields, `${at}.validation.subFields`, errors);
	}
}

/** Structural lint for `seed.blockTypes`. */
export function lintSeedBlockTypes(blockTypes) {
	const errors = [];
	const err = (message) => errors.push({ code: "SEED_INVALID", message });
	const slugs = new Set();
	for (const bt of blockTypes ?? []) {
		if (!bt || typeof bt !== "object") {
			err("blockType entry must be an object");
			continue;
		}
		if (slugs.has(bt.slug)) err(`duplicate block type slug "${bt.slug}"`);
		slugs.add(bt.slug);
		for (const k of Object.keys(bt))
			if (!SEED_BLOCK_TYPE_KEYS.includes(k)) err(`blockType "${bt.slug}": key "${k}" is not part of the schema loop`);
		if (!Array.isArray(bt.versions) || bt.versions.length === 0) {
			err(`blockType "${bt.slug}": versions must be a non-empty array`);
			continue;
		}
		const versions = [...bt.versions].sort((a, b) => a.version - b.version);
		for (const [i, ver] of versions.entries()) {
			const at = `blockType "${bt.slug}".versions[${i}]`;
			for (const k of Object.keys(ver ?? {}))
				if (!SEED_BLOCK_TYPE_VERSION_KEYS.includes(k)) err(`${at}: key "${k}" is not part of the schema loop`);
			if (!Number.isInteger(ver?.version) || ver.version < 1) err(`${at}: version must be a positive integer`);
			if (i === 0 && ver.version !== 1) err(`blockType "${bt.slug}": versions must start at 1`);
			if (i > 0 && ver.version !== versions[i - 1].version + 1)
				err(`blockType "${bt.slug}": versions must be contiguous (got ${versions[i - 1].version} then ${ver.version})`);
			lintBlockFields(ver.fields, `${at}.fields`, errors);
		}
		if (!versions.some((v) => v.version === bt.currentVersion))
			err(`blockType "${bt.slug}": currentVersion ${bt.currentVersion} is not declared`);
	}
	return errors;
}

/**
 * Read collections/fields/blockTypes from `seed/seed.json` (everything else is out of scope for the loop).
 * -> { path, seed, collections, blockTypes, canonical, hash, errors }
 */
export function loadSeedSchema(root = repoRoot()) {
	const file = seedPath(root);
	const seed = JSON.parse(readFileSync(file, "utf8"));
	const collections = seed.collections ?? [];
	const blockTypes = seed.blockTypes ?? [];
	const canonical = canonicalFromSeed(seed);
	return {
		path: file,
		seed,
		collections,
		blockTypes,
		canonical,
		hash: hashSchema(canonical),
		errors: [...lintSeedCollections(collections), ...lintSeedBlockTypes(blockTypes)],
	};
}

/** EmDash's own seed validation (public `emdash/seed`). Loaded lazily: it costs ~150 ms to import. -> [{code, message}] */
export async function validateSeedData(seed) {
	const { validateSeed } = await import("emdash/seed");
	const result = validateSeed(seed);
	return (result.errors ?? []).map((e) => ({ code: "SEED_INVALID", message: `validateSeed: ${typeof e === "string" ? e : (e.message ? `${e.path ?? ""} ${e.message}`.trim() : JSON.stringify(e))}` }));
}
