import {
	getMenuWithCacheHint,
	getSiteSettingsWithCacheHint,
	type CacheHint,
	type MenuItem,
} from "emdash";
import type { Locale } from "../i18n/ui.ts";
import {
	resolveTourCtaCard,
	type TourCtaCard,
	type TourCtaSource,
} from "../impostazioni-sito/tour-cta.ts";
import { loadImpostazioniSito } from "../impostazioni-sito/load.ts";
import {
	resolveStarterSiteIdentity,
	type SiteIdentity,
	type StarterSiteIdentitySettings,
} from "./site-identity.ts";

export type SiteChromeNavItem = Pick<MenuItem, "label" | "url" | "target"> &
	Partial<Omit<MenuItem, "label" | "url" | "target" | "children">> & {
		children?: SiteChromeNavItem[];
	};

/** Shared business identity for the public footer (P.IVA / D.Lgs. 70/2003). */
export type SiteChromeBusiness = {
	businessName: string | null;
	businessAddress: string | null;
	vatNumber: string | null;
	contactEmail: string | null;
};

export type SiteChromeFrame = {
	identity: SiteIdentity;
	navItems: SiteChromeNavItem[];
	footerItems: SiteChromeNavItem[];
	business: SiteChromeBusiness;
	/** Tailored-experience CTA from Impostazioni sito; omit when title empty. */
	tourCta?: TourCtaCard;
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

export type LoadFooterMenu = LoadPrimaryMenu;

export type SiteGlobalsBusinessSource = {
	business_name?: string | null;
	business_address?: string | null;
	vat_number?: string | null;
	contact_email?: string | null;
};

export type SiteGlobalsFrameSource = SiteGlobalsBusinessSource &
	TourCtaSource["data"];

export type LoadSiteGlobals = (locale: Locale) => Promise<{
	data?: SiteGlobalsFrameSource | null;
	edit?: TourCtaSource["edit"];
	cacheHint: CacheHint;
}>;

export type LocalizePath = (locale: Locale, path?: string) => string;

export type LoadSiteChromeFrameOptions = {
	/** Injected so this module stays free of `astro:i18n` (testable in node:test). */
	localizePath: LocalizePath;
	loadSettings?: LoadSettings;
	loadMenu?: LoadPrimaryMenu;
	loadFooterMenu?: LoadFooterMenu;
	loadSiteGlobals?: LoadSiteGlobals;
};

async function defaultLoadSettings(): Promise<{
	data?: StarterSiteIdentitySettings | null;
	cacheHint: CacheHint;
}> {
	const result = await getSiteSettingsWithCacheHint();
	return { data: result.data, cacheHint: result.cacheHint };
}

async function loadMenuBySlug(
	slug: "primary" | "footer",
	locale: Locale,
): Promise<{
	data?: { items?: MenuItem[] } | null;
	cacheHint: CacheHint;
}> {
	const result = await getMenuWithCacheHint(slug, { locale });
	return { data: result.data, cacheHint: result.cacheHint };
}

const defaultLoadMenu: LoadPrimaryMenu = (locale) =>
	loadMenuBySlug("primary", locale);

const defaultLoadFooterMenu: LoadFooterMenu = (locale) =>
	loadMenuBySlug("footer", locale);

async function defaultLoadSiteGlobals(locale: Locale): Promise<{
	data?: SiteGlobalsFrameSource | null;
	edit?: TourCtaSource["edit"];
	cacheHint: CacheHint;
}> {
	const result = await loadImpostazioniSito(locale);
	return {
		data: result.entry?.data ?? null,
		edit: result.entry?.edit,
		cacheHint: result.cacheHint,
	};
}

function trimOrNull(value: string | null | undefined): string | null {
	if (typeof value !== "string") return null;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : null;
}

/** Normalize site_globals business fields for the footer (empty → omitted). */
export function resolveSiteChromeBusiness(
	source: SiteGlobalsBusinessSource | null | undefined,
): SiteChromeBusiness {
	return {
		businessName: trimOrNull(source?.business_name),
		businessAddress: trimOrNull(source?.business_address),
		vatNumber: trimOrNull(source?.vat_number),
		contactEmail: trimOrNull(source?.contact_email),
	};
}

function localizeNavItem(
	item: MenuItem,
	locale: Locale,
	localizePath: LocalizePath,
): SiteChromeNavItem {
	return {
		...item,
		url: localizePath(locale, item.url),
		children: item.children?.map((child) =>
			localizeNavItem(child, locale, localizePath),
		),
	};
}

/**
 * One shell-side resolve: site identity + primary nav + footer menu + business
 * details in parallel, so SEO and Site Chrome share one frame fetch.
 */
export async function loadSiteChromeFrame(
	locale: Locale,
	options: LoadSiteChromeFrameOptions,
): Promise<SiteChromeFrame> {
	const loadSettings = options.loadSettings ?? defaultLoadSettings;
	const loadMenu = options.loadMenu ?? defaultLoadMenu;
	const loadFooterMenu = options.loadFooterMenu ?? defaultLoadFooterMenu;
	const loadSiteGlobals = options.loadSiteGlobals ?? defaultLoadSiteGlobals;
	const { localizePath } = options;

	const [settingsResult, menuResult, footerMenuResult, globalsResult] =
		await Promise.all([
			loadSettings(),
			loadMenu(locale),
			loadFooterMenu(locale),
			loadSiteGlobals(locale),
		]);

	const identity = resolveStarterSiteIdentity(settingsResult.data ?? undefined);
	const navItems = (menuResult.data?.items ?? []).map((item) =>
		localizeNavItem(item, locale, localizePath),
	);
	const footerItems = (footerMenuResult.data?.items ?? []).map((item) =>
		localizeNavItem(item, locale, localizePath),
	);

	const tourCta = resolveTourCtaCard(
		globalsResult.data
			? { data: globalsResult.data, edit: globalsResult.edit }
			: null,
	);

	return {
		identity,
		navItems,
		footerItems,
		business: resolveSiteChromeBusiness(globalsResult.data),
		tourCta,
		cacheHints: [
			settingsResult.cacheHint,
			menuResult.cacheHint,
			footerMenuResult.cacheHint,
			globalsResult.cacheHint,
		],
	};
}
