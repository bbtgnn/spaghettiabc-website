import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

function fmtBytes(n) {
	if (n < 1024) return `${n} B`;
	if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
	return `${(n / 1024 ** 2).toFixed(2)} MB`;
}

/**
 * Rasterize one of Chiara's SVG masters to WebP and log the result.
 *
 * Why offline sharp, not Astro Image on SVG: Astro cannot SVG→WebP; Workers must not
 * run this conversion.
 *
 * @param {{
 *   input: string;
 *   output: string;
 *   size: { width: number } | { height: number };
 *   density?: number;
 *   quality?: number;
 *   effort?: number;
 * }} job
 */
export async function svgToWebp({ input, output, size, density, quality = 82, effort = 6 }) {
	await mkdir(path.dirname(output), { recursive: true });

	// unlimited: some masters embed large base64 payloads past libxml's default limit.
	const { width, height, size: after } = await sharp(input, { unlimited: true, density })
		.resize({ ...size, withoutEnlargement: false })
		.webp({ quality, alphaQuality: 90, effort })
		.toFile(output);

	const { size: before } = await stat(input);
	console.log(
		`${path.basename(input)}: ${fmtBytes(before)} SVG → ${fmtBytes(after)} WebP ` +
			`(${width}×${height}, q=${quality})`,
	);
}
