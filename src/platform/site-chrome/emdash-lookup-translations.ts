import { getTranslations } from "emdash";
import type { LookupTranslations } from "./locale-switch-href.ts";

/** Live EmDash adapter for `localeSwitchHref` call sites (Base, Site Chrome). */
export const emdashLookupTranslations: LookupTranslations = async (
	collection,
	id,
) => {
	const { translations, error } = await getTranslations(collection, id);
	return { translations, error };
};
