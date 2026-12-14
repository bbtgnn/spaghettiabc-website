/** SSR stack so nested SitePortableText roots get the correct lightbox group. */
export type PtImageContext = {
	groupId: string;
	indexByKey: Map<string, number>;
};

const stack: PtImageContext[] = [];

export function pushPtImageContext(ctx: PtImageContext): void {
	stack.push(ctx);
}

export function popPtImageContext(): void {
	stack.pop();
}

export function currentPtImageContext(): PtImageContext | undefined {
	return stack[stack.length - 1];
}

export function buildPtImageContext(
	value: unknown,
	groupId: string,
): PtImageContext {
	const indexByKey = new Map<string, number>();
	if (!Array.isArray(value)) {
		return { groupId, indexByKey };
	}
	let index = 0;
	for (const block of value) {
		if (
			block &&
			typeof block === "object" &&
			(block as { _type?: string })._type === "image" &&
			typeof (block as { _key?: string })._key === "string"
		) {
			indexByKey.set((block as { _key: string })._key, index++);
		}
	}
	return { groupId, indexByKey };
}