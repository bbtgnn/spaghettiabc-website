#!/usr/bin/env node
/**
 * Rasterize illustration SVGs → WebP for `astro:assets`.
 *
 * Sources (edit these, then re-run): src/assets/illustrations/source/*.svg
 * Outputs (imported by hero / SectionOrnament / libro / tour CTA / newsletter cards): src/assets/illustrations/*.webp
 *
 * Widths (CSS layout × 2–3x; SVG is vector so higher than viewBox is fine):
 *   hero-desktop — max stage is 54rem (864px) → 1728
 *   hero-mobile  — ≤424px + gutter/bleed ≈ ~500px CSS → 1000
 *   follow cards — 128×128 masters shown ~4.5rem CSS → 384
 *   density jobs — SVG × ORNAMENT_DENSITY × optional per-name scale (ornaments + libro vine + tour CTA)
 *
 * Usage: npm run assets:illustrations-webp
 * Env:   HERO_WEBP_QUALITY (default 82), HERO_WEBP_EFFORT (default 6)
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { svgToWebp } from "./lib/svg-to-webp.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = path.join(root, "src/assets/illustrations/source");
const outDir = path.join(root, "src/assets/illustrations");

const quality = Number(process.env.HERO_WEBP_QUALITY) || 82;
const effort = Number(process.env.HERO_WEBP_EFFORT) || 6;

/** Must match SectionOrnament (WebP px → design units). */
const ORNAMENT_DENSITY = 3;

/**
 * Per-ornament display nudge baked into WebP width (pesci / foglie read small at 1×).
 * Libro vine (`pomodori-vite`) is density-only — do not add a scale here.
 * @type {Record<string, number>}
 */
const ornamentDisplayScale = {
	pesci: 1.2,
	"pomodori-foglie": 1.2,
};

/** @type {{ name: string; width: number }[]} */
const heroJobs = [
	{ name: "hero-desktop", width: 1728 },
	{ name: "hero-mobile", width: 1000 },
];

/** Homepage follow-card illustrations (128×128 masters; not ornaments). */
const followCardJobs = [
	{ name: "icon-instagram", width: 384 },
	{ name: "icon-newsletter", width: 384 },
	{ name: "icon-blog", width: 384 },
];

/** Section ornaments + libro vine + tour CTA (same density pipeline; not all are SectionOrnament names). */
const densityNames = [
	"mandarini",
	"nodi",
	"pesci",
	"pomodori-foglie",
	"pomodori-vite",
	"ragazza-pomodori",
];

/** Design width from SVG `viewBox` or `width` (Chiara’s export units). */
function svgDesignWidth(svgText) {
	const viewBox = svgText.match(/viewBox=["']\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)/);
	if (viewBox) return Number(viewBox[3]);
	const width = svgText.match(/\bwidth=["']([\d.]+)/);
	if (width) return Number(width[1]);
	throw new Error("SVG has no viewBox or width");
}

/** @type {{ name: string; width: number }[]} */
const jobs = [...heroJobs, ...followCardJobs];
for (const name of densityNames) {
	const svgText = await readFile(path.join(sourceDir, `${name}.svg`), "utf8");
	const scale = ornamentDisplayScale[name] ?? 1;
	jobs.push({
		name,
		width: Math.round(svgDesignWidth(svgText) * ORNAMENT_DENSITY * scale),
	});
}

for (const { name, width } of jobs) {
	await svgToWebp({
		input: path.join(sourceDir, `${name}.svg`),
		output: path.join(outDir, `${name}.webp`),
		size: { width },
		quality,
		effort,
	});
}
