#!/usr/bin/env node
/**
 * Rasterize illustration SVGs → WebP for `astro:assets`.
 *
 * Sources (edit these, then re-run): src/assets/illustrations/source/*.svg
 * Outputs (imported by hero / SectionOrnament): src/assets/illustrations/*.webp
 *
 * Why offline sharp, not Astro Image on SVG: Astro cannot SVG→WebP; Workers must not
 * run this conversion. Re-run after Chiara drops new masters.
 *
 * Widths (CSS layout × 2–3x; SVG is vector so higher than viewBox is fine):
 *   hero-desktop — max stage is 54rem (864px) → 1728
 *   hero-mobile  — ≤424px + gutter/bleed ≈ ~500px CSS → 1000
 *   ornaments    — section ornament long edge ≤11.7rem (~187px) → 720
 *
 * Usage: npm run assets:hero-webp
 * Env:   HERO_WEBP_QUALITY (default 82), HERO_WEBP_EFFORT (default 6)
 */
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = path.join(root, "src/assets/illustrations/source");
const outDir = path.join(root, "src/assets/illustrations");

const quality = Number(process.env.HERO_WEBP_QUALITY) || 82;
const effort = Number(process.env.HERO_WEBP_EFFORT) || 6;

/** @type {{ name: string; width: number }[]} */
const jobs = [
	{ name: "hero-desktop", width: 1728 },
	{ name: "hero-mobile", width: 1000 },
	{ name: "mandarini", width: 720 },
	{ name: "nodi", width: 720 },
	{ name: "pesci", width: 720 },
	{ name: "pomodori-foglie", width: 720 },
];

function fmtBytes(n) {
	if (n < 1024) return `${n} B`;
	if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
	return `${(n / 1024 ** 2).toFixed(2)} MB`;
}

await mkdir(outDir, { recursive: true });

for (const { name, width } of jobs) {
	const input = path.join(sourceDir, `${name}.svg`);
	const output = path.join(outDir, `${name}.webp`);
	const before = (await stat(input)).size;

	// unlimited: Frame 5/6 masters embed large base64 payloads past libxml's default limit.
	await sharp(input, { unlimited: true })
		.resize({ width, withoutEnlargement: false })
		.webp({ quality, alphaQuality: 90, effort })
		.toFile(output);

	const after = (await stat(output)).size;
	const meta = await sharp(output).metadata();
	console.log(
		`${name}: ${fmtBytes(before)} SVG → ${fmtBytes(after)} WebP ` +
			`(${meta.width}×${meta.height}, q=${quality})`,
	);
}
