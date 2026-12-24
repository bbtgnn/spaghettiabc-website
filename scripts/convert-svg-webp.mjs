#!/usr/bin/env node
/**
 * Rasterize Chiara's SVG masters → WebP: illustrations for `astro:assets`, partner logos for the seed.
 *
 * Sources (edit these, then re-run): src/assets/illustrations/source/*.svg
 * Outputs:
 *   src/assets/illustrations/*.webp — imported by hero / SectionOrnament / libro / tour CTA / newsletter cards
 *   seed/content/media/partner-logos/*.webp — `$media.file` in seed/content/homepage.json
 *
 * Why offline sharp, not Astro Image on SVG: Astro cannot SVG→WebP; Workers must not
 * run this conversion. `npm run dev` runs it before seeding.
 *
 * Sizes (CSS layout × 2–3x; SVG is vector so higher than viewBox is fine):
 *   hero-desktop — max stage is 54rem (864px) → 1728
 *   hero-mobile  — ≤424px + gutter/bleed ≈ ~500px CSS → 1000
 *   follow cards — 128×128 masters shown ~4.5rem CSS → 384
 *   density jobs — SVG × ORNAMENT_DENSITY × optional per-name scale (ornaments + libro vine + tour CTA)
 *   partner logos — at most 3.75rem (60px) tall → 240 high, 4×
 *
 * Usage: npm run assets:webp
 * Env:   WEBP_QUALITY (default 82), WEBP_EFFORT (default 6)
 */
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = path.join(root, "src/assets/illustrations/source");
const illustrationsDir = path.join(root, "src/assets/illustrations");
const logosDir = path.join(root, "seed/content/media/partner-logos");

const quality = Number(process.env.WEBP_QUALITY) || 82;
const effort = Number(process.env.WEBP_EFFORT) || 6;

/** Must match SectionOrnament (WebP px → design units). */
const ORNAMENT_DENSITY = 3;

/**
 * Per-ornament display nudge baked into WebP width (pesci / foglie / pumi read small at 1×).
 * Libro vine (`pomodori-vite`) is density-only — do not add a scale here.
 * @type {Record<string, number>}
 */
const ornamentDisplayScale = {
	pesci: 1.2,
	"pomodori-foglie": 1.2,
	pumi: 1.2,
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
	"pumi",
	"ragazza-pomodori",
];

const LOGO_HEIGHT = 240;

/** @type {{ name: string; output: string }[]} */
const logoJobs = [
	{ name: "bbc", output: "logo_bbc.webp" },
	{ name: "channel-9-australia", output: "logo_channel_9_australia.webp" },
	{ name: "ministero-affari-esteri-maeci", output: "logo_maeci.webp" },
	{ name: "tedx", output: "logo_tedx.webp" },
	{ name: "untold-italy", output: "logo_untold_italy.webp" },
];

/** Design width from SVG `viewBox` or `width` (Chiara’s export units). */
function svgDesignWidth(svgText) {
	const viewBox = svgText.match(/viewBox=["']\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)/);
	if (viewBox) return Number(viewBox[3]);
	const width = svgText.match(/\bwidth=["']([\d.]+)/);
	if (width) return Number(width[1]);
	throw new Error("SVG has no viewBox or width");
}

function fmtBytes(n) {
	if (n < 1024) return `${n} B`;
	if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
	return `${(n / 1024 ** 2).toFixed(2)} MB`;
}

/**
 * @param {string} name SVG master, without extension
 * @param {string} output
 * @param {{ width: number } | { height: number }} size
 * @param {number} [density] DPI the SVG is rasterized at before resizing
 */
async function convert(name, output, size, density) {
	const input = path.join(sourceDir, `${name}.svg`);
	// unlimited: Frame 5/6 masters embed large base64 payloads past libxml's default limit.
	const result = await sharp(input, { unlimited: true, density })
		.resize({ ...size, withoutEnlargement: false })
		.webp({ quality, alphaQuality: 90, effort })
		.toFile(output);
	const { size: before } = await stat(input);
	console.log(
		`${name}: ${fmtBytes(before)} SVG → ${fmtBytes(result.size)} WebP ` +
			`(${result.width}×${result.height}, q=${quality})`,
	);
}

for (const { name, width } of [...heroJobs, ...followCardJobs]) {
	await convert(name, path.join(illustrationsDir, `${name}.webp`), { width });
}

for (const name of densityNames) {
	const svgText = await readFile(path.join(sourceDir, `${name}.svg`), "utf8");
	const scale = ornamentDisplayScale[name] ?? 1;
	const width = Math.round(svgDesignWidth(svgText) * ORNAMENT_DENSITY * scale);
	await convert(name, path.join(illustrationsDir, `${name}.webp`), { width });
}

for (const { name, output } of logoJobs) {
	await convert(name, path.join(logosDir, output), { height: LOGO_HEIGHT }, 300);
}
