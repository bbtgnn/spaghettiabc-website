/**
 * Pure JavaScript model of EmDash 1.6.0 schema semantics. SINGLE source for:
 *   1. the defaults table (what a collection/field looks like when the seed omits a key),
 *   2. the canonical form (normalizers),
 *   3. the refusal rules (what the schema registry rejects, with the server's error codes),
 *   4. the op semantics (`applyOps`: ops applied to canonical state).
 *
 * Nothing here imports EmDash. `schema:rehearse` boots a real server, applies the migrations over HTTP and
 * compares the live hash with the hash computed here; any divergence means this file is wrong (or EmDash
 * changed). When bumping `emdash`, re-run the rehearsal and update this file, not the migrations.
 *
 * Op payloads are SEED-SHAPED (same keys as `seed.json` collections/fields; omitted key == default).
 * In `set`, `null` clears a clearable key (see CLEARABLE_*); everything else is a literal value.
 *
 * Error codes: those marked "server" are what EmDash 1.6.0 returns (HTTP 400). Those in MODEL_ONLY_CODES are
 * stricter than, or not reported by, the server; they exist because the loop must reject ambiguous or
 * non-reproducible states offline.
 */

export const CANONICAL_VERSION = 1;

/** collection sort when `sortOrder` is unset: registry `collectionOrder` = coalesce(sort_order, 2147483647) */
export const SORT_LAST = 2147483647;

export const MODEL_ONLY_CODES = new Set([
	"SLUG_REUSE",
	"REFERENCE_TARGET_NOT_FOUND",
	"REFERENCE_CHANGE_UNSUPPORTED",
	"PROPERTY_NOT_CLEARABLE",
	"COLLECTION_REFERENCED",
]);

// ---------------------------------------------------------------------------------------------
// 1. Defaults table. Where each default comes from in emdash 1.6.0 (chunk names change per release).
// ---------------------------------------------------------------------------------------------

export const COLLECTION_DEFAULTS = {
	/** applySeed: `supports: collection.supports || []`. NOT the REST default ["drafts","revisions"]: appliers must send `supports` explicitly. */
	supports: [],
	/** registry: `routable === false ? 0 : 1` */
	routable: true,
	hidden: false,
	commentsEnabled: false,
	/** mapCollectionRow fallback + column default */
	commentsModeration: "first_time",
	commentsClosedAfterDays: 90,
	/** Surprise: DB column default is 1 (core migration 071) and neither applySeed nor REST create sets it. */
	commentsAutoApproveUsers: true,
	/** registry: `editLocking === false ? 0 : 1` */
	editLocking: true,
};

export const FIELD_DEFAULTS = {
	required: false,
	unique: false,
	searchable: false,
	indexed: false,
	/** registry: `translatable === false ? 0 : 1` (a seed passes `undefined` straight through => 1) */
	translatable: true,
};

/**
 * Other normalisations (both seed and live side), so ops stay lossless:
 *  - `hasSeo` = supports includes "seo" on the seed side (registry derives it; re-derived on `supports` change).
 *  - `supports` sorted (set semantics).
 *  - optional strings labelSingular/description/icon/group/urlPattern/widget: ""/null -> absent (icon, group trimmed).
 *  - `admin` keeps only `listColumns` (string[]) and `quickCreate` (boolean).
 *  - field `defaultValue` absent unless !== undefined; `null`, 0, "" and false are real values.
 *  - field `validation`/`widget`/`options` null/""/{} -> absent.
 *  - dropped as derived/volatile: ids, timestamps, columnType, source, collectionId, field sortOrder (array
 *    position is the order), `validation.relation`, `validation.relationSide`.
 */

export const FIELD_TYPE_TO_COLUMN = {
	string: "TEXT",
	text: "TEXT",
	number: "REAL",
	integer: "INTEGER",
	boolean: "INTEGER",
	datetime: "TEXT",
	select: "TEXT",
	multiSelect: "JSON",
	portableText: "JSON",
	image: "TEXT",
	file: "TEXT",
	reference: "TEXT",
	json: "JSON",
	slug: "TEXT",
	url: "TEXT",
	repeater: "JSON",
	blocks: "JSON",
};

export const TEXT_ALIAS_TYPES = new Set(["string", "text", "slug"]);
/** Nested fields allowed inside a block type version (EmDash 1.6.0). */
export const BLOCK_FIELD_TYPES = new Set([
	"string", "text", "url", "number", "integer", "boolean", "datetime",
	"select", "multiSelect", "portableText", "image", "file", "repeater",
]);
const TITLE_FIELD_TYPES = TEXT_ALIAS_TYPES;
const SYSTEM_DATE_FIELDS = new Set(["publishedAt", "createdAt", "updatedAt"]);

const RESERVED_COLLECTION_SLUGS = new Set([
	"content", "media", "users", "revisions", "taxonomies", "options", "audit_logs", "reorder", "relations",
]);
const RESERVED_FIELD_SLUGS = new Set([
	"id", "slug", "status", "author_id", "primary_byline_id", "created_at", "updated_at", "published_at",
	"scheduled_at", "deleted_at", "version", "live_revision_id", "draft_revision_id", "terms", "bylines", "byline",
]);
/** Block type slugs share the reserved field-slug set; nested block fields also reserve `_type`/`_version`/`_key`. */
const RESERVED_BLOCK_TYPE_SLUGS = RESERVED_FIELD_SLUGS;
const RESERVED_BLOCK_FIELD_SLUGS = new Set(["_type", "_version", "_key"]);
const SLUG_PATTERN = /^[a-z][a-z0-9_]*$/;
const MAX_SLUG_LENGTH = 63;

// ---------------------------------------------------------------------------------------------
// 2. Canonical form
// ---------------------------------------------------------------------------------------------

const emptyToAbsent = (v) => (v === "" || v === null || v === undefined ? undefined : v);

function normValidation(v) {
	if (v === null || v === undefined) return undefined;
	const { relation, relationSide, ...rest } = v;
	void relation;
	void relationSide;
	return rest;
}

export function normalizeField(f) {
	let validation = normValidation(f.validation);
	// EmDash fills blocks defaults on write; strip so seed/live/model hashes agree.
	// `retiredTypes` is server-managed (removing from allowedTypes retires them) — never seedable.
	if (f.type === "blocks" && validation && typeof validation === "object") {
		validation = { ...validation };
		delete validation.retiredTypes;
		if (validation.minItems === 0) delete validation.minItems;
		if (Object.keys(validation).length === 0) validation = undefined;
	}
	return {
		slug: f.slug,
		label: f.label,
		type: f.type,
		required: f.required === true,
		unique: f.unique === true,
		searchable: f.searchable === true,
		indexed: f.indexed === true,
		translatable: f.translatable !== false,
		...(f.defaultValue !== undefined ? { defaultValue: f.defaultValue } : {}),
		...(validation !== undefined ? { validation } : {}),
		...(emptyToAbsent(f.widget) !== undefined ? { widget: f.widget } : {}),
		...(emptyToAbsent(f.options) !== undefined && Object.keys(f.options).length ? { options: f.options } : {}),
	};
}

function normalizeAdmin(a) {
	if (!a || typeof a !== "object") return undefined;
	const out = {};
	if (Array.isArray(a.listColumns)) out.listColumns = a.listColumns.filter((x) => typeof x === "string");
	if (typeof a.quickCreate === "boolean") out.quickCreate = a.quickCreate;
	return out;
}

/** `live: true` reads server-derived `hasSeo`/`commentsAutoApproveUsers`; seed side derives/defaults them. */
export function normalizeCollection(c, { live = false } = {}) {
	const D = COLLECTION_DEFAULTS;
	const supports = [...(c.supports ?? D.supports)].sort();
	const o = {
		slug: c.slug,
		label: c.label,
		supports,
		hasSeo: live ? c.hasSeo === true : supports.includes("seo"),
		routable: c.routable !== false,
		hidden: c.hidden === true,
		commentsEnabled: c.commentsEnabled === true,
		commentsModeration: ["all", "first_time", "none"].includes(c.commentsModeration)
			? c.commentsModeration
			: D.commentsModeration,
		commentsClosedAfterDays: c.commentsClosedAfterDays ?? D.commentsClosedAfterDays,
		commentsAutoApproveUsers: live ? c.commentsAutoApproveUsers === true : c.commentsAutoApproveUsers !== false,
		editLocking: c.editLocking !== false,
	};
	for (const k of ["labelSingular", "description", "icon", "group", "urlPattern", "titleField", "dateField"]) {
		let v = c[k];
		if (typeof v === "string" && (k === "icon" || k === "group")) v = v.trim();
		if (emptyToAbsent(v) !== undefined) o[k] = v;
	}
	const admin = normalizeAdmin(c.admin);
	if (admin) o.admin = admin;
	if (c.sortOrder !== undefined && c.sortOrder !== null) o.sortOrder = c.sortOrder;
	o.fields = (c.fields ?? []).map(normalizeField);
	return o;
}

export function sortCollections(cols) {
	return cols.sort(
		(a, b) =>
			(a.sortOrder ?? SORT_LAST) - (b.sortOrder ?? SORT_LAST) || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0),
	);
}

function normalizeBlockValidation(v) {
	if (v === null || v === undefined) return undefined;
	if (typeof v !== "object" || Array.isArray(v)) return v;
	const out = { ...v };
	if (Array.isArray(out.subFields)) out.subFields = out.subFields.map(normalizeBlockField);
	return out;
}

/** Nested block-field normalizer (version `fields[]` and repeater `subFields`). */
export function normalizeBlockField(f) {
	const validation = normalizeBlockValidation(f.validation);
	return {
		slug: f.slug,
		label: f.label,
		type: f.type,
		required: f.required === true,
		...(f.defaultValue !== undefined ? { defaultValue: f.defaultValue } : {}),
		...(validation !== undefined ? { validation } : {}),
		...(emptyToAbsent(f.options) !== undefined && Object.keys(f.options).length ? { options: f.options } : {}),
	};
}

export function normalizeBlockType(bt) {
	const versions = [...(bt.versions ?? [])]
		.map((ver) => ({
			version: ver.version,
			fields: (ver.fields ?? []).map(normalizeBlockField),
		}))
		.sort((a, b) => a.version - b.version);
	const o = {
		slug: bt.slug,
		label: bt.label,
		currentVersion: bt.currentVersion ?? versions[0]?.version ?? 1,
		versions,
	};
	for (const k of ["description", "icon", "category"]) {
		if (emptyToAbsent(bt[k]) !== undefined) o[k] = bt[k];
	}
	return o;
}

export function sortBlockTypes(types) {
	return types.sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
}

export const emptyCanonical = () => ({ v: CANONICAL_VERSION, collections: [], blockTypes: [] });

// ---------------------------------------------------------------------------------------------
// Minimal seed-shaped payloads (what generated migrations carry). normalize(minimize(x)) == x.
// ---------------------------------------------------------------------------------------------

const COLLECTION_KEY_ORDER = [
	"slug", "label", "labelSingular", "description", "icon", "group", "urlPattern", "titleField", "dateField",
	"admin", "sortOrder", "supports", "routable", "hidden", "commentsEnabled", "editLocking",
];
const FIELD_KEY_ORDER = [
	"slug", "label", "type", "required", "unique", "searchable", "indexed", "translatable", "defaultValue",
	"validation", "widget", "options",
];
const BLOCK_TYPE_META_KEY_ORDER = ["slug", "label", "description", "icon", "category"];
const BLOCK_FIELD_KEY_ORDER = ["slug", "label", "type", "required", "defaultValue", "validation", "options"];
const BLOCK_FIELD_DEFAULTS = { required: false };

/** canonical collection (fields ignored) -> seed-shaped, default-valued keys omitted, `supports` always explicit */
export function minimizeCollection(c) {
	const out = {};
	for (const k of COLLECTION_KEY_ORDER) {
		if (c[k] === undefined) continue;
		if (k !== "supports" && k in COLLECTION_DEFAULTS && c[k] === COLLECTION_DEFAULTS[k]) continue;
		out[k] = c[k];
	}
	return out;
}

export function minimizeField(f) {
	const out = {};
	for (const k of FIELD_KEY_ORDER) {
		if (f[k] === undefined) continue;
		if (k in FIELD_DEFAULTS && f[k] === FIELD_DEFAULTS[k]) continue;
		out[k] = f[k];
	}
	return out;
}

function minimizeBlockValidation(v) {
	if (v === undefined) return undefined;
	if (!v || typeof v !== "object" || Array.isArray(v)) return v;
	const out = { ...v };
	if (Array.isArray(out.subFields)) out.subFields = out.subFields.map(minimizeBlockField);
	return out;
}

export function minimizeBlockField(f) {
	const out = {};
	for (const k of BLOCK_FIELD_KEY_ORDER) {
		if (f[k] === undefined) continue;
		if (k in BLOCK_FIELD_DEFAULTS && f[k] === BLOCK_FIELD_DEFAULTS[k]) continue;
		out[k] = k === "validation" ? minimizeBlockValidation(f[k]) : f[k];
	}
	return out;
}

/** Create-op / metadata projection: seed-shaped block type without versions/currentVersion. */
export function minimizeBlockType(bt, { fields } = {}) {
	const out = {};
	for (const k of BLOCK_TYPE_META_KEY_ORDER) {
		if (bt[k] === undefined) continue;
		out[k] = bt[k];
	}
	const fieldList = fields ?? bt.versions?.find((v) => v.version === (bt.currentVersion ?? 1))?.fields ?? bt.versions?.[0]?.fields ?? [];
	out.fields = fieldList.map(minimizeBlockField);
	return out;
}

// ---------------------------------------------------------------------------------------------
// 3. Op shapes, phases, REST clearing
// ---------------------------------------------------------------------------------------------

/** keys a seed collection may declare (everything the seed schema allows; comments* beyond commentsEnabled cannot be seeded) */
export const SEED_COLLECTION_KEYS = [
	"slug", "label", "labelSingular", "description", "icon", "admin", "supports", "urlPattern", "routable",
	"hidden", "sortOrder", "group", "commentsEnabled", "editLocking", "titleField", "dateField",
];
export const SEED_FIELD_KEYS = [
	"slug", "label", "type", "required", "unique", "searchable", "indexed", "translatable", "defaultValue",
	"validation", "widget", "options",
];
export const SEED_BLOCK_TYPE_KEYS = [
	"slug", "label", "description", "icon", "category", "currentVersion", "versions",
];
export const SEED_BLOCK_FIELD_KEYS = [
	"slug", "label", "type", "required", "defaultValue", "validation", "options",
];
export const SEED_BLOCK_TYPE_VERSION_KEYS = ["version", "fields"];
const COLLECTION_SET_KEYS = SEED_COLLECTION_KEYS.filter((k) => k !== "slug");
const FIELD_SET_KEYS = SEED_FIELD_KEYS.filter((k) => k !== "slug");
const BLOCK_TYPE_SET_KEYS = ["label", "description", "icon", "category", "fields"];
const BLOCK_TYPE_CREATE_KEYS = ["slug", "label", "description", "icon", "category", "fields"];

/** keys whose `null` in `set` means "unset" (value = what the REST update must send to clear it) */
export const CLEARABLE_COLLECTION_KEYS = {
	labelSingular: "",
	description: "",
	icon: "",
	urlPattern: null,
	group: null,
	sortOrder: null,
	titleField: null,
	dateField: null,
};
export const CLEARABLE_FIELD_KEYS = { validation: null, widget: "", options: {} };
/** UpdateBlockTypeInput clears optional metadata with null. */
export const CLEARABLE_BLOCK_TYPE_KEYS = {
	description: null,
	icon: null,
	category: null,
};
/** `defaultValue: null` is the literal JSON null (REST cannot remove a default); `admin` cannot be cleared either. */

export const OP_NAMES = [
	"createBlockType", "updateBlockType", "activateBlockTypeVersion",
	"createCollection", "updateCollection", "deleteCollection", "reorderCollections",
	"addField", "updateField", "removeField", "reorderFields",
];

export const phaseOf = (op) => (op.op === "removeField" || op.op === "deleteCollection" ? "post" : "pre");
export const isDestructive = (op) => phaseOf(op) === "post";

/** split into pre/post; `ordered` is false if a pre op follows a post op (migrations must be pre-then-post) */
export function splitOps(ops) {
	const k = ops.findIndex((o) => phaseOf(o) === "post");
	const split = k === -1 ? ops.length : k;
	const pre = ops.slice(0, split);
	const post = ops.slice(split);
	return { pre, post, ordered: post.every((o) => phaseOf(o) === "post") };
}

export function describeOp(op) {
	switch (op.op) {
		case "createBlockType": return `createBlockType ${op.blockType?.slug}`;
		case "updateBlockType": return `updateBlockType ${op.slug}`;
		case "activateBlockTypeVersion": return `activateBlockTypeVersion ${op.slug}@${op.version}`;
		case "createCollection": return `createCollection ${op.collection?.slug}`;
		case "updateCollection": case "deleteCollection": return `${op.op} ${op.collection}`;
		case "reorderCollections": return "reorderCollections";
		case "reorderFields": return `reorderFields ${op.collection}`;
		default: return `${op.op} ${op.collection}.${typeof op.field === "string" ? op.field : op.field?.slug}`;
	}
}

// ---------------------------------------------------------------------------------------------
// 4. Op semantics + refusal rules
// ---------------------------------------------------------------------------------------------

export class ModelError extends Error {
	constructor(code, message, details) {
		super(message);
		this.name = "ModelError";
		this.code = code;
		this.status = 400;
		this.details = details;
		this.serverCode = !MODEL_ONLY_CODES.has(code);
	}
}

const fail = (code, message, details) => {
	throw new ModelError(code, message, details);
};

/** Slugs removed so far, per collection. Mutated by `applyOps` when passed in. */
export const newHistory = () => ({ collections: new Set(), fields: new Map() });
export function cloneHistory(h) {
	return { collections: new Set(h.collections), fields: new Map([...h.fields].map(([k, v]) => [k, new Set(v)])) };
}

function checkKeys(obj, allowed, where) {
	if (!obj || typeof obj !== "object" || Array.isArray(obj)) fail("VALIDATION_ERROR", `${where}: expected an object`);
	for (const k of Object.keys(obj)) if (!allowed.includes(k)) fail("VALIDATION_ERROR", `${where}: unknown key "${k}"`);
}

function checkSlug(slug, kind) {
	if (typeof slug !== "string" || !SLUG_PATTERN.test(slug) || slug.length > MAX_SLUG_LENGTH)
		fail("INVALID_SLUG", `${kind} slug "${slug}" must match ${SLUG_PATTERN} and be at most ${MAX_SLUG_LENGTH} characters`);
	const reserved = kind === "Collection" ? RESERVED_COLLECTION_SLUGS : RESERVED_FIELD_SLUGS;
	if (reserved.has(slug)) fail("RESERVED_SLUG", `${kind} slug "${slug}" is reserved`);
}

function checkFieldPayload(f, where) {
	checkKeys(f, SEED_FIELD_KEYS, where);
	for (const k of ["slug", "label", "type"])
		if (typeof f[k] !== "string" || !f[k]) fail("VALIDATION_ERROR", `${where}: "${k}" must be a non-empty string`);
	if (!(f.type in FIELD_TYPE_TO_COLUMN)) fail("VALIDATION_ERROR", `${where}: unknown field type "${f.type}"`);
	for (const k of ["required", "unique", "searchable", "indexed", "translatable"])
		if (f[k] !== undefined && typeof f[k] !== "boolean") fail("VALIDATION_ERROR", `${where}: "${k}" must be boolean`);
	if (f.type === "reference" && typeof f.validation?.targetCollection !== "string")
		fail("VALIDATION_ERROR", `${where}: reference fields need validation.targetCollection`);
}

function checkRefTarget(cols, f, selfSlug) {
	const t = f.type === "reference" ? f.validation?.targetCollection : undefined;
	if (t && t !== selfSlug && !cols.some((c) => c.slug === t))
		fail("REFERENCE_TARGET_NOT_FOUND", `reference field "${f.slug}" targets unknown collection "${t}"`, { target: t });
}

function checkAllowedBlockTypes(blockTypes, f, where) {
	if (f.type !== "blocks") return;
	const allowed = f.validation?.allowedTypes;
	if (!Array.isArray(allowed)) return;
	for (const slug of allowed) {
		if (!blockTypes.some((bt) => bt.slug === slug))
			fail("BLOCK_TYPE_NOT_FOUND", `${where}: blocks field references unknown block type "${slug}"`, { slug });
	}
}

function checkBlockFieldPayload(f, where) {
	checkKeys(f, SEED_BLOCK_FIELD_KEYS, where);
	for (const k of ["slug", "label", "type"])
		if (typeof f[k] !== "string" || !f[k]) fail("VALIDATION_ERROR", `${where}: "${k}" must be a non-empty string`);
	if (!BLOCK_FIELD_TYPES.has(f.type)) fail("VALIDATION_ERROR", `${where}: unsupported block field type "${f.type}"`);
	if (RESERVED_BLOCK_FIELD_SLUGS.has(f.slug)) fail("RESERVED_SLUG", `${where}: slug "${f.slug}" is reserved`);
	if (f.required !== undefined && typeof f.required !== "boolean") fail("VALIDATION_ERROR", `${where}: "required" must be boolean`);
	if (Array.isArray(f.validation?.subFields)) {
		const seen = new Set();
		for (const [i, sub] of f.validation.subFields.entries()) {
			checkBlockFieldPayload(sub, `${where}.validation.subFields[${i}]`);
			if (seen.has(sub.slug)) fail("VALIDATION_ERROR", `${where}: duplicate subField slug "${sub.slug}"`);
			seen.add(sub.slug);
		}
	}
}

function checkBlockTypeSlug(slug) {
	if (typeof slug !== "string" || !SLUG_PATTERN.test(slug) || slug.length > MAX_SLUG_LENGTH)
		fail("INVALID_SLUG", `Block type slug "${slug}" must match ${SLUG_PATTERN} and be at most ${MAX_SLUG_LENGTH} characters`);
	if (RESERVED_BLOCK_TYPE_SLUGS.has(slug)) fail("RESERVED_SLUG", `Block type slug "${slug}" is reserved`);
}

/** EmDash block-field compatibility (label ignored; used to decide breaking vs amend). */
export function compareBlockFields(before, after) {
	const differences = [];
	const note = (path, change, compatibility) => differences.push({ path, change, compatibility });
	const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
	const lower = (path, key, prev, next) => {
		if (prev === next) return;
		note(`${path}.validation.${key}`, "changed", next === undefined || (prev !== undefined && next <= prev) ? "compatible" : "breaking");
	};
	const upper = (path, key, prev, next) => {
		if (prev === next) return;
		note(`${path}.validation.${key}`, "changed", next === undefined || (prev !== undefined && next >= prev) ? "compatible" : "breaking");
	};
	const setCmp = (path, prev, next) => {
		if (eq(prev, next)) return;
		if (next === undefined) return note(path, "constraint removed", "compatible");
		if (prev === undefined) return note(path, "constraint added", "breaking");
		const afterSet = new Set(next);
		note(path, "allowed values changed", prev.some((v) => !afterSet.has(v)) ? "breaking" : "compatible");
	};
	const compareValidation = (path, prev, next) => {
		const a = prev.validation ?? {};
		const b = next.validation ?? {};
		lower(path, "min", a.min, b.min);
		upper(path, "max", a.max, b.max);
		lower(path, "minLength", a.minLength, b.minLength);
		upper(path, "maxLength", a.maxLength, b.maxLength);
		lower(path, "minItems", a.minItems, b.minItems);
		upper(path, "maxItems", a.maxItems, b.maxItems);
		if (a.pattern !== b.pattern) note(`${path}.validation.pattern`, "changed", b.pattern === undefined ? "compatible" : "breaking");
		setCmp(`${path}.validation.options`, a.options, b.options);
		setCmp(`${path}.validation.allowedMimeTypes`, a.allowedMimeTypes, b.allowedMimeTypes);
		if (prev.type === "repeater" && next.type === "repeater")
			compare((a.subFields ?? []).map(normalizeBlockField), (b.subFields ?? []).map(normalizeBlockField), `${path}.validation.subFields`);
	};
	const compare = (prevFields, nextFields, path) => {
		const prevBy = new Map(prevFields.map((f) => [f.slug, f]));
		const nextBy = new Map(nextFields.map((f) => [f.slug, f]));
		for (const f of prevFields) if (!nextBy.has(f.slug)) note(`${path}.${f.slug}`, "field removed", "breaking");
		for (const f of nextFields) {
			const previous = prevBy.get(f.slug);
			const fieldPath = `${path}.${f.slug}`;
			if (!previous) {
				note(fieldPath, "field added", f.required ? "breaking" : "compatible");
				continue;
			}
			if (previous.type !== f.type) {
				note(`${fieldPath}.type`, "type changed", "breaking");
				continue;
			}
			if ((previous.required ?? false) !== (f.required ?? false))
				note(`${fieldPath}.required`, "required changed", f.required ? "breaking" : "compatible");
			if (!eq(previous.defaultValue, f.defaultValue)) note(`${fieldPath}.defaultValue`, "default changed", "compatible");
			compareValidation(fieldPath, previous, f);
			if ((previous.options?.darkVariant ?? false) !== (f.options?.darkVariant ?? false))
				note(`${fieldPath}.options.darkVariant`, "dark variant changed", f.options?.darkVariant ? "compatible" : "breaking");
		}
	};
	compare(before.map(normalizeBlockField), after.map(normalizeBlockField), "fields");
	return { compatible: differences.every((d) => d.compatibility === "compatible"), differences };
}

function checkTitleDate(c) {
	const type = (slug) => c.fields.find((f) => f.slug === slug)?.type;
	if (c.titleField !== undefined) {
		const t = type(c.titleField);
		if (t === undefined) fail("INVALID_TITLE_FIELD", `titleField "${c.titleField}" is not a field on "${c.slug}"`);
		if (!TITLE_FIELD_TYPES.has(t)) fail("INVALID_TITLE_FIELD", `titleField "${c.titleField}" must be a text field (got "${t}")`);
	}
	if (c.dateField !== undefined && !SYSTEM_DATE_FIELDS.has(c.dateField)) {
		const t = type(c.dateField);
		if (t === undefined) fail("INVALID_DATE_FIELD", `dateField "${c.dateField}" is not a field on "${c.slug}"`);
		if (t !== "datetime") fail("INVALID_DATE_FIELD", `dateField "${c.dateField}" must be a datetime field (got "${t}")`);
	}
}

/** apply `set` onto a canonical entity: null clears CLEARABLE keys; other nulls are invalid */
function mergeSet(cur, set, clearable, where, extraNullOk = []) {
	const merged = { ...cur };
	for (const [k, v] of Object.entries(set)) {
		if (v === null && k in clearable) delete merged[k];
		else if (v === null && extraNullOk.includes(k)) merged[k] = null;
		else if (v === null && k === "admin") fail("PROPERTY_NOT_CLEARABLE", `${where}: "admin" cannot be unset through the REST API`);
		else if (v === null) fail("VALIDATION_ERROR", `${where}: "${k}" cannot be null`);
		else merged[k] = v;
	}
	return merged;
}

function applyOp(ctx, op) {
	const { cols, blockTypes, history } = ctx;
	const col = (slug) => {
		const c = cols.find((x) => x.slug === slug);
		if (!c) fail("COLLECTION_NOT_FOUND", `Collection "${slug}" not found`);
		return c;
	};
	const blockType = (slug) => {
		const bt = blockTypes.find((x) => x.slug === slug);
		if (!bt) fail("BLOCK_TYPE_NOT_FOUND", `Block type "${slug}" not found`, { slug });
		return bt;
	};
	const removedFields = (slug) => history.fields.get(slug) ?? history.fields.set(slug, new Set()).get(slug);
	switch (op.op) {
		case "createBlockType": {
			checkKeys(op, ["op", "blockType"], "createBlockType");
			checkKeys(op.blockType, BLOCK_TYPE_CREATE_KEYS, "createBlockType.blockType");
			if (typeof op.blockType.label !== "string" || !op.blockType.label) fail("VALIDATION_ERROR", "createBlockType.blockType.label is required");
			checkBlockTypeSlug(op.blockType.slug);
			if (blockTypes.some((bt) => bt.slug === op.blockType.slug)) fail("BLOCK_TYPE_EXISTS", `Block type "${op.blockType.slug}" already exists`);
			if (!Array.isArray(op.blockType.fields)) fail("VALIDATION_ERROR", "createBlockType.blockType.fields must be an array");
			const seen = new Set();
			for (const [i, f] of op.blockType.fields.entries()) {
				checkBlockFieldPayload(f, `createBlockType.blockType.fields[${i}]`);
				if (seen.has(f.slug)) fail("VALIDATION_ERROR", `createBlockType: duplicate field slug "${f.slug}"`);
				seen.add(f.slug);
			}
			blockTypes.push(normalizeBlockType({
				slug: op.blockType.slug,
				label: op.blockType.label,
				description: op.blockType.description,
				icon: op.blockType.icon,
				category: op.blockType.category,
				currentVersion: 1,
				versions: [{ version: 1, fields: op.blockType.fields }],
			}));
			sortBlockTypes(blockTypes);
			return;
		}
		case "updateBlockType": {
			checkKeys(op, op.breaking !== undefined ? ["op", "slug", "set", "breaking"] : ["op", "slug", "set"], "updateBlockType");
			if (op.breaking !== undefined && op.breaking !== true) fail("VALIDATION_ERROR", "updateBlockType.breaking must be true when present");
			const cur = blockType(op.slug);
			checkKeys(op.set, BLOCK_TYPE_SET_KEYS, "updateBlockType.set");
			if (Object.keys(op.set).length === 0) fail("VALIDATION_ERROR", "updateBlockType.set must not be empty");
			const metaSet = { ...op.set };
			const fields = metaSet.fields;
			delete metaSet.fields;
			if (Object.keys(metaSet).length) {
				if (metaSet.label !== undefined && (typeof metaSet.label !== "string" || !metaSet.label))
					fail("VALIDATION_ERROR", "updateBlockType.set.label must be a non-empty string");
				const merged = mergeSet(cur, metaSet, CLEARABLE_BLOCK_TYPE_KEYS, `updateBlockType ${cur.slug}`);
				for (const k of ["label", "description", "icon", "category"]) {
					if (merged[k] === undefined) delete cur[k];
					else cur[k] = merged[k];
				}
			}
			if (fields !== undefined) {
				if (!Array.isArray(fields)) fail("VALIDATION_ERROR", "updateBlockType.set.fields must be an array");
				const seen = new Set();
				for (const [i, f] of fields.entries()) {
					checkBlockFieldPayload(f, `updateBlockType.set.fields[${i}]`);
					if (seen.has(f.slug)) fail("VALIDATION_ERROR", `updateBlockType: duplicate field slug "${f.slug}"`);
					seen.add(f.slug);
				}
				const normalized = fields.map(normalizeBlockField);
				const active = cur.versions.find((v) => v.version === cur.currentVersion);
				if (!active) fail("BLOCK_TYPE_VERSION_CONFLICT", `Block type "${cur.slug}" has no active version ${cur.currentVersion}`);
				const { compatible, differences } = compareBlockFields(active.fields, normalized);
				if (!compatible && !op.breaking)
					fail("BLOCK_TYPE_BREAKING_CHANGE", `Block type "${cur.slug}" update requires a new version`, { differences });
				// Plan + live REST: breaking:true always appends an inactive next version (never amends active).
				if (op.breaking === true) {
					const nextVersion = Math.max(...cur.versions.map((v) => v.version)) + 1;
					cur.versions.push({ version: nextVersion, fields: normalized });
					cur.versions.sort((a, b) => a.version - b.version);
				} else {
					active.fields = normalized;
				}
			}
			return;
		}
		case "activateBlockTypeVersion": {
			checkKeys(op, ["op", "slug", "version"], "activateBlockTypeVersion");
			const cur = blockType(op.slug);
			if (!Number.isInteger(op.version) || op.version < 1)
				fail("VALIDATION_ERROR", "activateBlockTypeVersion.version must be a positive integer");
			if (!cur.versions.some((v) => v.version === op.version))
				fail("BLOCK_TYPE_VERSION_CONFLICT", `Block type "${cur.slug}" has no version ${op.version}`, { version: op.version });
			cur.currentVersion = op.version;
			return;
		}
		case "createCollection": {
			checkKeys(op, ["op", "collection", "fields"], "createCollection");
			checkKeys(op.collection, SEED_COLLECTION_KEYS, "createCollection.collection");
			if (!Array.isArray(op.fields)) fail("VALIDATION_ERROR", "createCollection.fields must be an array");
			if (!Array.isArray(op.collection.supports))
				fail("VALIDATION_ERROR", "createCollection.collection.supports must be explicit (REST and seed defaults differ)");
			if (typeof op.collection.label !== "string" || !op.collection.label) fail("VALIDATION_ERROR", "createCollection.collection.label is required");
			checkSlug(op.collection.slug, "Collection");
			if (cols.some((c) => c.slug === op.collection.slug)) fail("COLLECTION_EXISTS", `Collection "${op.collection.slug}" already exists`);
			if (history.collections.has(op.collection.slug)) fail("SLUG_REUSE", `Collection slug "${op.collection.slug}" was removed by an earlier migration`);
			const seen = new Set();
			for (const f of op.fields) {
				checkFieldPayload(f, `createCollection.fields[${f?.slug}]`);
				checkSlug(f.slug, "Field");
				if (seen.has(f.slug)) fail("FIELD_EXISTS", `Field "${f.slug}" already exists in collection "${op.collection.slug}"`);
				seen.add(f.slug);
			}
			const next = normalizeCollection({ ...op.collection, fields: op.fields });
			for (const f of next.fields) {
				checkRefTarget(cols, f, next.slug);
				checkAllowedBlockTypes(blockTypes, f, `createCollection ${next.slug}.${f.slug}`);
			}
			checkTitleDate(next);
			cols.push(next);
			sortCollections(cols);
			return;
		}
		case "updateCollection": {
			checkKeys(op, ["op", "collection", "set"], "updateCollection");
			const cur = col(op.collection);
			checkKeys(op.set, COLLECTION_SET_KEYS, "updateCollection.set");
			const next = normalizeCollection(mergeSet(cur, op.set, CLEARABLE_COLLECTION_KEYS, `updateCollection ${cur.slug}`));
			checkTitleDate(next);
			Object.assign(cur, next);
			for (const k of Object.keys(cur)) if (!(k in next)) delete cur[k];
			sortCollections(cols);
			return;
		}
		case "deleteCollection": {
			checkKeys(op, ["op", "collection"], "deleteCollection");
			col(op.collection);
			const holder = cols.find((c) => c.slug !== op.collection && c.fields.some((f) => f.type === "reference" && f.validation?.targetCollection === op.collection));
			if (holder) fail("COLLECTION_REFERENCED", `Collection "${op.collection}" is still referenced by ${holder.slug}`);
			history.collections.add(op.collection);
			cols.splice(cols.findIndex((c) => c.slug === op.collection), 1);
			return;
		}
		case "reorderCollections": {
			checkKeys(op, ["op", "slugs"], "reorderCollections");
			if (!Array.isArray(op.slugs)) fail("VALIDATION_ERROR", "reorderCollections.slugs must be an array");
			const unknown = op.slugs.filter((s) => !cols.some((c) => c.slug === s));
			if (unknown.length) fail("COLLECTION_NOT_FOUND", `Unknown collection: ${unknown.join(", ")}`, { slugs: unknown });
			const dup = op.slugs.filter((s, i) => op.slugs.indexOf(s) !== i);
			if (dup.length) fail("DUPLICATE_SLUG", `Duplicate collection: ${[...new Set(dup)].join(", ")}`);
			// server: listed collections get sort_order = index, every other collection is cleared
			for (const c of cols) {
				const i = op.slugs.indexOf(c.slug);
				if (i === -1) delete c.sortOrder;
				else c.sortOrder = i;
			}
			sortCollections(cols);
			return;
		}
		case "addField": {
			checkKeys(op, ["op", "collection", "field"], "addField");
			const c = col(op.collection);
			checkFieldPayload(op.field, `addField ${c.slug}.${op.field?.slug}`);
			checkSlug(op.field.slug, "Field");
			if (c.fields.some((f) => f.slug === op.field.slug)) fail("FIELD_EXISTS", `Field "${op.field.slug}" already exists in collection "${c.slug}"`);
			if (removedFields(c.slug).has(op.field.slug)) fail("SLUG_REUSE", `Field slug "${c.slug}.${op.field.slug}" was removed by an earlier migration`);
			const f = normalizeField(op.field);
			checkRefTarget(cols, f, c.slug);
			checkAllowedBlockTypes(blockTypes, f, `addField ${c.slug}.${f.slug}`);
			c.fields.push(f);
			return;
		}
		case "updateField": {
			checkKeys(op, ["op", "collection", "field", "set"], "updateField");
			const c = col(op.collection);
			const idx = c.fields.findIndex((f) => f.slug === op.field);
			if (idx === -1) fail("FIELD_NOT_FOUND", `Field "${op.field}" not found in collection "${c.slug}"`);
			const cur = c.fields[idx];
			const at = `${c.slug}.${cur.slug}`;
			checkKeys(op.set, FIELD_SET_KEYS, `updateField ${at}.set`);
			for (const k of ["required", "unique", "searchable", "indexed", "translatable"])
				if (op.set[k] !== undefined && typeof op.set[k] !== "boolean") fail("VALIDATION_ERROR", `updateField ${at}: "${k}" must be boolean`);
			const set = op.set;
			if (set.type !== undefined && set.type !== cur.type) {
				if (!(set.type in FIELD_TYPE_TO_COLUMN)) fail("VALIDATION_ERROR", `updateField ${at}: unknown field type "${set.type}"`);
				// registry order: storage-less vs column-backed, column type, text-alias, titleField/dateField
				if (cur.type === "reference" || FIELD_TYPE_TO_COLUMN[set.type] !== FIELD_TYPE_TO_COLUMN[cur.type])
					fail("FIELD_TYPE_COLUMN_CHANGE", `Cannot change field "${at}" from type "${cur.type}" to "${set.type}": the underlying storage would change`);
				if (!TEXT_ALIAS_TYPES.has(cur.type) || !TEXT_ALIAS_TYPES.has(set.type))
					fail("FIELD_TYPE_CHANGE_REQUIRES_MIGRATION", `Cannot change field "${at}" from type "${cur.type}" to "${set.type}" without a manual content migration`);
				if (c.titleField === cur.slug && !TITLE_FIELD_TYPES.has(set.type)) fail("INVALID_TITLE_FIELD", `titleField "${cur.slug}" must stay a text field, not "${set.type}"`);
				if (c.dateField === cur.slug && set.type !== "datetime") fail("INVALID_DATE_FIELD", `dateField "${cur.slug}" must stay a datetime field, not "${set.type}"`);
			}
			if (set.required !== undefined && set.required !== cur.required) fail("FIELD_UPDATE_REQUIRES_MIGRATION", `Changing required for field "${at}" requires a manual content migration.`);
			if (set.unique !== undefined && set.unique !== cur.unique) fail("FIELD_UPDATE_REQUIRES_MIGRATION", `Changing unique for field "${at}" requires a manual content migration.`);
			if (set.translatable === false && cur.translatable) fail("FIELD_UPDATE_REQUIRES_MIGRATION", `Changing field "${at}" to non-translatable requires a manual content migration.`);
			if (cur.type === "reference" && set.validation !== undefined) {
				const a = cur.validation ?? {}, b = normValidation(set.validation) ?? {};
				if (a.targetCollection !== b.targetCollection) fail("VALIDATION_ERROR", `Changing the reference target of "${at}" is not supported`);
				if ((a.multiple ?? false) !== (b.multiple ?? false)) fail("REFERENCE_CHANGE_UNSUPPORTED", `Changing "multiple" on reference "${at}" drifts from the relation limit`);
			}
			const next = normalizeField(mergeSet(cur, set, CLEARABLE_FIELD_KEYS, `updateField ${at}`, ["defaultValue"]));
			checkAllowedBlockTypes(blockTypes, next, `updateField ${at}`);
			c.fields[idx] = next;
			return;
		}
		case "removeField": {
			checkKeys(op, ["op", "collection", "field"], "removeField");
			const c = col(op.collection);
			if (!c.fields.some((f) => f.slug === op.field)) fail("FIELD_NOT_FOUND", `Field "${op.field}" not found in collection "${c.slug}"`);
			c.fields = c.fields.filter((f) => f.slug !== op.field);
			if (c.titleField === op.field) delete c.titleField;
			if (c.dateField === op.field) delete c.dateField;
			removedFields(c.slug).add(op.field);
			return;
		}
		case "reorderFields": {
			checkKeys(op, ["op", "collection", "slugs"], "reorderFields");
			const c = col(op.collection);
			const have = c.fields.map((f) => f.slug);
			const ok = Array.isArray(op.slugs) && op.slugs.length === have.length && have.every((s) => op.slugs.includes(s)) && new Set(op.slugs).size === have.length;
			if (!ok) fail("REORDER_MISMATCH", `reorderFields ${c.slug}: slugs must list exactly the current fields`, { have, got: op.slugs });
			c.fields = op.slugs.map((s) => c.fields.find((f) => f.slug === s));
			return;
		}
		default:
			fail("VALIDATION_ERROR", `unknown op "${op.op}"`);
	}
}

/**
 * Apply ops to a canonical schema. Pure: returns a new canonical schema, input untouched.
 * `history` (optional, mutated) tracks removed slugs across calls for the SLUG_REUSE rule.
 * Throws ModelError with `opIndex` (+`offset`) and `op` attached.
 */
export function applyOps(canonical, ops, { history = newHistory(), offset = 0 } = {}) {
	const ctx = {
		cols: structuredClone(canonical.collections),
		blockTypes: structuredClone(canonical.blockTypes ?? []),
		history,
	};
	for (const [i, op] of ops.entries()) {
		try {
			applyOp(ctx, op);
		} catch (e) {
			if (e instanceof ModelError) {
				e.opIndex = offset + i;
				e.op = op;
				e.message = `op[${offset + i}] ${describeOp(op)}: ${e.message}`;
			}
			throw e;
		}
	}
	return { v: canonical.v ?? CANONICAL_VERSION, collections: ctx.cols, blockTypes: ctx.blockTypes };
}
