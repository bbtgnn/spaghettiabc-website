import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	kindCopy,
	resolveExperienceKind,
} from "./experience-kind.ts";

describe("resolveExperienceKind", () => {
	it("treats only explicit other as other; everything else is tour", () => {
		assert.equal(resolveExperienceKind("other"), "other");
		assert.equal(resolveExperienceKind("tour"), "tour");
		assert.equal(resolveExperienceKind("cta"), "tour");
		assert.equal(resolveExperienceKind(undefined), "tour");
		assert.equal(resolveExperienceKind(null), "tour");
		assert.equal(resolveExperienceKind(""), "tour");
		assert.equal(resolveExperienceKind("weird"), "tour");
	});
});

describe("kindCopy", () => {
	it("maps tour to book + tour body; other to enquire pair + experience body", () => {
		assert.deepEqual(kindCopy("tour"), {
			ctaKey: "tourBook",
			asideKey: "tourBook",
			bodyHeadingKey: "tourBodyHeading",
		});
		assert.deepEqual(kindCopy("other"), {
			ctaKey: "tourEnquire",
			asideKey: "schedaEnquire",
			bodyHeadingKey: "experienceBodyHeading",
		});
	});
});
