/**
 * Public locale availability (ADR 0013) — which locales the public site
 * exposes (routes, switcher, SEO). Distinct from CMS/Astro bilingual locales.
 * Flip this allowlist to re-enable a locale without deleting content.
 */

export const PUBLIC_LOCALES = ["en"] as const;

export type PublicLocale = (typeof PUBLIC_LOCALES)[number];

export function isPublicLocale(code: string | undefined | null): boolean {
	if (!code) return false;
	return (PUBLIC_LOCALES as readonly string[]).includes(code);
}

/** True when the language switcher should be omitted from Site Chrome. */
export function showPublicLocaleSwitcher(): boolean {
	return PUBLIC_LOCALES.length > 1;
}
