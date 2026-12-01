import { createHash } from "node:crypto";
import http from "node:http";

const fingerprintOf = (fields) => createHash("sha256").update(JSON.stringify(fields ?? [])).digest("hex").slice(0, 24);

/**
 * Tiny HTTP stand-in for the EmDash schema API (token auth).
 * `collections` = live-shaped collection objects (array of `EmDashClient.collection(slug)` results).
 * `opts.blockTypes` = live-shaped block type objects (with `versions[].fingerprint`).
 * Field mutations are applied to collections; content is empty unless `opts.content` is set.
 * `opts.mangle(field)` lets a test make the "server" store something different from what was sent.
 * Blocks fields with `validation.allowedTypes` are refused when a slug is missing (mirrors EmDash).
 */
export async function stubServer(collections, {
	token = "test-token",
	mangle = (f) => f,
	refuse = () => null,
	content = null,
	blockTypes = [],
} = {}) {
	const state = structuredClone(collections);
	const blockState = structuredClone(blockTypes);
	const calls = [];
	const json = (res, status, data) => {
		res.writeHead(status, { "content-type": "application/json" });
		res.end(JSON.stringify(status < 400 ? { data } : { error: data }));
	};
	const server = http.createServer(async (req, res) => {
		const url = new URL(req.url, "http://x");
		let body = "";
		for await (const chunk of req) body += chunk;
		const payload = body ? JSON.parse(body) : undefined;
		calls.push({ method: req.method, path: url.pathname + url.search, body: payload, auth: req.headers.authorization });
		if (req.headers.authorization !== `Bearer ${token}`) return json(res, 401, { code: "NOT_AUTHENTICATED", message: "no" });
		const p = url.pathname.replace("/_emdash/api", "");
		const refusal = refuse(req.method, p, payload);
		if (refusal) return json(res, refusal.status ?? 400, refusal);
		let m;

		if (req.method === "GET" && p === "/schema/block-types") return json(res, 200, { items: blockState });
		if (req.method === "GET" && (m = /^\/schema\/block-types\/([^/]+)$/.exec(p))) {
			const bt = blockState.find((x) => x.slug === decodeURIComponent(m[1]));
			return bt ? json(res, 200, { item: bt }) : json(res, 404, { code: "BLOCK_TYPE_NOT_FOUND", message: "nope" });
		}
		if (req.method === "POST" && p === "/schema/block-types") {
			if (blockState.some((x) => x.slug === payload.slug)) {
				return json(res, 400, { code: "BLOCK_TYPE_EXISTS", message: `block type "${payload.slug}" exists` });
			}
			const id = `bt_${payload.slug}`;
			const fields = payload.fields ?? [];
			const item = {
				id,
				slug: payload.slug,
				label: payload.label,
				description: payload.description,
				icon: payload.icon,
				category: payload.category,
				currentVersion: 1,
				source: "user",
				versions: [{
					id: `${id}_v1`,
					blockTypeId: id,
					version: 1,
					fields,
					fingerprint: fingerprintOf(fields),
					active: true,
					createdAt: "2026-01-01T00:00:00.000Z",
					updatedAt: "2026-01-01T00:00:00.000Z",
				}],
				createdAt: "2026-01-01T00:00:00.000Z",
				updatedAt: "2026-01-01T00:00:00.000Z",
			};
			blockState.push(item);
			return json(res, 201, { item });
		}
		if (req.method === "PUT" && (m = /^\/schema\/block-types\/([^/]+)$/.exec(p))) {
			const bt = blockState.find((x) => x.slug === decodeURIComponent(m[1]));
			if (!bt) return json(res, 404, { code: "BLOCK_TYPE_NOT_FOUND", message: "nope" });
			const active = bt.versions.find((v) => v.version === bt.currentVersion);
			if (!active || payload.expectedFingerprint !== active.fingerprint) {
				return json(res, 409, { code: "CONFLICT", message: "fingerprint mismatch" });
			}
			for (const k of ["label", "description", "icon", "category"]) {
				if (payload[k] !== undefined) {
					if (payload[k] === null) delete bt[k];
					else bt[k] = payload[k];
				}
			}
			if (payload.fields) {
				if (payload.breaking) {
					const next = Math.max(...bt.versions.map((v) => v.version)) + 1;
					bt.versions.push({
						id: `${bt.id}_v${next}`,
						blockTypeId: bt.id,
						version: next,
						fields: payload.fields,
						fingerprint: fingerprintOf(payload.fields),
						active: false,
						createdAt: "2026-01-01T00:00:00.000Z",
						updatedAt: "2026-01-01T00:00:00.000Z",
					});
				} else {
					active.fields = payload.fields;
					active.fingerprint = fingerprintOf(payload.fields);
					active.updatedAt = "2026-01-01T00:00:00.000Z";
				}
			}
			bt.updatedAt = "2026-01-01T00:00:00.000Z";
			return json(res, 200, { item: bt });
		}
		if (req.method === "POST" && (m = /^\/schema\/block-types\/([^/]+)\/versions\/(\d+)\/activate$/.exec(p))) {
			const bt = blockState.find((x) => x.slug === decodeURIComponent(m[1]));
			if (!bt) return json(res, 404, { code: "BLOCK_TYPE_NOT_FOUND", message: "nope" });
			const active = bt.versions.find((v) => v.version === bt.currentVersion);
			if (!active || payload.expectedFingerprint !== active.fingerprint) {
				return json(res, 409, { code: "CONFLICT", message: "fingerprint mismatch" });
			}
			const version = Number(m[2]);
			const target = bt.versions.find((v) => v.version === version);
			if (!target) return json(res, 404, { code: "BLOCK_TYPE_VERSION_NOT_FOUND", message: "nope" });
			for (const v of bt.versions) v.active = v.version === version;
			bt.currentVersion = version;
			bt.updatedAt = "2026-01-01T00:00:00.000Z";
			return json(res, 200, { item: bt });
		}

		if (req.method === "GET" && p === "/schema/collections") return json(res, 200, { items: state.map(({ fields, ...c }) => c) });
		if (req.method === "GET" && (m = /^\/schema\/collections\/([^/]+)$/.exec(p))) {
			const c = state.find((x) => x.slug === m[1]);
			return c ? json(res, 200, { item: c }) : json(res, 404, { code: "COLLECTION_NOT_FOUND", message: "nope" });
		}
		if ((m = /^\/schema\/collections\/([^/]+)\/fields$/.exec(p)) && req.method === "POST") {
			const c = state.find((x) => x.slug === m[1]);
			if (payload.type === "blocks") {
				for (const slug of payload.validation?.allowedTypes ?? []) {
					if (!blockState.some((bt) => bt.slug === slug)) {
						return json(res, 400, {
							code: "BLOCK_TYPE_NOT_FOUND",
							message: `unknown block type "${slug}" in allowedTypes`,
						});
					}
				}
			}
			c.fields.push(mangle({ id: "f", collectionId: c.id, columnType: "TEXT", sortOrder: c.fields.length, ...payload, validation: payload.validation ?? undefined }));
			return json(res, 201, { item: payload });
		}
		if ((m = /^\/schema\/collections\/([^/]+)\/fields\/reorder$/.exec(p)) && req.method === "POST") {
			const c = state.find((x) => x.slug === m[1]);
			c.fields = payload.fieldSlugs.map((s) => c.fields.find((f) => f.slug === s));
			return json(res, 200, {});
		}
		if ((m = /^\/schema\/collections\/([^/]+)\/fields\/([^/]+)$/.exec(p)) && req.method === "DELETE") {
			const c = state.find((x) => x.slug === m[1]);
			c.fields = c.fields.filter((f) => f.slug !== m[2]);
			return json(res, 200, {});
		}
		if ((m = /^\/schema\/collections\/([^/]+)\/fields\/([^/]+)$/.exec(p)) && req.method === "PUT") {
			const c = state.find((x) => x.slug === m[1]);
			const f = c.fields.find((x) => x.slug === m[2]);
			Object.assign(f, payload);
			return json(res, 200, { item: f });
		}
		if (req.method === "GET" && p === "/manifest") return json(res, 200, { contentLocale: { defaultLocale: "en", implicit: true } });
		if (content && p.startsWith("/content/")) {
			try {
				const data = await content.server.request(req.method, p + url.search, payload);
				return data === undefined ? (res.writeHead(204), res.end()) : json(res, 200, data);
			} catch (e) {
				return json(res, e.status ?? 500, { code: e.code ?? "ERR", message: e.message });
			}
		}
		if (req.method === "GET" && /^\/content\/[^/]+(\/trash)?$/.test(p)) return json(res, 200, { items: [] });
		return json(res, 404, { code: "NOT_FOUND", message: `stub: ${req.method} ${p}` });
	});
	await new Promise((r) => server.listen(0, "127.0.0.1", r));
	return {
		url: `http://127.0.0.1:${server.address().port}`,
		token,
		state,
		blockTypes: blockState,
		calls,
		close: () => new Promise((r) => server.close(r)),
	};
}
