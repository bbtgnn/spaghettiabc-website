/** `$media` references: read or download the file, upload it, and build the value the EmDash seeder would store. */
import { readFile } from "node:fs/promises";
import path from "node:path";

const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
export const isMediaRef = (v) => isObject(v) && isObject(v.$media);

/** -> why this reference cannot be resolved, or null. Same rules as the seeder. */
export function mediaProblem({ file, url }, seedDir) {
	if (Boolean(file) === Boolean(url)) return "$media needs exactly one of file or url";
	if (url) return /^https?:\/\//.test(url) ? null : `$media.url must be http(s): ${url}`;
	const relative = path.relative(seedDir, path.resolve(seedDir, file));
	return path.isAbsolute(file) || relative.startsWith("..") ? `$media.file must stay inside seed/: ${file}` : null;
}

async function readSource({ file, url, filename }, seedDir) {
	if (file) return { bytes: await readFile(path.join(seedDir, file)), filename: filename ?? path.basename(file) };
	const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
	if (!res.ok) throw new Error(`cannot download ${url}: HTTP ${res.status}`);
	return {
		bytes: new Uint8Array(await res.arrayBuffer()),
		filename: filename ?? decodeURIComponent(path.basename(new URL(url).pathname)),
		contentType: res.headers.get("content-type")?.split(";")[0].trim(),
	};
}

/**
 * -> resolve(data): a copy of `data` with every `$media` replaced. Throws when one cannot be resolved.
 * `upload(bytes, filename, { alt, caption, contentType })` -> media item; the server returns the existing item when it
 * already has the same bytes.
 */
export function mediaResolver({ seedDir, upload }) {
	const uploaded = new Map();

	async function resolveMedia({ $media: ref, darkVariant }) {
		const problem = mediaProblem(ref, seedDir);
		if (problem) throw new Error(problem);
		const key = ref.file ?? ref.url;
		if (!uploaded.has(key)) {
			const { bytes, filename, contentType } = await readSource(ref, seedDir);
			const caption = ref.libraryCaption === undefined ? ref.caption : ref.libraryCaption;
			uploaded.set(key, await upload(bytes, filename, { alt: ref.alt, caption: caption ?? undefined, contentType }));
		}
		const item = uploaded.get(key);
		const value = {
			provider: "local",
			id: item.id,
			alt: ref.alt ?? item.alt ?? undefined,
			caption: ref.caption ?? item.caption ?? undefined,
			width: item.width ?? undefined,
			height: item.height ?? undefined,
			mimeType: item.mimeType,
			filename: item.filename,
			meta: { storageKey: item.storageKey },
		};
		return darkVariant ? { ...value, darkVariant: await resolve(darkVariant) } : value;
	}

	async function resolve(value) {
		if (isMediaRef(value)) return resolveMedia(value);
		if (Array.isArray(value)) {
			const out = [];
			for (const v of value) out.push(await resolve(v));
			return out;
		}
		if (!isObject(value)) return value;
		const out = {};
		for (const [k, v] of Object.entries(value)) out[k] = await resolve(v);
		return out;
	}
	return resolve;
}
