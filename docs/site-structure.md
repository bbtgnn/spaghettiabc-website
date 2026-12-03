# Site structure

Where each part of the site lives, plus the rules the code cannot show. For detail, read the code these sections point at. Terms are in [`GLOSSARY.md`](../GLOSSARY.md); the reasons behind the shape are in [`docs/adr/`](adr/README.md).

## Map

- **Pages:** `src/pages/`, one per Glossary surface (Homepage, Catalogo Tour, Scheda Tour, Scheda Edizione, Formazione). `src/pages/it/**` is generated.
- **Sections and cards:** `src/components/` (homepage Sezioni are `sezione-*.astro`; Catalogo Tour body is `catalogo-tour.astro`; Scheda Tour body is `scheda-tour/scheda-tour.astro`; Scheda Edizione body is `scheda-edizione/scheda-edizione.astro`). Homepage, Catalogo, and Schede pages only fetch and SEO; presentation models live under `src/utils/` (`homepage.ts`, `catalogo-tour.ts`, `scheda-tour.ts`, `scheda-edizione.ts`).
- **Consent Gate:** `src/components/consent-gate.astro` + `src/utils/consent-gate/` + `POST /api/consent` (grant/withdraw). Third-party embeds wrap the slotted embed behind it; cookie and return-path are not reimplemented per provider ([ADR-0011](adr/0011-consent-gate.md)). Scheda Prenotazione mounts Calendly via `prenotazione-embed.astro` (`server:defer` island + gate fallback) so grant state is not baked into a cacheable tour document.
- **Shell:** `src/layouts/base.astro` (document shell), Site Chrome at `src/components/site-chrome/` (header + footer markup + chrome CSS), and `src/styles/theme.css` for shared tokens and cross-surface layout utilities. Identity + primary nav + footer menu + footer business resolve once in `src/utils/site-chrome/load-frame.ts`; Impostazioni sito (`site_globals`/`site`) load through `src/utils/impostazioni-sito/load.ts` so chrome and Scheda Tour share one fallback policy (pages that need `siteTitle` for SEO preload the frame and pass it to `Base`; Scheda injects that same promise into the frame). Footer Cookie settings posts `intent=withdraw` to Consent Gate; legal links use Public route map `legalPagePath` (ADR-0012). `Base` sets `data-shell="site"` on `<html>` so theme rules do not restyle EmDash admin when a prod build wrongly attaches the sheet there.
- **Locale helpers and UI strings:** `src/i18n/`.
- **Public route map:** `src/public-routes.ts` (collection→path, reserved segments, locale page allowlist, seed `urlPattern` check).
- **CMS schema and demo content:** `seed/seed.json`. Admin plugins are in `plugins/`; admin nav settings are in `astro.config.mjs`.

## Locales

- Pass the locale to every query. Read entries with `getEmDashEntryWithFallback`, and build links with `localePath()` plus Public route map helpers (`toursCatalogPath`, `tourEntryPath`, `bookEntryPath`, `trainingPath`, `legalPagePath`, …).
- Pages pass `content` to `Base`, so the language switcher can find the paired entry.
- Site title and tagline are shared across locales, because EmDash 1.6 has no per-locale settings. Copy that differs per locale goes on `homepage`. The tagline is also the footer brand blurb.
- The `primary` and `footer` menus each exist once per locale; add a new item to both locales of the same menu. Footer Legal links are hardcoded from `LEGAL_PAGE_SLUGS` (not menu items).

## Design

The font and palette pickers in `dev-preview-dock.astro` are dev-only previews. Production `theme.css` still uses the original walnut colours; moving a preview choice into production is a separate, explicit step.

## Newsletter

The form validates on the client and sends nothing. Add a consent checkbox together with a real provider.

## Seed

- Each public collection’s `urlPattern` must match the Public route map in `src/public-routes.ts` (`/` homepage, `/tours/{slug}`, `/books/{slug}`, `/{slug}` for Pages including Formazione at `/training` and legal policies at `/privacy-policy`, `/cookies-policy`, `/terms-of-service`). `schema:check` enforces that. Admin preview and “View on site” use that pattern. `site_globals` has no page, so it has neither `urlPattern` nor `preview`.
- `libri` comes before `homepage` in `content`, so `featured_books` resolves.
- A reference field holds one selection per translation group: seed the same `$ref`s on both locales.
- Seed images are `$media.url` links to `seed/media/` on GitHub `main`, so a new image seeds only once it is merged. The seeder rejects URLs that point at loopback or private IPs.
- A new homepage field goes right after its `form_heading_*` marker in the field array ([ADR-0006](adr/0006-form-headings.md)).
- On a database that already has content (staging D1), seeding appends new fields at the end of the editor, and flipping `translatable` on an existing field needs a wipe and reseed. Run `npx emdash export-seed` before anything destructive. Staging D1 wipe (same DB id): [`ops/wipe-staging.md`](ops/wipe-staging.md).
- `npx emdash types` writes `.emdash/types.ts`; the root `emdash-env.d.ts` regenerates only when the dev server starts.
