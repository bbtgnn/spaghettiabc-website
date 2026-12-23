import type { Locale } from "../i18n/ui.ts";

export type EnquiryExperience = { slug: string; title: string };

/**
 * The form posts only a slug: the title becomes the mail subject, so it must come
 * from the CMS and not from the visitor. Unknown slugs read as a general enquiry.
 */
export async function loadEnquiryExperience(
	slug: string,
	locale: Locale,
): Promise<EnquiryExperience | null> {
	const { getEmDashEntryWithFallback } = await import("../i18n/utils.ts");
	const { entry } = await getEmDashEntryWithFallback("tours", slug, { locale });
	const title = entry?.data.title?.trim();
	return title ? { slug, title } : null;
}
