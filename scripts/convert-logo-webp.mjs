#!/usr/bin/env node
/**
 * Rasterize partner-logo SVGs → WebP for CMS seed media.
 *
 * Sources (edit these, then re-run): src/assets/illustrations/source/{BBC,TEDx,Untold_Italy,...}.svg
 * Outputs (homepage seed `$media.file`): seed/media/collaborazioni-logos/*.webp
 *
 * Height 480px: marquee logos render at 3.75rem (60px) CSS, so ~8× leaves
 * ample room above 3× screens.
 *
 * Usage: npm run assets:logos-webp
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { svgToWebp } from "./lib/svg-to-webp.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = path.join(root, "src/assets/illustrations/source");
const outDir = path.join(root, "seed/media/collaborazioni-logos");

const HEIGHT = 480;

/** @type {{ source: string; output: string }[]} */
const jobs = [
	{ source: "BBC.svg", output: "logo_bbc.webp" },
	{ source: "Channel_9_Australia.svg", output: "logo_channel_9_australia.webp" },
	{ source: "Ministero_Affari_Esteri_MAECI.svg", output: "logo_maeci.webp" },
	{ source: "TEDx.svg", output: "logo_tedx.webp" },
	{ source: "Untold_Italy.svg", output: "logo_untold_italy.webp" },
];

for (const { source, output } of jobs) {
	await svgToWebp({
		input: path.join(sourceDir, source),
		output: path.join(outDir, output),
		size: { height: HEIGHT },
		density: 300,
	});
}
