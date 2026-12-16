import { getEmDashEntry } from "emdash";
import type { ResolveEntryId } from "../public-locale-availability";

/** Live EmDash adapter: slug → database id for hidden-locale pairing. */
export const emdashResolveEntryId: ResolveEntryId = async (
	collection,
	slug,
	locale,
) => {
	const { entry, error } = await getEmDashEntry(collection, slug, { locale });
	if (error || !entry) return null;
	const id = entry.data?.id;
	return typeof id === "string" && id.length > 0 ? id : null;
};
