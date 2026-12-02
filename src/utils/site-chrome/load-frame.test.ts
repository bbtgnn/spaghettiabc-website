import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	loadSiteChromeFrame,
	type LoadPrimaryMenu,
	type LoadSettings,
} from "./load-frame.ts";
import type { Locale } from "../../i18n/ui";

function deferred<T>() {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>((res) => {
		resolve = res;
	});
	return { promise, resolve };
}

describe("loadSiteChromeFrame", () => {
	it("pairs settings and menu so neither waits on the other", async () => {
		const settingsGate = deferred<void>();
		const menuGate = deferred<void>();
		let settingsStarted = false;
		let menuStarted = false;

		const loadSettings: LoadSettings = async () => {
			settingsStarted = true;
			await settingsGate.promise;
			return {
				data: { title: "Spaghetti ABC", tagline: "Puglia" },
				cacheHint: { tags: ["settings"] },
			};
		};

		const loadMenu: LoadPrimaryMenu = async () => {
			menuStarted = true;
			await menuGate.promise;
			return {
				data: {
					items: [
						{
							id: "1",
							label: "Tours",
							url: "/tours",
							children: [],
						},
					],
				},
				cacheHint: { tags: ["menu"] },
			};
		};

		const localizePath = (locale: Locale, path = "/") =>
			locale === "en" ? path : `/it${path === "/" ? "/" : path}`;

		const framePromise = loadSiteChromeFrame("en", {
			localizePath,
			loadSettings,
			loadMenu,
		});

		await Promise.resolve();
		assert.equal(settingsStarted, true);
		assert.equal(menuStarted, true);

		settingsGate.resolve();
		menuGate.resolve();

		const frame = await framePromise;
		assert.equal(frame.identity.siteTitle, "Spaghetti ABC");
		assert.equal(frame.identity.siteTagline, "Puglia");
		assert.deepEqual(
			frame.navItems.map((item) => ({ label: item.label, url: item.url })),
			[{ label: "Tours", url: "/tours" }],
		);
		assert.deepEqual(frame.cacheHints, [
			{ tags: ["settings"] },
			{ tags: ["menu"] },
		]);
	});

	it("localizes nav urls and falls back identity defaults", async () => {
		const frame = await loadSiteChromeFrame("it", {
			loadSettings: async () => ({
				data: null,
				cacheHint: { tags: ["settings"] },
			}),
			loadMenu: async () => ({
				data: {
					items: [
						{
							id: "1",
							label: "Tour",
							url: "/tours",
							children: [],
						},
					],
				},
				cacheHint: { tags: ["menu"] },
			}),
			localizePath: (locale, path = "/") => {
				const body = !path || path === "/" ? "" : path.replace(/^\//, "");
				if (locale === "en") return body ? `/${body}` : "/";
				return body ? `/it/${body}` : "/it/";
			},
		});

		assert.equal(frame.identity.siteTitle, "My Site");
		assert.equal(frame.navItems[0]?.url, "/it/tours");
	});
});
