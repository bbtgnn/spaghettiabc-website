import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseLocalePathPrefix } from "./path-prefix.ts";

describe("parseLocalePathPrefix", () => {
	it("parses known locale roots and nested paths", () => {
		assert.deepEqual(parseLocalePathPrefix("/it"), {
			code: "it",
			rest: "",
		});
		assert.deepEqual(parseLocalePathPrefix("/it/"), {
			code: "it",
			rest: "/",
		});
		assert.deepEqual(parseLocalePathPrefix("/it/tours/polignano"), {
			code: "it",
			rest: "/tours/polignano",
		});
		assert.deepEqual(parseLocalePathPrefix("/EN/books"), {
			code: "en",
			rest: "/books",
		});
	});

	it("ignores non-locale paths and unknown two-letter prefixes", () => {
		assert.equal(parseLocalePathPrefix("/"), null);
		assert.equal(parseLocalePathPrefix("/tours"), null);
		assert.equal(parseLocalePathPrefix("/italy"), null);
		assert.equal(parseLocalePathPrefix("/fr/x"), null);
	});

	it("anyTwoLetter matches middleware safety-net unknown roots", () => {
		const opts = { anyTwoLetter: true } as const;
		assert.deepEqual(parseLocalePathPrefix("/fr", opts), {
			code: "fr",
			rest: "",
		});
		assert.deepEqual(parseLocalePathPrefix("/fr/", opts), {
			code: "fr",
			rest: "/",
		});
		assert.deepEqual(parseLocalePathPrefix("/FR/x", opts), {
			code: "fr",
			rest: "/x",
		});
		assert.equal(parseLocalePathPrefix("/italy", opts), null);
		assert.equal(parseLocalePathPrefix("/tours", opts), null);
	});
});
