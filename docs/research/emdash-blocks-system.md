# EmDash blocks system — research note

**Date:** 2026-12-01  
**Branch:** `research/emdash-blocks-system`  
**EmDash package in this worktree:** `emdash@1.6.0` ([`package.json`](../../package.json); [`node_modules/emdash/package.json`](../../node_modules/emdash/package.json))

## Context / question

How does EmDash’s versioned collection `blocks` field system work end-to-end, how does it differ from other EmDash features that also use the word “block”, and what would adopting page-composition blocks mean for Spaghetti ABC?

This note separates four distinct EmDash concepts. Claims cite primary sources only (EmDash docs, installed package sources, and this repo’s guidance).

---

## Concept map

| Concept | What it is | When to use it | Not for |
| --- | --- | --- | --- |
| **1. Collection `blocks` field + `blockTypes`** | Ordered page composition: each item is a typed, versioned object with its own fields. Seeded under `blockTypes`; stored on a collection field of `type: "blocks"`. Rendered with `<Blocks>` + `defineBlockComponents`. | The page itself is an ordered stack of typed sections (hero, features, CTA, …) that editors add/reorder. | In-flow rich-text objects; reusable PT snippets; plugin admin UI. |
| **2. Custom Portable Text blocks** | Objects *inside* a `portableText` document (`_type` in the PT array). Editor config via native plugin `admin.portableTextBlocks`; public render via plugin `blockComponents` / site `PortableText` overrides. | Callouts, embeds, diagrams that sit between paragraphs. | Whole-page layout composition. |
| **3. Sections** | Reusable Portable Text *starting points* in a library. Insert via `/section`; copy is independent of later library edits. Seedable under `sections`. | Repeatable PT boilerplate (newsletter CTA copy, notice). | Centrally synced placements (use widgets); typed page layout (use `blocks` field). |
| **4. Block Kit (`@emdash-cms/blocks`)** | Declarative JSON admin UI for sandboxed (and optionally native) plugins. Host renders; no plugin JS in the browser. | Plugin settings pages, widgets, and PT *editor field* shapes. | Public page composition; collection `blocks` field values. |

Sources for the distinctions:

- Collection blocks vs custom PT blocks: [Build pages with blocks](https://docs.emdashcms.com/guides/blocks/); [Creating themes — structured page blocks](https://docs.emdashcms.com/themes/creating-themes/#add-structured-page-blocks); [Portable Text rendering components](https://docs.emdashcms.com/plugins/creating-native-plugins/portable-text-components/).
- Sections vs widgets vs blocks: [Sections](https://docs.emdashcms.com/guides/sections/); [Widget Areas](https://docs.emdashcms.com/guides/widgets/); [Creating themes — seed reusable sections](https://docs.emdashcms.com/themes/creating-themes/#seed-reusable-sections).
- Block Kit naming contrast: [Block Kit](https://docs.emdashcms.com/plugins/creating-plugins/block-kit/); package description “Declarative plugin UI blocks” in [`node_modules/@emdash-cms/blocks/package.json`](../../node_modules/@emdash-cms/blocks/package.json).

---

## 1. Collection `blocks` field + `blockTypes` (page composition)

### Schema → seed

1. Define **`blockTypes`** in the seed (or via schema API/MCP) *before* any collection field that references them. EmDash applies `blockTypes` before collections so `validation.allowedTypes` can name them.  
   Sources: [Build pages with blocks — Define the block types](https://docs.emdashcms.com/guides/blocks/); [Seed files — Block types](https://docs.emdashcms.com/themes/seed-files/#block-types); local skill [`.agents/skills/building-emdash-site/references/schema-and-seed.md`](../../.agents/skills/building-emdash-site/references/schema-and-seed.md).

2. Each block type has `slug`, `label`, optional `description` / `icon` / `category`, a **`currentVersion`** pointer, and a **`versions`** array of retained numbered definitions. Version numbers are positive contiguous integers starting at 1; export/reapply preserves exact numbers and the active pointer (no renumbering).  
   Source: [Seed files — Block types](https://docs.emdashcms.com/themes/seed-files/#block-types).

3. Add a collection field with `"type": "blocks"` and validation:
   - `allowedTypes` — ordered slugs available for *new* blocks (picker order);
   - `retiredTypes` — server-managed; types removed from `allowedTypes` move here; existing blocks stay editable, cannot add/duplicate;
   - `minItems` / `maxItems` (max 100).  
   Sources: [Field types — `blocks`](https://docs.emdashcms.com/reference/field-types/#blocks); [Build pages with blocks](https://docs.emdashcms.com/guides/blocks/).

4. A blocks field is optional and defaults to `[]`. It cannot be required, unique, searchable, indexed, or given a custom field widget. From the common field properties it uses only `slug`, `label`, `type`, `translatable`, `validation`, and `sortOrder`.  
   Sources: [Field types — `blocks`](https://docs.emdashcms.com/reference/field-types/#blocks); [Field properties](https://docs.emdashcms.com/reference/field-types/#field-properties).

5. Seed root shape includes optional `"blockTypes": []` alongside collections.  
   Source: [Seed files — Root shape](https://docs.emdashcms.com/themes/seed-files/#root-shape). Local skill documents the same root keys: [schema-and-seed.md](../../.agents/skills/building-emdash-site/references/schema-and-seed.md).

### Stored value shape

Each array item carries `_type`, `_version`, `_key`, plus the version’s fields:

```json
[
  {
    "_type": "hero",
    "_version": 1,
    "_key": "01K5AB3F7M9QZ2X8W4V6T1R0YH",
    "heading": "Bread made slowly, by hand."
  }
]
```

Sources: [Field types — `blocks`](https://docs.emdashcms.com/reference/field-types/#blocks); installed types in [`node_modules/emdash/src/schema/block-values.ts`](../../node_modules/emdash/src/schema/block-values.ts) (`StoredBlockValue`).

Write rules of note (docs + runtime):

- With exactly one `allowedTypes` entry, writers may omit `_type` for new/same-type blocks; with multiple types (or retired types / seed content), send `_type` explicitly.  
  Source: [Field types — `blocks`](https://docs.emdashcms.com/reference/field-types/#blocks).
- Runtime assigns active version and a key when omitted on new writes.  
  Source: [Seed files — Block types](https://docs.emdashcms.com/themes/seed-files/#block-types); normalization in [`block-values.ts`](../../node_modules/emdash/src/schema/block-values.ts).
- Changing an existing block’s `_type` is rejected; changing `_version` requires `migrateBlocks: true` and the target must be the type’s **active** version.  
  Source: [`block-values.ts`](../../node_modules/emdash/src/schema/block-values.ts) (lines around the `migrateBlocks` / `cannot change without migrateBlocks` checks); MCP/client option descriptions in [`node_modules/emdash/src/client/index.ts`](../../node_modules/emdash/src/client/index.ts) and [`node_modules/emdash/src/mcp/server.ts`](../../node_modules/emdash/src/mcp/server.ts).
- `replaceBlocks` regenerates keys (`ulid()`); otherwise keys are preserved or assigned.  
  Source: [`block-values.ts`](../../node_modules/emdash/src/schema/block-values.ts).

### Nested field constraints inside a block definition

**Supported:** `string`, `text`, `url`, `number`, `integer`, `boolean`, `datetime`, `select`, `multiSelect`, `portableText`, `image`, `file`, `repeater`.

**Not supported:** references, JSON, slugs, nested blocks, custom widgets, physical indexes, uniqueness, per-subfield localization.

Sources: [Build pages with blocks — Supported nested fields](https://docs.emdashcms.com/guides/blocks/); [Field types — `blocks`](https://docs.emdashcms.com/reference/field-types/#blocks); local skill [schema-and-seed.md](../../.agents/skills/building-emdash-site/references/schema-and-seed.md).

This is a hard product constraint for Spaghetti ABC: homepage `featured_tours` / `featured_books` are `reference` fields today ([`seed/seed.json`](../../seed/seed.json)); those cannot live *inside* a block definition as references.

### Editor layout conventions

The content editor lays out open blocks by **field type and slug** (not label). Documented conventions include link/button pairing (`*_url` / `*_label`), image captions (`{image}_caption`), `anchor_id` in Advanced, headline detection from slugs containing `heading`/`title`/…, and repeater shapes (type-in list / table / expandable). These are best-effort UI hints and can change.  
Source: [Build pages with blocks — Name fields for the editor layout](https://docs.emdashcms.com/guides/blocks/).

Picker: `allowedTypes` order, grouped by `category`, with Phosphor `icon` names.  
Source: [Build pages with blocks — Define the block types](https://docs.emdashcms.com/guides/blocks/).

### Render (`<Blocks>` + `defineBlockComponents`)

Public API (exported from `emdash/ui`):

- `Blocks` — Astro component  
- `defineBlockComponents` — typed component map helper  
- `BlockComponentProps` — `{ value, index, blockKey }`  

Sources: [Build pages with blocks — Render the composition](https://docs.emdashcms.com/guides/blocks/); [`node_modules/emdash/src/ui.ts`](../../node_modules/emdash/src/ui.ts); [`node_modules/emdash/src/components/blocks.ts`](../../node_modules/emdash/src/components/blocks.ts); [`node_modules/emdash/src/components/Blocks.astro`](../../node_modules/emdash/src/components/Blocks.astro); local skill [querying-and-rendering.md](../../.agents/skills/building-emdash-site/references/querying-and-rendering.md).

Behaviour from installed `Blocks.astro` + `resolveBlockRenderer`:

- Renders the supplied array in order; **no** content/schema/media/network queries.
- Dev (`import.meta.env.DEV`): unmapped `_type` → visible diagnostic + console warning (type name only, not value).
- Production: optional `fallback` component, else no output.

Sources: [`Blocks.astro`](../../node_modules/emdash/src/components/Blocks.astro); [`blocks.ts`](../../node_modules/emdash/src/components/blocks.ts); docs [Handle a missing component](https://docs.emdashcms.com/guides/blocks/).

Generated TypeScript unions (e.g. `PageLayoutBlock`) keep the map aligned with allowed types / retained versions.  
Sources: docs examples on [guides/blocks](https://docs.emdashcms.com/guides/blocks/); [creating-themes](https://docs.emdashcms.com/themes/creating-themes/#add-structured-page-blocks).

### Versioning, activation, migration

| Change kind | Behaviour |
| --- | --- |
| Compatible (optional field, default, loosen validation) | Amends the **active** version; same version number. Stored blocks get defaults on next write. |
| Breaking (remove field, change type, required field, narrow validation) | Creates an **inactive** new version. |

Breaking rollout (docs):

1. Create inactive version (schema API / MCP).  
2. Deploy renderers that handle retained **and** new versions.  
3. **Activate** the new version (new blocks use it). REST: `POST /_emdash/api/schema/block-types/{slug}/versions/{version}/activate`; MCP: `schema_activate_block_type_version`.  
4. Migrate stored content explicitly with **`migrateBlocks: true`**, preserving each `_key` while updating `_version` and version-specific fields.

Old versions remain for revisions, drafts, media tracking, and stored content. **No hard-delete** of block types or retained versions.

Sources: [Build pages with blocks — Change a block schema](https://docs.emdashcms.com/guides/blocks/); [REST API — Schema](https://docs.emdashcms.com/reference/rest-api/); [MCP schema tools](https://docs.emdashcms.com/reference/mcp-server/); seed conflict `BLOCK_TYPE_VERSION_CONFLICT` when reusing a version number for an incompatible definition with `onConflict: "update"` — [Seed files — Block types](https://docs.emdashcms.com/themes/seed-files/#block-types).

Pre-0.39 upgrade note: deploy unknown-field-type protection before introducing blocks fields (rolling deploy / rollback safety).  
Source: [Build pages with blocks — Change a block schema](https://docs.emdashcms.com/guides/blocks/). This site is on `emdash@1.6.0`, so that gate is already past for current runtimes.

Raising `minItems` above zero on a populated collection requires content migration / backfill.  
Sources: [Field types — `blocks`](https://docs.emdashcms.com/reference/field-types/#blocks); local skill [schema-and-seed.md](../../.agents/skills/building-emdash-site/references/schema-and-seed.md).

### Schema evolution vs seed (deployed sites)

On a database that already completed setup, changing the seed and redeploying does **not** evolve live schema; use admin / `emdash schema` / API, then keep the seed in sync as the project’s source of truth.  
Sources: [Evolve a deployed site's schema](https://docs.emdashcms.com/deployment/schema-evolution/); this repo’s [`AGENTS.md`](../../AGENTS.md) (seed as single source of truth + `schema:generate` / migrations loop).

Export seed includes every retained block type version and active pointer.  
Source: [CLI — `emdash export-seed`](https://docs.emdashcms.com/reference/cli/).

---

## 2. Custom Portable Text blocks (in-document)

A plugin-defined PT block has:

1. **Editor definition** — `admin.portableTextBlocks` in `definePlugin()` (declarative; Block Kit *form elements* for fields). Saved shape uses `_type` / `_key` plus field `action_id` properties.  
2. **Public Astro renderer** — `blockComponents` map exported from `componentsEntry` (native plugin), or a site-supplied `PortableText` `components.type` override.

Sources: [Portable Text rendering components](https://docs.emdashcms.com/plugins/creating-native-plugins/portable-text-components/); [Field types — `portableText`](https://docs.emdashcms.com/reference/field-types/#portabletext).

Merge order for `<PortableText>`: EmDash built-ins → plugin `blockComponents` → site-passed components (later wins).  
Source: [Portable Text rendering components — Rendering order](https://docs.emdashcms.com/plugins/creating-native-plugins/portable-text-components/).

Sandboxed plugins cannot ship Astro renderers (`componentsEntry`); only native (or a separate trusted package / site map) can.  
Sources: same page; [Choosing a plugin format](https://docs.emdashcms.com/plugins/creating-plugins/choosing-a-format/).

**Contrast with collection blocks:** PT custom blocks live *inside* rich text flow; collection blocks are the ordered composition *of the page*. Theme docs state that distinction explicitly.  
Source: [Creating themes — Add structured page blocks](https://docs.emdashcms.com/themes/creating-themes/#add-structured-page-blocks).

This site’s plugins (`plugins/`) have **no** `portableTextBlocks` / `blockComponents` / `componentsEntry` usage (grep over `plugins/`).

---

## 3. Sections (reusable PT starting points)

- Library of Portable Text snippets; insert with `/section`; editor **copies** content into the entry; later library edits do not update copies.  
- Seedable via `"sections": [...]` with stable `_key`s on blocks/spans.  
- Sources: `theme` | `user` | `import`.  
- For centrally synced placements, docs point to **widget areas**, not sections.

Sources: [Sections](https://docs.emdashcms.com/guides/sections/); [Seed files — Root shape](https://docs.emdashcms.com/themes/seed-files/#root-shape); [Creating themes — Seed reusable sections](https://docs.emdashcms.com/themes/creating-themes/#seed-reusable-sections).

This site’s seed has **no** `sections` key (see status quo below). ADR-0006 explicitly rejected EmDash Sections for homepage form headings (unrelated to the form concern).  
Source: [`docs/adr/0006-form-headings.md`](../adr/0006-form-headings.md).

---

## 4. Block Kit (`@emdash-cms/blocks`) — naming contrast only

- Package purpose: declarative plugin **admin UI** as JSON (`BlockResponse` with a `blocks` array); host `BlockRenderer`; interaction cycle `page_load` → actions/forms.  
- Also used to describe Portable Text *editor* field elements for native PT custom blocks.  
- Installed transitively here as `@emdash-cms/blocks@1.6.0` (not a direct site dependency for page composition). Exports include `elements`, `validateBlocks`, `BlockRenderer`, etc. ([`dist/index.d.ts`](../../node_modules/@emdash-cms/blocks/dist/index.d.ts)).

Sources: [Block Kit](https://docs.emdashcms.com/plugins/creating-plugins/block-kit/); [`node_modules/@emdash-cms/blocks/package.json`](../../node_modules/@emdash-cms/blocks/package.json).

**Do not conflate** Block Kit’s `blocks: [...]` admin responses with collection field `type: "blocks"` values or with Portable Text `_type` objects.

---

## End-to-end `blocks` field lifecycle (summary)

```text
blockTypes in seed / schema API
        │
        ▼
collection field type: "blocks" + allowedTypes
        │
        ▼
editor: add / reorder / edit (layout hints by slug)
        │
        ▼
stored JSON: [{ _type, _version, _key, ...fields }]
        │
        ▼
Astro route: defineBlockComponents → <Blocks value components fallback?>
        │
        ▼
version evolution: compatible amend | breaking version → deploy renderer → activate → migrateBlocks
```

Supporting APIs: schema list/create/update/activate block types ([REST](https://docs.emdashcms.com/reference/rest-api/), [MCP](https://docs.emdashcms.com/reference/mcp-server/)); content create/update with `migrateBlocks` / `replaceBlocks` ([client](../../node_modules/emdash/src/client/index.ts), [MCP](../../node_modules/emdash/src/mcp/server.ts)).

---

## Site status quo vs gap

### Does this site use `blockTypes` / a `blocks` field?

**No.** Inspecting [`seed/seed.json`](../../seed/seed.json):

- Root keys: `$schema`, `version`, `meta`, `settings`, `collections`, `taxonomies`, `menus`, `widgetAreas`, `content`, `defaultLocale` — **no** `blockTypes`, **no** `sections`.
- Collections: `homepage`, `tours`, `libri`, `training`, `site_globals`.
- Zero fields with `"type": "blocks"`.

Local guidance already documents how to add them ([schema-and-seed.md](../../.agents/skills/building-emdash-site/references/schema-and-seed.md), [querying-and-rendering.md](../../.agents/skills/building-emdash-site/references/querying-and-rendering.md)) but the product schema has not adopted them.

### How are surfaces composed today?

Composition is **fixed in Astro routes**, driven by **flat collection fields** (and references), not by an editor-ordered block array.

| Surface | Route | Composition pattern |
| --- | --- | --- |
| Homepage | [`src/pages/index.astro`](../../src/pages/index.astro) | Hardcoded section order: hero → `SezioneTour` → libro section → training teaser → partners → newsletter. Fields grouped with `form_heading_*` markers ([ADR-0006](../adr/0006-form-headings.md)). References: `featured_tours`, `featured_books`. |
| Catalogo Tour | [`src/pages/tours/index.astro`](../../src/pages/tours/index.astro) | Lists `tours` collection; order biased by homepage `featured_tours`. |
| Scheda Tour | [`src/pages/tours/[slug].astro`](../../src/pages/tours/[slug].astro) | Fixed layout component + PT `content`, gallery repeater, specs from scalar fields. |
| Scheda Edizione (Libro) | [`src/pages/books/[slug].astro`](../../src/pages/books/[slug].astro) | Fixed edition layout + cover/title/buy + PT body. |
| Formazione | [`src/pages/training.astro`](../../src/pages/training.astro) | Fixed header + PT `content`. |

Site map: [`docs/site-structure.md`](../site-structure.md). URLs stay collection `urlPattern`-driven (`/`, `/tours/{slug}`, `/books/{slug}`, `/training`) — unrelated to blocks unless a future “pages” collection changes routing.

### Seams that would change if blocks-based page composition were introduced

1. **Schema shape (ADR-worthy)** — Add `blockTypes` + one or more `blocks` fields; decide which collections/pages become composable vs stay fixed templates. Contradicts / extends the flat-homepage model defended in [ADR-0006](../adr/0006-form-headings.md) (which rejected “grouping fields into object or **block** fields” for editor headings).
2. **Seed + schema migration loop** — This repo treats `seed/seed.json` as source of truth and generates committed migrations ([`AGENTS.md`](../../AGENTS.md), [`DEPLOY.md`](../../DEPLOY.md)). Introducing `blockTypes` is a schema change that must go through `schema:generate` / apply / check, and staging remains schema-read-only.
3. **Content model for relations** — Blocks cannot nest `reference` fields. Featured tour/book picks would need to stay as sibling collection fields, move to widget areas / separate queries in block components, or use non-reference workarounds (e.g. URLs — weaker).  
   Source for constraint: [Supported nested fields](https://docs.emdashcms.com/guides/blocks/).
4. **i18n** — A blocks field can be `translatable` as a whole; **per-subfield localization inside a block definition is unsupported**. Today many homepage scalars are per-locale while references/URLs/form headings use `translatable: false` ([`AGENTS.md`](../../AGENTS.md), seed). A blocks-based homepage implies choosing whole-array-per-locale vs mixed shared structure — different from today’s per-field matrix.
5. **Templates** — Routes would map `_type` → Astro components via `defineBlockComponents`, instead of hardcoding section components. Visual editing attributes today bind to flat `home.edit.*` fields; block-level edit UX would follow EmDash’s blocks editor, not the current marker-field form.
6. **Flavia’s workflow** — Editor gains add/reorder block picker; loses the long labelled form with form-heading plugins unless those remain for non-block fields. Designers/devs ship new block types + renderers before activation.
7. **Versioning ops** — New operational path: inactive versions → dual renderers → activate → `migrateBlocks` content writes. Export/import and site transfer must include block types/versions ([site transfer dangling_reference notes](https://docs.emdashcms.com/guides/site-transfer/)).
8. **Public URLs** — Unchanged if only an existing collection gains a `layout`/`content` blocks field. ADR-worthy if composition moves to a generic `pages` collection with new `urlPattern`s.

---

## Implementation implications / open decisions (Spaghetti ABC)

Flagged for Giovanni before any product change (schema shape / seed conventions / possibly public URLs — per [`AGENTS.md`](../../AGENTS.md) ADR rule):

1. **Goal of adoption** — Editor-driven reorder of homepage (or marketing-like pages) vs developer-fixed layouts with CMS copy only? Blocks shine for the former; current site is the latter.
2. **Scope** — Homepage only? Training? New freeform pages? Tour/libro schede are structured product pages and may stay field+template based.
3. **ADR-0006 tension** — Replacing or coexisting with `form_heading_*` flat fields needs an explicit ADR if homepage moves to blocks.
4. **References** — How to keep curated `featured_tours` / `featured_books` if those sections become blocks (cannot nest references).
5. **Translatability** — Whole blocks array per locale vs keeping shared structural fields outside the array.
6. **Seed conventions** — Naming of block type slugs, `category`/`icon`, stable seed `_key`s, and whether demo content seeds full layouts.
7. **Schema migration path** — Additive optional `blocks` field (default `[]`) vs migrating existing homepage fields into seeded block values (content migration + dual-read period).
8. **Renderer ownership** — Components under `src/components/blocks/` vs reuse of existing `SezioneTour` / sezione-libro markup; missing-block `fallback` policy for production.
9. **Custom PT blocks / Sections / Block Kit** — Out of scope unless there is a separate need for in-document objects, PT snippets, or plugin admin UI; do not use those tools as substitutes for page composition.

Non-goals of this note: implementing schema, components, or migrations.

---

## Source list

### EmDash docs

- https://docs.emdashcms.com/guides/blocks/
- https://docs.emdashcms.com/reference/field-types/#blocks
- https://docs.emdashcms.com/themes/seed-files/ (esp. `#block-types`, root shape)
- https://docs.emdashcms.com/themes/creating-themes/ (`#seed-reusable-sections`, `#add-structured-page-blocks`)
- https://docs.emdashcms.com/guides/sections/
- https://docs.emdashcms.com/guides/widgets/
- https://docs.emdashcms.com/plugins/creating-native-plugins/portable-text-components/
- https://docs.emdashcms.com/plugins/creating-plugins/block-kit/
- https://docs.emdashcms.com/plugins/creating-plugins/choosing-a-format/
- https://docs.emdashcms.com/reference/rest-api/ (schema block-types)
- https://docs.emdashcms.com/reference/mcp-server/ (schema block type tools)
- https://docs.emdashcms.com/reference/cli/ (`export-seed` includes block types)
- https://docs.emdashcms.com/deployment/schema-evolution/
- https://docs.emdashcms.com/guides/site-transfer/ (blocks dangling references)
- https://docs.emdashcms.com/guides/internationalization/ / field `translatable` notes on blocks via field-types

Queried via EmDash docs MCP `search_docs` and fetched official URLs under `https://docs.emdashcms.com/`.

### Installed packages (this worktree)

- `emdash@1.6.0` — [`src/components/blocks.ts`](../../node_modules/emdash/src/components/blocks.ts), [`src/components/Blocks.astro`](../../node_modules/emdash/src/components/Blocks.astro), [`src/ui.ts`](../../node_modules/emdash/src/ui.ts), [`src/schema/block-values.ts`](../../node_modules/emdash/src/schema/block-values.ts), client/MCP `migrateBlocks`
- `@emdash-cms/blocks@1.6.0` — plugin admin Block Kit (contrast only)

### This repo

- [`AGENTS.md`](../../AGENTS.md)
- [`docs/site-structure.md`](../site-structure.md)
- [`docs/adr/0006-form-headings.md`](../adr/0006-form-headings.md)
- [`.agents/skills/building-emdash-site/`](../../.agents/skills/building-emdash-site/) — especially `references/schema-and-seed.md`, `references/querying-and-rendering.md`
- [`seed/seed.json`](../../seed/seed.json)
- [`src/pages/index.astro`](../../src/pages/index.astro), [`tours/`](../../src/pages/tours/), [`books/[slug].astro`](../../src/pages/books/[slug].astro), [`training.astro`](../../src/pages/training.astro)
