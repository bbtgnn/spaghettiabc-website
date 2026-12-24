import assert from "node:assert/strict";
import { describe, it } from "node:test";
import config from "./cloudflare.config.ts";

type Binding = Record<string, unknown>;
type Resolved = {
	accountId?: string;
	worker: {
		name: string;
		compatibilityFlags: string[];
		workersDev: boolean;
		triggers: Array<{ schedule?: string }>;
		env: Record<string, Binding>;
		exports: Record<string, Binding>;
	};
};

const evaluate = (mode: string | undefined) =>
	(config as unknown as (ctx: { mode?: string; isPreview: boolean }) => Resolved)({
		mode,
		isPreview: false,
	});

describe("cloudflare.config.ts", () => {
	it("pins the account and every storage ID on staging", () => {
		const { accountId, worker } = evaluate("staging");
		assert.match(accountId ?? "", /^[0-9a-f]{32}$/);
		assert.equal(worker.name, "spaghettiabc-staging");
		assert.match(String(worker.env.DB.id), /^[0-9a-f-]{36}$/);
		assert.equal(worker.env.DB.name, "spaghettiabc-staging");
		assert.match(String(worker.env.SESSION.id), /^[0-9a-f]{32}$/);
		assert.equal(worker.env.MEDIA.name, "spaghettiabc-staging-media");
	});

	it("looks for the media bucket in the eu jurisdiction", () => {
		assert.equal(evaluate("staging").worker.env.MEDIA.jurisdiction, "eu");
	});

	it("requires the encryption key as a secret", () => {
		assert.equal(evaluate("staging").worker.env.EMDASH_ENCRYPTION_KEY.type, "secret");
	});

	it("keeps the cron, Durable Object, and remaining bindings", () => {
		const { worker } = evaluate("staging");
		assert.ok(worker.compatibilityFlags.includes("nodejs_compat"));
		assert.equal(worker.workersDev, true);
		assert.ok(worker.triggers.some((trigger) => trigger.schedule === "* * * * *"));
		assert.ok(worker.env.IMAGES);
		assert.ok(worker.env.EMAIL);
		assert.equal(worker.env.EMDASH_ROOMS.exportName, "EmDashRoom");
		assert.equal(worker.exports.EmDashRoom.storage, "sqlite");
	});

	it("refuses production until its storage IDs exist", () => {
		assert.throws(() => evaluate("production"), /production storage is not provisioned yet/);
	});

	it("refuses to guess a mode", () => {
		assert.throws(() => evaluate(undefined), /requires --mode staging or production/);
	});
});
