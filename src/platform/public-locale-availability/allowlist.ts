/**
 * Flip this allowlist to re-enable a locale without deleting content.
 * CMS/Astro stay bilingual (ADR 0013); this is public exposure only.
 */
export const PUBLIC_LOCALES = ["en"] as const;

export type PublicLocale = (typeof PUBLIC_LOCALES)[number];

export function isPublicLocale(code: string | undefined | null): boolean {
	if (!code) return false;
	return (PUBLIC_LOCALES as readonly string[]).includes(code);
}

export type LocaleSwitcherPolicy =
	| { kind: "omit" }
	| { kind: "show"; locales: readonly PublicLocale[] };

/** Omit the language switcher when only one locale is public. */
export function localeSwitcherPolicy(): LocaleSwitcherPolicy {
	if (PUBLIC_LOCALES.length <= 1) return { kind: "omit" };
	return { kind: "show", locales: PUBLIC_LOCALES };
}
