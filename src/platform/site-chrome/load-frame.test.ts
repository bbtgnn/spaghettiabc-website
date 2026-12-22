import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	loadSiteChromeFrame,
	resolveSiteChromeBusiness,
	type LoadFooterMenu,
	type LoadPrimaryMenu,
	type LoadSettings,
	type LoadSiteGlobals,
} from "./load-frame.ts";
import type { Locale } from "../i18n/ui";

function deferred<T>() {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>((res) => {
		resolve = res;
	});
	return { promise, resolve };
}

describe("resolveSiteChromeBusiness", () => {
	it("trims and drops blank business fields", () => {
		assert.deepEqual(
			resolveSiteChromeBusiness({
				business_name: "  Spaghetti ABC  ",
				business_address: "\n",
				vat_number: "IT123",
				contact_email: null,
			}),
			{
				businessName: "Spaghetti ABC",
				businessAddress: null,
				vatNumber: "IT123",
				contactEmail: null,
			},
		);
	});
});

describe("loadSiteChromeFrame", () => {
	it("pairs settings, menus, and site_globals so none waits on another", async () => {
		const settingsGate = deferred<void>();
		const menuGate = deferred<void>();
		const footerGate = deferred<void>();
		const globalsGate = deferred<void>();
		let settingsStarted = false;
		let menuStarted = false;
		let footerStarted = false;
		let globalsStarted = false;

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
							url: "/experiences",
							children: [],
						},
					],
				},
				cacheHint: { tags: ["menu"] },
			};
		};

		const loadFooterMenu: LoadFooterMenu = async () => {
			footerStarted = true;
			await footerGate.promise;
			return {
				data: {
					items: [
						{
							id: "f1",
							label: "Explore",
							url: "#",
							children: [
								{
									id: "f1a",
									label: "Tours",
									url: "/experiences",
									children: [],
								},
							],
						},
					],
				},
				cacheHint: { tags: ["footer-menu"] },
			};
		};

		const loadSiteGlobals: LoadSiteGlobals = async () => {
			globalsStarted = true;
			await globalsGate.promise;
			return {
				data: {
					business_name: "Flavia Giordano",
					vat_number: "IT00000000000",
					tour_cta_title: "Tailored experience?",
					tour_cta_button_label: "Contact me",
				},
				cacheHint: { tags: ["site_globals"] },
			};
		};

		const localizePath = (locale: Locale, path = "/") =>
			locale === "en" ? path : `/it${path === "/" ? "/" : path}`;

		const framePromise = loadSiteChromeFrame("en", {
			localizePath,
			loadSettings,
			loadMenu,
			loadFooterMenu,
			loadSiteGlobals,
		});

		await Promise.resolve();
		assert.equal(settingsStarted, true);
		assert.equal(menuStarted, true);
		assert.equal(footerStarted, true);
		assert.equal(globalsStarted, true);

		settingsGate.resolve();
		menuGate.resolve();
		footerGate.resolve();
		globalsGate.resolve();

		const frame = await framePromise;
		assert.equal(frame.identity.siteTitle, "Spaghetti ABC");
		assert.equal(frame.identity.siteTagline, "Puglia");
		assert.deepEqual(
			frame.navItems.map((item) => ({ label: item.label, url: item.url })),
			[{ label: "Tours", url: "/experiences" }],
		);
		assert.equal(frame.footerItems[0]?.label, "Explore");
		assert.equal(frame.footerItems[0]?.children?.[0]?.url, "/experiences");
		assert.deepEqual(frame.business, {
			businessName: "Flavia Giordano",
			businessAddress: null,
			vatNumber: "IT00000000000",
			contactEmail: null,
		});
		assert.equal(frame.tourCta?.title, "Tailored experience?");
		assert.equal(frame.tourCta?.buttonLabel, "Contact me");
		assert.deepEqual(frame.cacheHints, [
			{ tags: ["settings"] },
			{ tags: ["menu"] },
			{ tags: ["footer-menu"] },
			{ tags: ["site_globals"] },
		]);
	});

	it("localizes nav and footer child urls and falls back identity defaults", async () => {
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
							url: "/experiences",
							children: [],
						},
					],
				},
				cacheHint: { tags: ["menu"] },
			}),
			loadFooterMenu: async () => ({
				data: {
					items: [
						{
							id: "f1",
							label: "Scopri",
							url: "#",
							children: [
								{
									id: "f1a",
									label: "Tour",
									url: "/experiences",
									children: [],
								},
							],
						},
					],
				},
				cacheHint: { tags: ["footer-menu"] },
			}),
			loadSiteGlobals: async () => ({
				data: null,
				cacheHint: { tags: ["site_globals"] },
			}),
			localizePath: (locale, path = "/") => {
				const body = !path || path === "/" ? "" : path.replace(/^\//, "");
				if (locale === "en") return body ? `/${body}` : "/";
				if (path === "#") return "#";
				return body ? `/it/${body}` : "/it/";
			},
		});

		assert.equal(frame.identity.siteTitle, "My Site");
		assert.equal(frame.navItems[0]?.url, "/it/experiences");
		assert.equal(frame.footerItems[0]?.children?.[0]?.url, "/it/experiences");
		assert.deepEqual(frame.business, {
			businessName: null,
			businessAddress: null,
			vatNumber: null,
			contactEmail: null,
		});
	});
});
