#!/usr/bin/env node
/**
 * Rasterize partner-logo SVGs → WebP for CMS seed media.
 *
 * Sources (edit these, then re-run): src/assets/illustrations/source/{BBC,TEDx,Untold_Italy,...}.svg
 * Outputs (homepage seed `$media.file`): seed/media/collaborazioni-logos/*.webp
 *
 * Why offline sharp, not Astro Image on SVG: Astro cannot SVG→WebP; Workers must not
 * run this conversion. Re-run after Chiara drops new masters.
 *
 * Height 480px: marquee logos render at 3.75rem (60px) CSS, so ~8× covers 3× screens
 * and stays in the same range as the previous seed logos (~450–1400px tall).
 *
 * Usage: npm run assets:logos-webp
 * Env:   LOGO_WEBP_QUALITY (default 82), LOGO_WEBP_EFFORT (default 6)
 */
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = path.join(root, "src/assets/illustrations/source");
const outDir = path.join(root, "seed/media/collaborazioni-logos");

const quality = Number(process.env.LOGO_WEBP_QUALITY) || 82;
const effort = Number(process.env.LOGO_WEBP_EFFORT) || 6;
const HEIGHT = 480;

/** @type {{ source: string; output: string }[]} */
const jobs = [
	{ source: "BBC.svg", output: "logo_bbc.webp" },
	{ source: "Channel_9_Australia.svg", output: "logo_channel_9_australia.webp" },
	{ source: "Ministero_Affari_Esteri_MAECI.svg", output: "logo_maeci.webp" },
	{ source: "TEDx.svg", output: "logo_tedx.webp" },
	{ source: "Untold_Italy.svg", output: "logo_untold_italy.webp" },
];

function fmtBytes(n) {
	if (n < 1024) return `${n} B`;
	if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
	return `${(n / 1024 ** 2).toFixed(2)} MB`;
}

await mkdir(outDir, { recursive: true });

for (const { source, output } of jobs) {
	const input = path.join(sourceDir, source);
	const dest = path.join(outDir, output);
	const before = (await stat(input)).size;

	await sharp(input, { unlimited: true, density: 300 })
		.resize({ height: HEIGHT, withoutEnlargement: false })
		.webp({ quality, alphaQuality: 90, effort })
		.toFile(dest);

	const after = (await stat(dest)).size;
	const meta = await sharp(dest).metadata();
	console.log(
		`${source}: ${fmtBytes(before)} SVG → ${fmtBytes(after)} WebP ` +
			`(${meta.width}×${meta.height}, q=${quality})`,
	);
}
