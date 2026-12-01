# Page composer block kit — research note

**Date:** 2026-12-01  
**Branch / worktree:** `emdash-blocks-system`  
**Status:** research only (no schema or components)

Synthesized from three parallel research passes: EmDash template inventory, cross-CMS landscape, and Spaghetti ABC site fit under ADR-0010. Mechanics of EmDash collection `blocks` (versions, nested-field limits, render map) are covered in [`emdash-blocks-system.md`](./emdash-blocks-system.md) and are cited here rather than restated.

---

## 1. Question / scope

What **small, coherent v1 set of collection `blockTypes`** should Spaghetti ABC seed for:

- freeform **`pages`** entries (`urlPattern: "/{slug}"`, translatable `content` of type `blocks`), including Formazione as a page at `/training`;
- **`libri.content` only** (same shared types; Scheda Edizione chrome stays);

…while staying inside EmDash constraints (flat stack, no refs in block defs, whole-array i18n) and avoiding marketing-template maximalism?

**Accepted, not reopened:** [ADR-0010](../adr/0010-pages-blocks-composer.md). Homepage and tours stay out of scope. User starter sketch: hero variants, single column, two-col text+image, image, gallery.

---

## 2. Landscape summary

Most CMS docs describe a **mechanism** (typed stackable objects). Dense **marketing-section taxonomies** appear mainly in WordPress pattern categories and Webflow Layout presets. Sanity’s published page-builder curriculum is a compact BYO starter (hero, split, features, FAQs).

| Block category | Documented by (official) | Notes |
| --- | --- | --- |
| Hero / banner | Sanity, WordPress, Storyblok, Keystone, Webflow, Payload (examples) | Recurring “page opener” |
| Split text + media | Sanity, WordPress, Payload | Sanity `splitImage`; WP Media & Text; Payload `ContentWithMedia` |
| Long-form / rich text | Sanity, WordPress, Craft, Storyblok, Keystone, Payload, Webflow | Section-scale PT/document *or* in-flow text |
| Gallery / media | WordPress, Craft, Payload, Webflow; Sanity via PT embeds | Often image grids / sliders |
| Feature grid / services | Sanity, WordPress, Webflow | SaaS/landing staple |
| Stats / metrics | Webflow (clearest naming) | Marketing extra |
| Logos / social proof | Webflow | Marketing extra |
| Testimonials | WordPress patterns, Webflow | Marketing extra |
| Pricing | Webflow | Marketing extra |
| FAQ / accordion | Sanity, Storyblok; WP Accordion/Details | Often wants **references** for reuse |
| CTA | Storyblok, Payload, WordPress, Keystone | Closing / mid-page action |
| Contact | WordPress pattern category | |
| Form | Payload (form blocks), Webflow Form presets | Usually a separate builder, not a page section kit |
| Quote | Craft, Payload, Keystone, WordPress | Often PT-adjacent |
| Nested / inline objects | Sanity PT, Craft Matrix/CKEditor, Storyblok nestable, Payload Lexical, Keystone component blocks, WP inner blocks | **Industry default; EmDash collection blocks deliberately do not nest** |
| Columns / multi-col primitive | WordPress Columns, Keystone layouts, Webflow QuickStack | EmDash: encode as fixed split layouts, not nested columns |

**Almost always:** a vertical stack of heterogeneous typed chunks.  
**Core kinds that recur when docs name examples:** hero, split text+media, long-form text, gallery/media, feature grid, FAQ, CTA.  
**SaaS extras** (logos, pricing, testimonials carousels, team, stats): catalogued mainly by WP patterns + Webflow, not by Craft/Keystone/Payload/Storyblok field docs.  
**Framer:** reusable page sections/components and CMS item templates — not a CMS block-type inventory; treated as absent for this comparison.

Sources: see §8 (CMS landscape).

---

## 3. EmDash marketing / template inventory

### Who ships collection page-composer blocks

| Source | `blockTypes`? | Composer field |
| --- | --- | --- |
| `@emdash-cms/template-marketing` (+ `-cloudflare`) | **11** `marketing_*` | `pages.content` (`maxItems: 20`) |
| `@emdash-cms/template-portfolio` (+ `-cloudflare`) | **4** `portfolio_*` | `pages.layout` (`maxItems: 20`) |
| Blog, starter, blank, `emdash` `defaultSeed` | No | Portable Text only |
| Docs guide examples (`hero`, `feature_grid`) | Illustrative only | — |
| `@emdash-cms/blocks` | No | Plugin **admin UI** kit — not page composition |
| This repo’s `seed/seed.json` | None yet | Fixed Astro + PT bodies |

Core runtime supports blocks; it does **not** embed the marketing/portfolio catalogs in installed `node_modules/emdash`.

### Marketing retained types (all `category: Marketing`, `currentVersion: 1`)

| slug | label | icon | purpose | fields (summary) |
| --- | --- | --- | --- | --- |
| `marketing_hero` | Hero | `sparkle` | Intro + optional CTAs/media | `headline`*, `subheadline`, primary/secondary CTA label+url, `image`, `image_caption`, `eyebrow`/`eyebrow_url`, `centered`, `anchor_id` |
| `marketing_features` | Features | `squares-four` | Feature grid | `headline`*, `subheadline`, `eyebrow`, repeater `features`* (icon select, title*, description), `anchor_id` |
| `marketing_testimonials` | Testimonials | `quotes` | Quotes | `headline`, repeater quotes (quote*, author*, role, company, avatar), `anchor_id` |
| `marketing_pricing` | Pricing | `tag` | Plan cards | `headline`, repeater plans (name*, price*, period, description, features, CTA, highlighted, badge), `anchor_id` |
| `marketing_faq` | FAQ | `question` | Q&A list | `headline`, `subheadline`, repeater items (question*, answer*), `anchor_id` |
| `marketing_logos` | Logo wall | `buildings` | Logos / wordmarks | `headline`, repeater logos (name*, logo image), `anchor_id` |
| `marketing_split` | Text and image | `square-half` | Copy + photo | `headline`*, `eyebrow`, `body`, `points`, `cta_label`/`cta_url`, `image`, `image_caption`, `image_first`, `anchor_id` |
| `marketing_stats` | Stats | `chart-bar` | Metric strip | `headline`, `subheadline`, repeater stats (value*, label*), `anchor_id` |
| `marketing_cta` | Call to action | `cursor-click` | Closing CTA | `headline`*, `body`, primary/secondary CTA, `image`, `anchor_id` |
| `marketing_contact` | Contact options | `address-book` | Contact cards | `headline`, `eyebrow`, `subheadline`, repeater options (icon, title*, description, link_label*, link_url*), `anchor_id` |
| `marketing_text` | Text | `article` | Long-form PT column | `headline`, `portableText body`*, `anchor_id` |

\*required in seed.

### Portfolio retained types (`category: Portfolio`)

| slug | label | icon | purpose | fields (summary) |
| --- | --- | --- | --- | --- |
| `portfolio_statement` | Statement | `quotes` | Large statement | `text`*, optional `label` |
| `portfolio_selected_work` | Selected work | `grid-four` | Heading only; projects query-driven | `heading`* |
| `portfolio_clients` | Clients | `handshake` | Client names | `heading`*, repeater `clients` (name*) |
| `portfolio_contact` | Contact details | `envelope-simple` | Contact block | `heading`*, `label`, `intro`, `email`*, `email_label`, repeater details |

**Fit takeaway:** Marketing is a full SaaS landing kit. Portfolio mixes layout blocks with **query-driven** blocks (`portfolio_selected_work`) that assume references/collections outside the block — a pattern EmDash block *defs* cannot express with `reference` fields. Spaghetti ABC should **borrow field conventions and a subset of kinds**, not copy either catalog wholesale.

Editor naming conventions (EmDash docs): prefer `headline`/`heading` first for collapsed labels; `*_label` + `*_url` for buttons; `{image}_caption`; optional `anchor_id` last. Source: [Build pages with blocks](https://docs.emdashcms.com/guides/blocks/).

---

## 4. Recommended v1 block kit (Spaghetti ABC)

**Design stance:** one shared `blockTypes` library; same `allowedTypes` on `pages.content` and `libri.content` for v1 (simpler mental model for Flavia; libro chrome already frames the page). Prefer **descriptive layout slugs** over numbered hero variants. Prefix with `layout_` so future domain-specific types stay distinct from EmDash template `marketing_*` / `portfolio_*` if ever compared or imported.

Suggested picker **category:** `Layout`. Icons are Phosphor names (EmDash convention).

| slug | label | purpose | fields (types) | icon | Surfaces |
| --- | --- | --- | --- | --- | --- |
| `layout_hero` | Hero | Page opener: headline, short support, optional image + one CTA | `string heading`* first; `text subheading`; `image image`; `string image_caption`; `string cta_label`; `url cta_url` (or `string` with URL pattern like marketing); `boolean image_first` optional; `string anchor_id` last | `sparkle` | **pages** (Formazione, About-like). On **libri** allowed but rarely needed under Scheda chrome — see open decisions |
| `layout_prose` | Text | Single-column long-form (migration target for today’s PT bodies) | optional `string heading`; `portableText body`*; `string anchor_id` | `article` | **pages** + **libri.content** (primary libro body) |
| `layout_split` | Text and image | Two-column storytelling / Formazione-style intro without fixed Astro chrome | `string heading`*; `portableText body` *or* `text body` (prefer PT if prose needs lists/links); `image image`; `string image_caption`; `boolean image_first`; optional `string cta_label` + `url cta_url`; `string anchor_id` | `square-half` | **pages**; useful on **libri** for prose+media beats |
| `layout_image` | Image | Full-width / body image with caption | `image image`*; `string image_caption`; optional `select width` (`content` / `wide`) if design needs it; `string anchor_id` | `image` | **pages** + **libri.content** |
| `layout_gallery` | Gallery | Ordered image set via repeater (no nested blocks) | optional `string heading`; `repeater images`* with subFields `image image`*, `string caption`; `string anchor_id` | `images` | **pages**; optional on **libri** |
| `layout_cta` | Call to action | Mid/end action without embeds or references | `string heading`*; `text body`; `string cta_label`*; `url cta_url`*; optional secondary pair; `string anchor_id` | `cursor-click` | **pages** (Formazione “contact / next step”); low priority on libri |

**v1 count:** 6 types. Covers the user’s starter list without three parallel heroes: one hero + split + prose replaces hero1/2/3 + single column + two-col.

**Field discipline (from EmDash + site constraints):**

- Links only as URL (+ label) strings — no `reference` to tours/books.
- Gallery rows = images (+ caption) only; repeaters cannot nest PT/file/reference/repeater ([`emdash-blocks-system.md`](./emdash-blocks-system.md)).
- Keep every block’s first meaningful text field a `heading`/`headline`/`title`-class slug so the admin collapsed label is useful.
- Whole `content` array remains `translatable: true` per ADR-0010; do not expect per-subfield locale.

---

## 5. Explicitly out of v1 (and why)

| Omitted | Why |
| --- | --- |
| `marketing_features` / feature grids | SaaS product pattern; Formazione/About/libro don’t need icon grids day one |
| `marketing_testimonials` | Social proof lives on homepage / existing surfaces; out of ADR-0010 scope |
| `marketing_pricing` | No priced plan cards on Flavia’s v1 surfaces |
| `marketing_faq` | Site FAQ is `site_globals` today; EmDash blocks can’t reference a shared FAQ entry |
| `marketing_logos` / partner walls | Homepage partners section owns this |
| `marketing_stats` | No metrics strip in current seed/templates for these pages |
| `marketing_contact` card grid | Prefer one `layout_cta` with URLs; Calendly/embed stays tour/`site_globals` concern |
| Multiple hero slugs (`hero_1`…`hero_3`) | No seed/UI evidence of three layouts; variants = later versions or select on one type |
| `portfolio_selected_work`-style query blocks | Needs collection queries/refs outside block field values |
| Nested column builders | EmDash: no nested blocks; use `layout_split` |
| Form / newsletter blocks | Separate systems; homepage newsletter stays |
| Tour gallery parity as a special type | Tour gallery is out of scope; generic `layout_gallery` is enough if needed |
| PT custom blocks as the page composer | Rejected in ADR-0010 |

---

## 6. Naming conventions

| Rule | Recommendation |
| --- | --- |
| Prefix | **`layout_`** for shared page-composer types (not `marketing_`, not unprefixed `hero` that collides with docs examples). |
| Shape vs index | Prefer **`layout_hero`**, **`layout_split`** over `hero_1` / `hero_centered` until a second hero *schema* is required — then add `layout_hero` v2 or a `variant` select, not parallel slugs. |
| Labels | Editor-facing English labels (“Hero”, “Text”, “Text and image”); Italian UI is not a blockType concern. |
| Field slugs | Follow EmDash editor hints: `heading`/`headline` first; `cta_label`+`cta_url`; `image_caption`; `anchor_id` last. |
| Categories | Single picker group `Layout` for v1 (avoid empty Marketing/Portfolio groups). |
| Do not confuse | Collection `blockTypes` ≠ `@emdash-cms/blocks` Block Kit ≠ Portable Text custom blocks ≠ seed `sections`. |

---

## 7. Open risks

1. **`/{slug}` vs reserved segments** — Astro already owns `tours`, `books`, `it`, `_emdash`, `_astro`, and homepage `/`. Formazione’s slug `training` is intentional and must stay reserved for other pages. Need enforcement (route guard and/or validation) so Flavia cannot publish colliding slugs. Static `training.astro` must be removed/replaced carefully when `[slug].astro` lands ([ADR-0010](../adr/0010-pages-blocks-composer.md); `src/pages/**`).

2. **training → pages migration** — Drop single-entry `training` collection; seed EN/IT body into a `pages` entry; menus already point at `/training`. Update `scripts/sync-locale-pages.mjs` allowlist. Homepage Sezione Formazione keeps its own copy + URL (ADR-0003). Staging content + admin deep links that mention `training` need a cutover plan.

3. **libri PT → blocks** — Chrome fields stay; only `content` changes type. Local seed is short PT paragraphs → one `layout_prose` block per locale is enough. Staging/real PT (headings, lists, inline images) needs an explicit transform. **Search:** today’s `libri.content` / `training.content` are `searchable: true`; collection `blocks` fields are not searchable — body full-text search regresses unless compensated (title-only, or a parallel excerpt field).

4. **Identical allowlists** — Shared types on pages and libri is simplest; a full-bleed `layout_hero` under Scheda chrome may look wrong. Decide whether libri uses a narrowed `allowedTypes` before implementing.

5. **Formazione chrome** — Today training has entry-level title/subtitle/cover/excerpt + PT. ADR-0010’s minimal `pages` (title + blocks) implies folding intro into `layout_hero` / `layout_split`. Confirm with design before schema.

6. **i18n structure** — Whole `content` array is translated; EN/IT block stacks can diverge in count/order. Editors need a convention (keep structure parallel) since EmDash won’t sync per-subfield.

7. **Ops** — New `blockTypes` + migrations via seed/`schema:generate`; staging schema is read-only (drift path). Renderer map ownership under something like `src/components/blocks/` with typed `defineBlockComponents`.

---

## 8. Source list

### EmDash / this repo
- [ADR-0010 — pages blocks composer](../adr/0010-pages-blocks-composer.md)
- [ADR-0003 — Formazione landing](../adr/0003-formazione-landing.md) (superseded in part by 0010)
- [Prior research — EmDash blocks system](./emdash-blocks-system.md)
- [Build pages with blocks](https://docs.emdashcms.com/guides/blocks/)
- [Creating themes — structured page blocks](https://docs.emdashcms.com/themes/creating-themes/#add-structured-page-blocks)
- [Seed files — block types](https://docs.emdashcms.com/themes/seed-files/#block-types)
- [Themes overview — template packages](https://docs.emdashcms.com/themes/overview/)
- [Block Kit (plugin UI — not page composer)](https://docs.emdashcms.com/plugins/creating-plugins/block-kit/)
- Marketing seed: https://raw.githubusercontent.com/emdash-cms/templates/main/marketing/seed/seed.json (≡ Cloudflare twin; also under `emdash-cms/emdash` `templates/marketing/seed/seed.json`)
- Portfolio seed: https://raw.githubusercontent.com/emdash-cms/templates/main/portfolio/seed/seed.json
- Blog/starter seeds (PT only): same `templates` repo paths
- Worktree: `node_modules/emdash/src/seed/default.ts` (no blockTypes); `node_modules/@emdash-cms/blocks/package.json`
- Site evidence: `seed/seed.json`, `src/pages/training.astro`, `src/pages/books/[slug].astro`, `src/pages/tours/**`, `docs/site-structure.md`

### Cross-CMS (primary)
- Sanity page building: https://www.sanity.io/learn/course/page-building · schema types lesson · [Portable Text editor config](https://www.sanity.io/docs/studio/portable-text-editor-configuration)
- WordPress [core blocks](https://developer.wordpress.org/block-editor/reference-guides/core-blocks/) · [registering patterns / categories](https://developer.wordpress.org/themes/patterns/registering-patterns/)
- Craft [Matrix](https://craftcms.com/docs/5.x/reference/field-types/matrix.html) · [CKEditor plugin](https://plugins.craftcms.com/ckeditor)
- Storyblok [blocks concepts](https://www.storyblok.com/docs/concepts/blocks) · [content modeling](https://www.storyblok.com/docs/concepts/content-modeling)
- Payload [blocks field](https://payloadcms.com/docs/fields/blocks) · [flexible layouts guide](https://payloadcms.com/posts/guides/how-to-build-flexible-layouts-with-payload-blocks)
- Keystone [document fields / component blocks](https://keystonejs.com/docs/guides/document-fields/)
- Webflow [element presets / pre-built layouts](https://developers.webflow.com/designer/reference/element-presets)
- Framer (absence as block-kit): [CMS](https://www.framer.com/developers/cms) · [layout templates help](https://www.framer.com/help/articles/using-layout-templates/)
