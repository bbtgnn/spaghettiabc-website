import {
	getMenuWithCacheHint,
	getSiteSettingsWithCacheHint,
	type CacheHint,
	type MenuItem,
} from "emdash";
import type { Locale } from "../../i18n/ui.ts";
import {
	resolveStarterSiteIdentity,
	type SiteIdentity,
	type StarterSiteIdentitySettings,
} from "../site-identity.ts";

export type SiteChromeNavItem = Pick<MenuItem, "label" | "url" | "target"> &
	Partial<Omit<MenuItem, "label" | "url" | "target">>;

export type SiteChromeFrame = {
	identity: SiteIdentity;
	navItems: SiteChromeNavItem[];
	cacheHints: CacheHint[];
};

export type LoadSettings = () => Promise<{
	data?: StarterSiteIdentitySettings | null;
	cacheHint: CacheHint;
}>;

export type LoadPrimaryMenu = (locale: Locale) => Promise<{
	data?: { items?: MenuItem[] } | null;
	cacheHint: CacheHint;
}>;

export type LocalizePath = (locale: Locale, path?: string) => string;

export type LoadSiteChromeFrameOptions = {
	/** Injected so this module stays free of `astro:i18n` (testable in node:test). */
	localizePath: LocalizePath;
	loadSettings?: LoadSettings;
	loadMenu?: LoadPrimaryMenu;
};

async function defaultLoadSettings(): Promise<{
	data?: StarterSiteIdentitySettings | null;
	cacheHint: CacheHint;
}> {
	const result = await getSiteSettingsWithCacheHint();
	return { data: result.data, cacheHint: result.cacheHint };
}

async function defaultLoadMenu(locale: Locale): Promise<{
	data?: { items?: MenuItem[] } | null;
	cacheHint: CacheHint;
}> {
	const result = await getMenuWithCacheHint("primary", { locale });
	return { data: result.data, cacheHint: result.cacheHint };
}

/**
 * One shell-side resolve: site identity + primary nav in parallel, so SEO and
 * Site Chrome share identity and the menu does not wait behind a second settings fetch.
 */
export async function loadSiteChromeFrame(
	locale: Locale,
	options: LoadSiteChromeFrameOptions,
): Promise<SiteChromeFrame> {
	const loadSettings = options.loadSettings ?? defaultLoadSettings;
	const loadMenu = options.loadMenu ?? defaultLoadMenu;
	const { localizePath } = options;

	const [settingsResult, menuResult] = await Promise.all([
		loadSettings(),
		loadMenu(locale),
	]);

	const identity = resolveStarterSiteIdentity(settingsResult.data ?? undefined);
	const navItems = (menuResult.data?.items ?? []).map((item) => ({
		...item,
		url: localizePath(locale, item.url),
	}));

	return {
		identity,
		navItems,
		cacheHints: [settingsResult.cacheHint, menuResult.cacheHint],
	};
}
