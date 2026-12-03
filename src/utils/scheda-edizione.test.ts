import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildSchedaEdizione,
	parseEdizioneTitle,
	type SchedaEdizioneSource,
} from "./scheda-edizione.ts";

function editionSource(
	overrides: Partial<SchedaEdizioneSource["data"]> = {},
	edit: SchedaEdizioneSource["edit"] = {},
): SchedaEdizioneSource {
	return {
		data: {
			title: "Puglia – Edizione internazionale",
			...overrides,
		},
		edit,
	};
}

describe("parseEdizioneTitle", () => {
	it("splits work and edition on the en-dash separator", () => {
		assert.deepEqual(parseEdizioneTitle("Puglia – Edizione internazionale"), {
			work: "Puglia",
			edition: "Edizione internazionale",
		});
	});

	it("keeps a title without separator as work only", () => {
		assert.deepEqual(parseEdizioneTitle("Puglia"), {
			work: "Puglia",
			edition: "",
		});
	});

	it("rejoins extra separator segments into the edition label", () => {
		assert.deepEqual(parseEdizioneTitle("Puglia – Speciale – Firmata"), {
			work: "Puglia",
			edition: "Speciale – Firmata",
		});
	});
});

describe("buildSchedaEdizione", () => {
	it("parses title, wires back link, and defaults buy label from locale", () => {
		const model = buildSchedaEdizione(
			editionSource(
				{ buy_url: " https://shop.example/buy " },
				{
					title: { "data-edit": "title" },
					buy_url: { "data-edit": "buy_url" },
				},
			),
			"en",
			"/#libro",
		);
		assert.deepEqual(model.title, {
			work: "Puglia",
			edition: "Edizione internazionale",
			edit: { "data-edit": "title" },
		});
		assert.deepEqual(model.back, {
			href: "/#libro",
			label: "Home",
			ariaLabel: "Back to home",
		});
		assert.deepEqual(model.buy, {
			url: "https://shop.example/buy",
			label: "Buy",
			editUrl: { "data-edit": "buy_url" },
			editLabel: {},
		});
		assert.equal(model.locale, "en");
	});

	it("omits buy, cover, subtitle, and body when absent; uses IT buy default", () => {
		const model = buildSchedaEdizione(
			editionSource({ title: "Puglia" }),
			"it",
			"/it/#libro",
		);
		assert.equal(model.title.edition, "");
		assert.equal(model.buy, null);
		assert.equal(model.cover, null);
		assert.equal(model.subtitle, null);
		assert.equal(model.body, null);
		assert.equal(model.back.label, "Home");
		assert.equal(model.back.ariaLabel, "Torna alla home");
	});

	it("keeps subtitle, cover, composed body, and custom buy label when present", () => {
		const cover = { id: "cover-1" };
		const blocks = [{ _type: "editorial_prose", _version: 1, _key: "k" }] as never;
		const model = buildSchedaEdizione(
			editionSource(
				{
					subtitle: "A food journey",
					cover,
					buy_url: "https://shop.example/x",
					buy_label: "Order now",
					composed_body: blocks,
				},
				{
					subtitle: { "data-edit": "subtitle" },
					cover: { "data-edit": "cover" },
					buy_label: { "data-edit": "buy_label" },
					composed_body: { "data-edit": "composed_body" },
				},
			),
			"en",
			"/#libro",
		);
		assert.deepEqual(model.subtitle, {
			value: "A food journey",
			edit: { "data-edit": "subtitle" },
		});
		assert.deepEqual(model.cover, {
			image: cover,
			edit: { "data-edit": "cover" },
		});
		assert.deepEqual(model.body, {
			value: blocks,
			edit: { "data-edit": "composed_body" },
		});
		assert.equal(model.buy?.label, "Order now");
		assert.deepEqual(model.buy?.editLabel, { "data-edit": "buy_label" });
	});

	it("drops empty composed_body arrays", () => {
		const model = buildSchedaEdizione(
			editionSource({ composed_body: [] }),
			"en",
			"/#libro",
		);
		assert.equal(model.body, null);
	});
});
