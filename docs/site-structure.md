# Site structure

Where each part of the site lives, plus the rules the code cannot show. For detail, read the code these sections point at. Terms are in [`GLOSSARY.md`](../GLOSSARY.md); the reasons behind the shape are in [`docs/adr/`](adr/README.md).

## Map

- **Pages:** `src/pages/`, one per Glossary surface (Homepage, Catalogo Tour, Scheda Tour, Scheda Edizione, Formazione, Catalogo Blog, Articolo, Catalogo Ricette, Scheda Ricetta, Modulo contatti). Prefixed locale folders are generated when those locales are active. Routes stay thin: fetch, SEO, compose surfaces only.
- **Platform:** `src/platform/` — Public route map (`public-routes.ts`), locale UI (`i18n/`), shared tokens (`styles/theme.css`), Site Chrome (`site-chrome/`), back link (`back-link/`), catalog pager and numbered `?page=` paging (`catalog-pager/`), Consent Gate (`consent-gate/` + `POST /api/consent`), Impostazioni sito load (`impostazioni-sito/`).
- **Surfaces:** `src/surfaces/` — glossary-owned Modello + Astro + scoped CSS + tests per folder:
  - `homepage/` — `homepage.ts`, Sezioni (`sezioni/sezione-*.astro`), `partner-logo-marquee.astro`, `partner-logo-item.astro`
  - `tour/teaser/` — shared tour cards for Catalogo and Sezione Tour (CTA title and button label from Impostazioni sito); `tour-card-shell.astro` owns spacing and text sizing, `tour-card.astro` (experience) and `tour-cta-card.astro` (contact) fill its slots
  - `tour/catalogo/` — `catalogo-tour.ts` + `catalogo-tour.astro`
  - `tour/scheda/` — `scheda-tour.ts` + scheda markup; `prenotazione/` — Calendly embed, island host, client boot
  - `edizione/` — `scheda-edizione.ts` + `scheda-edizione.astro` (`parseEdizioneTitle` shared with Sezione Libro)
  - `ricetta/recipe-facts.ts` — times, servings, food lines and tool lines of a Ricetta, for Catalogo cards and Scheda Ricetta; CMS fields win over what it peels from the ingredients blob
  - `ricetta/recipe-card.ts` + `recipe-card.astro` — shared Ricetta card (prep time, rest time, diet marks from `recipes.plant_based` / `recipes.gluten_free`, card/list look) for Catalogo and related on Scheda
  - `ricetta/catalogo/` — `catalogo-ricette.ts` + `catalogo-ricette.astro`
  - `ricetta/scheda/` — `scheda-ricetta.ts` splits an entry into hero, note and one or more recipes; `scheda-ricetta.astro` places them, and `recipe-block.astro` draws each recipe; `rank-related.ts` picks the related Schede and `related-ricette.ts` loads them as the shared card shape. Posts with several inner recipes stay one URL: Curiosity under the post hero, then one photo / ingredients / method block per inner recipe. Extra photos live on `recipes.gallery`.
  - `editorial/` — `editorial-blocks.astro`, kit membership, `blocks/`
  - `blog/` — `catalogo-blog.ts` + catalogo/articolo markup
  - `contact/` — Modulo contatti page + form (`contact-page.astro`, `contact-form.astro`); submission is `plugins/contact-form`, and both import `@spaghettiabc/contact-form/form` ([ADR-0013](adr/0013-contact-form-email.md))
- **Integrations:** `src/integrations/google-reviews/` — `tour-google-social-proof.ts` + `compact-review-rail.astro` (plugin stays in `plugins/google-reviews/`).
- **Consent Gate:** `src/platform/consent-gate/` + `src/pages/api/consent/`. Third-party embeds wrap the slotted embed behind it; cookie and return-path are not reimplemented per provider ([ADR-0011](adr/0011-consent-gate.md)). Scheda Prenotazione mounts Calendly via `src/surfaces/tour/scheda/prenotazione/prenotazione-embed.astro` (`server:defer` island + gate fallback) so grant state is not baked into a cacheable tour document. Modulo contatti does the same for Turnstile (purpose `turnstile`) in `src/surfaces/contact/spam-check.astro`: only the check and submit button are the island.
- **Shell:** `src/layouts/base.astro` (document shell), Site Chrome at `src/platform/site-chrome/`, theme at `src/platform/styles/theme.css`. Identity + primary nav + footer menu + footer business resolve once in `load-frame.ts`; Impostazioni sito load through `platform/impostazioni-sito/load.ts` so chrome and pages share one fallback policy (pages that need `siteTitle` for SEO or a setting from the entry preload the frame, read `chromeFrame.impostazioniSito`, and pass the frame to `Base`). Footer Cookie settings posts `intent=withdraw` to Consent Gate; legal links use Public route map `legalPagePath` (ADR-0012). `Base` sets `data-shell="site"` on `<html>` so theme rules do not restyle EmDash admin when a prod build wrongly attaches the sheet there.
- **CMS schema:** `seed/seed.json`. **Real content:** `seed/content/`. **Demo data:** `seed/demo/`. Local EmDash plugins are in `plugins/`; admin nav settings are in `astro.config.mjs`.

## Locales

The site is English-only for now ([ADR 0016](adr/0016-temporary-en-only-site.md)). Field `translatable` flags stay so Italian can return without a schema rewrite.

- Pass the locale to every query. Read entries with `getEmDashEntryWithFallback`, and build links with `localePath()` plus Public route map helpers (`toursCatalogPath`, `tourEntryPath`, `bookEntryPath`, `blogCatalogPath`, `blogEntryPath`, `recipesCatalogPath`, `recipeEntryPath`, `trainingPath`, `contactPath`, `legalPagePath`, …).
- Pages pass `content` to `Base`, so the language switcher can find the paired entry when more than one locale is active.
- Site title and tagline are shared across locales, because EmDash 1.6 has no per-locale settings. Copy that differs per locale goes on `homepage` or Impostazioni sito (`site_globals`). The tagline is also the footer brand blurb.
- The `primary` and `footer` menus each exist once per active locale. Footer Legal links are hardcoded from `LEGAL_PAGE_SLUGS` (not menu items).

## Design

Brand tokens live in `theme.css`: pomodoro `--accent` / `--title` on warm paper (`--canvas` / `--surface` / `--surface-strong`). Faces are Fraunces / Source Serif 4 / Fira Sans.

## Newsletter

Sezione Newsletter links out; there is no signup form on the site. A plain Substack link needs no Consent Gate, but a Substack embed would. On a database that already has content, the Instagram and Newsletter cards stay hidden until their URLs are set in the admin.

## Seed

Three parts, for three destinations ([ADR-0018](adr/0018-seed-split.md)). `npm run dev:seed` starts from all of them, and so does the first `npm run dev`; `scripts/seed/load.mjs` composes them and documents each file.

| Part | What | Goes to |
|------|------|---------|
| `seed/seed.json` | Schema only | every site, through [migrations](schema-changes.md) |
| `seed/content/` | Real content | staging, with [`content:push`](deploy/content-and-backups.md#push-content-from-the-repo) |
| `seed/demo/` | Test data | your machine only |

- To add real content: `content/entries/<collection>.json` for entries, `content/terms/<taxonomy>.json` for taxonomy terms (the taxonomy itself is defined in `seed.json`), `content/pages/<slug>.md` for a page that is only text.
- `content/homepage.json` holds single fields, because the rest of the homepage entry is Flavia's. Locally they are laid over the demo homepage.
- Each public collection’s `urlPattern` must match the Public route map in `src/platform/public-routes.ts` (`/` homepage, `/experiences/{slug}`, `/books/{slug}`, `/blog/{slug}`, `/recipes/{slug}`, `/{slug}` for Pages including Formazione at `/training` and legal policies at `/privacy-policy`, `/cookies-policy`, `/terms-of-service`). `schema:check` enforces that. Admin preview and “View on site” use that pattern. `site_globals` has no page, so it has neither `urlPattern` nor `preview`. `blog.content` uses the same editorial block allowlist as `pages.content`. The Catalogo Blog lives at `/blog`. The Catalogo Ricette lives at `/recipes`. Modulo contatti at `/contact` is a fixed page with its copy in `site_globals`, not a `pages` entry.
- `libri` comes before `homepage` in `demo/demo.json`, so `featured_books` resolves.
- A reference field holds one selection per translation group: seed the same `$ref`s on both locales.
- Seed images live in the `media/` folder next to the data that uses them. Reference them with `$media.file` (path relative to `seed/`), so a branch can seed them before it merges ([ADR-0009](adr/0009-node-dev-workers-prod.md)). For `$media.url`, the seeder rejects URLs that point at loopback or private IPs.
- A new homepage or Impostazioni sito field goes right after its `form_heading_*` marker in the field array ([ADR-0006](adr/0006-form-headings.md)).
- On a database that already has content (staging D1), seeding appends new fields at the end of the editor, and flipping `translatable` on an existing field needs a wipe and reseed. Run `npx emdash export-seed` before anything destructive. Staging D1 wipe (same DB id): [`deploy/wipe-staging.md`](deploy/wipe-staging.md).
- `npx emdash types` writes `.emdash/types.ts`; the root `emdash-env.d.ts` regenerates only when the dev server starts.
