import type { PageContentBlock } from "../../../emdash-env";

const PRIVACY_PROSE_KEY = /-privacy-prose$/;

/** Intro blocks vs seed privacy prose (`*_privacy-prose` keys) for the form notice. */
export function splitContactPageContent(
	content: readonly PageContentBlock[] | null | undefined,
): {
	intro: PageContentBlock[];
	privacyProse: Extract<PageContentBlock, { _type: "editorial_prose" }> | null;
} {
	const blocks = Array.isArray(content) ? content : [];
	const intro: PageContentBlock[] = [];
	let privacyProse: Extract<PageContentBlock, { _type: "editorial_prose" }> | null =
		null;

	for (const block of blocks) {
		if (
			block._type === "editorial_prose" &&
			PRIVACY_PROSE_KEY.test(block._key ?? "")
		) {
			privacyProse = block;
			continue;
		}
		intro.push(block);
	}

	return { intro, privacyProse };
}
